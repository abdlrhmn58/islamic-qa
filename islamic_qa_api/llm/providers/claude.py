"""
Claude provider — mirrors TypeScript packages/llm/src/providers/claude.ts
Uses AsyncAnthropic with prompt caching support.
"""
import asyncio
import time
from dataclasses import dataclass

import anthropic
import structlog

from config import settings
from core.errors import BillingError, LLMError, LLMTimeoutError

log = structlog.get_logger()

# Pricing per 1M tokens (2025 rates)
_PRICING = {
    "input_per_m": 3.0,
    "output_per_m": 15.0,
    "cache_read_per_m": 0.3,
    "cache_write_per_m": 3.75,
}

_client: anthropic.AsyncAnthropic | None = None


def get_client() -> anthropic.AsyncAnthropic:
    global _client
    if _client is None:
        _client = anthropic.AsyncAnthropic(api_key=settings.ANTHROPIC_API_KEY)
    return _client


@dataclass
class ClaudeResponse:
    content: str
    tokens_in: int
    tokens_out: int
    cache_read_tokens: int
    cache_write_tokens: int
    cost_usd: float
    model: str


async def call_claude(
    *,
    prompt: str,
    system_prompt: str,
    max_tokens: int = 2048,
    temperature: float = 0.4,
    timeout_ms: int = 45_000,
    enable_prompt_cache: bool = True,
) -> ClaudeResponse:
    client = get_client()
    start = time.monotonic()

    system_content = (
        [{"type": "text", "text": system_prompt, "cache_control": {"type": "ephemeral"}}]
        if enable_prompt_cache
        else [{"type": "text", "text": system_prompt}]
    )

    try:
        response = await asyncio.wait_for(
            client.messages.create(
                model=settings.CLAUDE_MODEL,
                max_tokens=max_tokens,
                temperature=temperature,
                system=system_content,
                messages=[{"role": "user", "content": prompt}],
            ),
            timeout=timeout_ms / 1000,
        )
    except asyncio.TimeoutError:
        raise LLMTimeoutError("anthropic", timeout_ms)
    except (anthropic.AuthenticationError, anthropic.PermissionDeniedError) as e:
        raise BillingError(f"Anthropic billing/auth: {e}", "anthropic")
    except anthropic.RateLimitError as e:
        msg = str(e).lower()
        if any(k in msg for k in ("credit", "billing", "quota", "balance", "insufficient")):
            raise BillingError(f"Anthropic quota exhausted: {e}", "anthropic")
        raise LLMError(f"Anthropic rate limit: {e}", "anthropic")
    except anthropic.APIError as e:
        raise LLMError(f"Claude API error: {e}", "anthropic")

    content = response.content[0].text if response.content else ""
    usage = response.usage
    tokens_in = usage.input_tokens
    tokens_out = usage.output_tokens
    cache_read = getattr(usage, "cache_read_input_tokens", 0) or 0
    cache_write = getattr(usage, "cache_creation_input_tokens", 0) or 0

    cost_usd = (
        tokens_in * _PRICING["input_per_m"]
        + tokens_out * _PRICING["output_per_m"]
        + cache_read * _PRICING["cache_read_per_m"]
        + cache_write * _PRICING["cache_write_per_m"]
    ) / 1_000_000

    log.debug(
        "claude.completed",
        duration_ms=int((time.monotonic() - start) * 1000),
        tokens_in=tokens_in,
        tokens_out=tokens_out,
        cost_usd=round(cost_usd, 6),
    )

    return ClaudeResponse(
        content=content,
        tokens_in=tokens_in,
        tokens_out=tokens_out,
        cache_read_tokens=cache_read,
        cache_write_tokens=cache_write,
        cost_usd=cost_usd,
        model=settings.CLAUDE_MODEL,
    )
