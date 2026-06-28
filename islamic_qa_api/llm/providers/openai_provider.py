"""
OpenAI provider — mirrors TypeScript packages/llm/src/providers/openai.ts
"""
import asyncio
import re
import time
from dataclasses import dataclass

import openai
import structlog

from config import settings
from core.errors import BillingError, LLMError, LLMTimeoutError

# Matches sk-proj-..., sk-ant-..., sk-... patterns — redact before logging
_KEY_PATTERN = re.compile(r"\bsk-[A-Za-z0-9_-]{10,}\b")

log = structlog.get_logger()

_PRICING = {
    "gpt-4o":      {"input_per_m": 5.0,  "output_per_m": 15.0},
    "gpt-4o-mini": {"input_per_m": 0.15, "output_per_m": 0.60},
}

_client: openai.AsyncOpenAI | None = None


def get_client() -> openai.AsyncOpenAI:
    global _client
    if _client is None:
        _client = openai.AsyncOpenAI(api_key=settings.OPENAI_API_KEY)
    return _client


@dataclass
class OpenAIResponse:
    content: str
    tokens_in: int
    tokens_out: int
    cost_usd: float
    model: str


async def call_openai(
    *,
    prompt: str,
    system_prompt: str,
    model: str | None = None,
    max_tokens: int = 2048,
    temperature: float = 0.4,
    timeout_ms: int = 45_000,
) -> OpenAIResponse:
    client = get_client()
    model = model or settings.GPT4O_MODEL
    start = time.monotonic()

    try:
        response = await asyncio.wait_for(
            client.chat.completions.create(
                model=model,
                max_tokens=max_tokens,
                temperature=temperature,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": prompt},
                ],
            ),
            timeout=timeout_ms / 1000,
        )
    except asyncio.TimeoutError:
        raise LLMTimeoutError("openai", timeout_ms)
    except openai.AuthenticationError as e:
        raise BillingError(f"OpenAI invalid key: {_KEY_PATTERN.sub('[API_KEY]', str(e))}", "openai")
    except openai.PermissionDeniedError as e:
        raise BillingError(f"OpenAI access denied: {e}", "openai")
    except openai.RateLimitError as e:
        msg = str(e).lower()
        if any(k in msg for k in ("insufficient_quota", "billing", "quota", "balance", "exceeded your current")):
            raise BillingError(f"OpenAI quota exhausted: {_KEY_PATTERN.sub('[API_KEY]', str(e))}", "openai")
        raise LLMError(f"OpenAI rate limit: {e}", "openai")
    except openai.APIError as e:
        safe_msg = _KEY_PATTERN.sub("[API_KEY]", str(e))
        raise LLMError(f"OpenAI API error: {safe_msg}", "openai")

    content = response.choices[0].message.content or ""
    tokens_in = response.usage.prompt_tokens
    tokens_out = response.usage.completion_tokens
    pricing = _PRICING.get(model, _PRICING["gpt-4o"])
    cost_usd = (
        tokens_in * pricing["input_per_m"] + tokens_out * pricing["output_per_m"]
    ) / 1_000_000

    log.debug(
        "openai.completed",
        model=model,
        duration_ms=int((time.monotonic() - start) * 1000),
        tokens_in=tokens_in,
        tokens_out=tokens_out,
    )

    return OpenAIResponse(
        content=content,
        tokens_in=tokens_in,
        tokens_out=tokens_out,
        cost_usd=cost_usd,
        model=model,
    )
