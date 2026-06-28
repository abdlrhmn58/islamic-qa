"""
LLM router — mirrors TypeScript packages/llm/src/router.ts
Routes each workflow to the correct provider with fallback.

Fallback chain for OpenAI workflows:
  GPT-4o → GPT-4o-mini → Claude (when OpenAI key missing/invalid)
"""
from dataclasses import dataclass

import structlog

from config import settings
from llm.providers.claude import call_claude
from llm.providers.openai_provider import call_openai
from llm.providers.groq_provider import call_groq
from core.errors import AllProvidersBillingError, BillingError, LLMError

log = structlog.get_logger()

# Workflow → primary provider
_PROVIDER_MAP: dict[str, str] = {
    "fast_path":           "openai-mini",
    "standard_path":       "openai",
    "parallel_comparison": "openai",
    "chain_verification":  "openai",
    "refuse_path":         "openai",
    "safety":              "anthropic",
}


@dataclass
class LLMResponse:
    content: str
    tokens_in: int
    tokens_out: int
    cost_usd: float
    model: str


async def route_llm(
    *,
    system_prompt: str,
    prompt: str,
    workflow: str,
    max_tokens: int = 2048,
    temperature: float = 0.4,
    timeout_ms: int = 45_000,
) -> LLMResponse:
    provider = _PROVIDER_MAP.get(workflow, "openai")

    _call_kwargs = dict(
        system_prompt=system_prompt,
        prompt=prompt,
        max_tokens=max_tokens,
        temperature=temperature,
        timeout_ms=timeout_ms,
    )

    if provider == "openai-mini":
        # fast_path: gpt-4o-mini → Claude fallback
        billing_errors: list[str] = []
        try:
            r = await call_openai(model=settings.GPT4O_MINI_MODEL, **_call_kwargs)
        except BillingError as e:
            billing_errors.append(f"gpt-4o-mini: {e}")
            try:
                r = await call_claude(**_call_kwargs)
            except BillingError as e2:
                billing_errors.append(f"anthropic: {e2}")
                raise AllProvidersBillingError("; ".join(billing_errors))
        except LLMError:
            r = await call_claude(**_call_kwargs)
    elif provider == "anthropic":
        try:
            r = await call_claude(**_call_kwargs)
        except BillingError as e:
            log.error("llm.all_providers_billing_exhausted", workflow=workflow)
            raise AllProvidersBillingError(f"anthropic billing exhausted: {e}")
    else:
        # OpenAI with fallback chain: GPT-4o → GPT-4o-mini → Claude
        billing_errors: list[str] = []
        try:
            r = await call_openai(model=settings.GPT4O_MODEL, **_call_kwargs)
        except BillingError as e:
            billing_errors.append(f"gpt-4o: {e}")
            try:
                r = await call_openai(model=settings.GPT4O_MINI_MODEL, **_call_kwargs)
            except BillingError as e2:
                billing_errors.append(f"gpt-4o-mini: {e2}")
                try:
                    log.warning("llm.openai_billing_using_claude", workflow=workflow)
                    r = await call_claude(**_call_kwargs)
                except BillingError as e3:
                    billing_errors.append(f"anthropic: {e3}")
                    log.error("llm.all_providers_billing_exhausted", workflow=workflow, errors=billing_errors)
                    raise AllProvidersBillingError("; ".join(billing_errors))
            except LLMError as second_err:
                log.warning("llm.openai_unavailable_using_claude", workflow=workflow, reason=str(second_err)[:120])
                r = await call_claude(**_call_kwargs)
        except LLMError:
            try:
                r = await call_openai(model=settings.GPT4O_MINI_MODEL, **_call_kwargs)
            except LLMError as second_err:
                log.warning("llm.openai_unavailable_using_claude", workflow=workflow, reason=str(second_err)[:120])
                r = await call_claude(**_call_kwargs)

    return LLMResponse(
        content=r.content,
        tokens_in=r.tokens_in,
        tokens_out=r.tokens_out,
        cost_usd=r.cost_usd,
        model=r.model,
    )
