"""
GET /api/metrics — admin-only aggregated metrics

Protected by X-Admin-Key header (must match ADMIN_API_KEY env var).
Query param: ?days=7  (clamped to 1–90)
"""
from __future__ import annotations

import hmac

from fastapi import APIRouter, HTTPException, Request, status
from fastapi.responses import JSONResponse
import structlog

from config import settings
from db.queries import get_metrics
from llm.cache import get_daily_spend

log = structlog.get_logger()
router = APIRouter()


@router.get("/metrics")
async def metrics(request: Request, days: int = 7) -> JSONResponse:
    admin_key = request.headers.get("x-admin-key", "")
    if not settings.ADMIN_API_KEY or not hmac.compare_digest(admin_key, settings.ADMIN_API_KEY):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Unauthorized")

    days = max(1, min(days, 90))

    db_data = await get_metrics(days=days)
    daily_spend = await get_daily_spend()

    return JSONResponse(content={
        **db_data,
        "dailySpendUsd": round(daily_spend, 6),
        "dailyLimitUsd": settings.DAILY_COST_LIMIT_USD,
        "spendPercent": round(daily_spend / settings.DAILY_COST_LIMIT_USD * 100, 1),
    })
