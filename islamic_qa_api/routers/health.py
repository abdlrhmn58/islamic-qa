"""
GET /api/health — liveness + readiness probe

Returns 200 {"status": "ok"} when all dependencies are reachable,
503 {"status": "degraded"} with per-check details when any dep is down.
"""
from __future__ import annotations

from fastapi import APIRouter
from fastapi.responses import JSONResponse
import structlog

log = structlog.get_logger()
router = APIRouter()


@router.get("/ping")
async def ping() -> JSONResponse:
    return JSONResponse(status_code=200, content={"ok": True})


@router.get("/health")
async def health() -> JSONResponse:
    checks: dict[str, str] = {}

    # ── Redis ────────────────────────────────────────────────────────────────
    try:
        from llm.cache import ping_redis
        await ping_redis()
        checks["redis"] = "ok"
    except Exception as exc:
        checks["redis"] = f"error: {exc}"
        log.warning("health.redis_failed", error=str(exc))

    # ── Qdrant ───────────────────────────────────────────────────────────────
    try:
        from rag.search import get_client as get_qdrant
        client = get_qdrant()
        await client.get_collections()
        checks["qdrant"] = "ok"
    except Exception as exc:
        checks["qdrant"] = f"error: {exc}"
        log.warning("health.qdrant_failed", error=str(exc))

    all_ok = all(v == "ok" for v in checks.values())
    return JSONResponse(
        status_code=200 if all_ok else 503,
        content={"status": "ok" if all_ok else "degraded", "checks": checks},
    )
