"""
Groq provider (Llama fast path) — mirrors TypeScript packages/llm/src/providers/groq.ts
"""
import asyncio
import time
from dataclasses import dataclass

from groq import AsyncGroq
import structlog

from config import settings
from core.errors import BillingError, LLMError, LLMTimeoutError

log = structlog.get_logger()

_PRICING = {"input_per_m": 0.05, "output_per_m": 0.08}

_client: AsyncGroq | None = None


def get_client() -> AsyncGroq:
    global _client
    if _client is None:
        _client = AsyncGroq(api_key=settings.GROQ_API_KEY)
    return _client


@dataclass
class GroqResponse:
    content: str
    tokens_in: int
    tokens_out: int
    cost_usd: float
    model: str


async def call_groq(
    *,
    prompt: str,
    system_prompt: str,
    max_tokens: int = 512,
    temperature: float = 0.2,
    timeout_ms: int = 10_000,
) -> GroqResponse:
    client = get_client()
    start = time.monotonic()

    try:
        response = await asyncio.wait_for(
            client.chat.completions.create(
                model=settings.LLAMA_MODEL,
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
        raise LLMTimeoutError("groq", timeout_ms)
    except Exception as e:
        msg = str(e).lower()
        if any(k in msg for k in ("billing", "quota", "balance", "insufficient", "invalid_api_key",
                                   "authentication", "401", "402", "403", "payment")):
            raise BillingError(f"Groq billing/auth: {e}", "groq")
        raise LLMError(f"Groq error: {e}", "groq")

    content = response.choices[0].message.content or ""
    tokens_in = response.usage.prompt_tokens
    tokens_out = response.usage.completion_tokens
    cost_usd = (
        tokens_in * _PRICING["input_per_m"] + tokens_out * _PRICING["output_per_m"]
    ) / 1_000_000

    log.debug("groq.completed", duration_ms=int((time.monotonic() - start) * 1000))

    return GroqResponse(
        content=content,
        tokens_in=tokens_in,
        tokens_out=tokens_out,
        cost_usd=cost_usd,
        model=settings.LLAMA_MODEL,
    )
