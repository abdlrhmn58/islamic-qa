"""
POST /api/ask — main Q&A endpoint

Security:
  - X-Internal-Key header validated when INTERNAL_API_KEY is configured
  - Real client IP extracted from X-Forwarded-For for rate limiting
  - SafetyCheckError → 400 / 429
  - HighCostAlertError → 503
"""
from __future__ import annotations

import hmac

from fastapi import APIRouter, HTTPException, Request, status
from fastapi.responses import JSONResponse
import structlog

from config import settings
from core.errors import AllProvidersBillingError, BillingError, HighCostAlertError, SafetyCheckError
from core.schemas import AskRequest
from agents.orchestrator import OrchestratorResponse, run
from monitoring.metrics import RequestMetric, log_request_metric

log = structlog.get_logger()
router = APIRouter()


def _require_internal_key(request: Request) -> None:
    """
    Validates the X-Internal-Key header.
    - Production (NODE_ENV=production): fail-closed — rejects ALL requests when key is unset.
    - Development: no-op when key is unset (allows direct testing without proxy).
    - Always uses hmac.compare_digest to prevent timing attacks.
    """
    if not settings.INTERNAL_API_KEY:
        if settings.NODE_ENV == "production":
            log.error("ask.no_internal_key_in_production")
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Forbidden")
        return  # dev: allow through with no key configured

    incoming = request.headers.get("x-internal-key", "")
    if not hmac.compare_digest(incoming, settings.INTERNAL_API_KEY):
        log.warning("ask.invalid_internal_key", ip=request.client.host if request.client else "?")
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Forbidden")


def _client_ip(request: Request) -> str:
    """
    Returns the real client IP to use for rate limiting.
    When INTERNAL_API_KEY is set, trusts X-Real-Client-IP forwarded by the
    Next.js proxy (the only source allowed to set it).
    Falls back to the direct connection IP (localhost in BFF setup).
    """
    if settings.INTERNAL_API_KEY:
        # Trust the proxy-forwarded IP only when the internal key is validated
        real_client = request.headers.get("x-real-client-ip", "").strip()
        if real_client:
            return real_client
    # Fallback: direct connection IP (safe in localhost-only setups)
    return request.client.host if request.client else "0.0.0.0"


def _user_id(request: Request) -> str | None:
    """
    Returns the authenticated userId forwarded by the Next.js proxy.
    Trusted ONLY when INTERNAL_API_KEY is validated (called after _require_internal_key).
    Returns None for unauthenticated (guest) requests.
    """
    if not settings.INTERNAL_API_KEY:
        return None  # dev without proxy — no trusted userId
    uid = request.headers.get("x-user-id", "").strip()
    return uid if uid else None


@router.post("/ask")
async def ask(request: Request, body: AskRequest) -> JSONResponse:
    _require_internal_key(request)
    ip = _client_ip(request)
    uid = _user_id(request)

    try:
        result: OrchestratorResponse = await run(body, client_ip=ip, user_id=uid)
    except SafetyCheckError as exc:
        http_status = 429 if exc.safety_level == "RATE_LIMITED" else 400
        return JSONResponse(
            status_code=http_status,
            content={"error": str(exc), "safetyLevel": exc.safety_level},
        )
    except HighCostAlertError as exc:
        log.error("daily_cost_exceeded", spent=exc.spent, limit=exc.limit)
        return JSONResponse(
            status_code=503,
            content={"error": "الخدمة غير متاحة مؤقتًا. يُرجى المحاولة لاحقًا."},
        )
    except (AllProvidersBillingError, BillingError) as exc:
        log.error("ask.billing_exhausted", error=str(exc)[:200])
        return JSONResponse(
            status_code=503,
            content={
                "error": "عذرًا، انتهى رصيد مزوّد الخدمة. "
                         "لا يمكن الإجابة حالياً لتفادي معلومات غير دقيقة. "
                         "يُرجى المحاولة لاحقًا أو التواصل مع مشرف الموقع.",
                "safetyLevel": "BILLING_EXHAUSTED",
            },
        )
    except Exception as exc:
        from monitoring.errors import capture_exception
        log.error("ask.unhandled", error=str(exc))
        capture_exception(exc, context={"workflow": body.workflow if hasattr(body, "workflow") else "unknown"})
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="حدث خطأ غير متوقع.",
        )

    # Structured metrics log (picked up by log aggregators / Sentry)
    log_request_metric(RequestMetric(
        workflow=result.workflow,
        model=result.model,
        duration_ms=result.duration_ms,
        tokens_in=result.tokens_in,
        tokens_out=result.tokens_out,
        cost_usd=result.cost_usd,
        cached=result.cached,
        safety_level=result.safety_level,
    ))

    return JSONResponse(content={
        "answer": result.answer,
        "citations": [c.model_dump(by_alias=True) for c in result.citations],
        "metadata": {
            "model": result.model,
            "durationMs": result.duration_ms,
            "costUsd": result.cost_usd,
            "tokensIn": result.tokens_in,
            "tokensOut": result.tokens_out,
            "workflow": result.workflow,
            "cached": result.cached,
        },
        "conversationId": result.conversation_id,
        "safetyLevel": result.safety_level,
    })
