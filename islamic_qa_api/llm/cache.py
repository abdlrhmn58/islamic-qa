"""
Redis cache — mirrors TypeScript packages/llm/src/cache.ts
Keeps the SAME Redis key patterns so existing cache stays valid.
"""
import base64
import json
from datetime import date

import redis.asyncio as aioredis
import structlog

from config import settings

log = structlog.get_logger()

_redis: aioredis.Redis | None = None


async def get_redis() -> aioredis.Redis:
    global _redis
    if _redis is None:
        kwargs: dict = {"decode_responses": True}
        if settings.REDIS_TOKEN:
            # Managed providers (Upstash, Redis Cloud) use token as password
            kwargs["password"] = settings.REDIS_TOKEN
        if settings.REDIS_URL.startswith("rediss://"):
            # TLS connection — require cert validation in production
            import ssl
            kwargs["ssl_cert_reqs"] = ssl.CERT_REQUIRED
        _redis = aioredis.from_url(settings.REDIS_URL, **kwargs)
    return _redis


# ── Semantic cache ────────────────────────────────────────────────────────────

def build_cache_key(question: str, madhab: str, language: str = "ar") -> str:
    """qa:{language}:{madhab}:{base64(normalized)[:64]}"""
    normalized = " ".join(question.strip().lower().split())
    encoded = base64.b64encode(normalized.encode()).decode()[:64]
    return f"qa:{language}:{madhab}:{encoded}"


async def get_cached_response(key: str) -> str | None:
    try:
        r = await get_redis()
        return await r.get(key)
    except Exception:
        return None


async def set_cached_response(key: str, value: str, ttl: int | None = None) -> None:
    try:
        r = await get_redis()
        await r.set(key, value, ex=ttl or settings.SEMANTIC_CACHE_TTL)
    except Exception as e:
        log.warning("cache.write_failed", key=key, error=str(e))


async def delete_cached_response(key: str) -> None:
    try:
        r = await get_redis()
        await r.delete(key)
    except Exception:
        pass


# ── Conversation history ──────────────────────────────────────────────────────
# Key: history:{userId}:{conversationId}  when authenticated
#      history:{conversationId}           when guest (backwards compatible)

def _history_key(conversation_id: str, user_id: str | None) -> str:
    """Namespaces history by userId when available, preventing cross-user access."""
    if user_id:
        return f"history:{user_id}:{conversation_id}"
    return f"history:{conversation_id}"


async def get_history(conversation_id: str, user_id: str | None = None) -> list[dict]:
    try:
        r = await get_redis()
        raw = await r.get(_history_key(conversation_id, user_id))
        return json.loads(raw) if raw else []
    except Exception:
        return []


async def append_history(conversation_id: str, turn: dict, user_id: str | None = None) -> None:
    try:
        r = await get_redis()
        key = _history_key(conversation_id, user_id)
        raw = await r.get(key)
        history: list[dict] = json.loads(raw) if raw else []
        history.append(turn)
        if len(history) > settings.MAX_HISTORY_TURNS:
            history = history[-settings.MAX_HISTORY_TURNS:]
        await r.set(key, json.dumps(history), ex=settings.HISTORY_TTL)
    except Exception:
        pass


# ── Daily cost guard ──────────────────────────────────────────────────────────
# Key: spend:{YYYY-MM-DD}

async def get_daily_spend() -> float:
    try:
        r = await get_redis()
        value = await r.get(f"spend:{date.today().isoformat()}")
        return float(value) if value else 0.0
    except Exception:
        return 0.0


async def increment_daily_spend(cost_usd: float) -> None:
    try:
        r = await get_redis()
        key = f"spend:{date.today().isoformat()}"
        await r.incrbyfloat(key, cost_usd)
        await r.expire(key, 86_400)
    except Exception:
        pass


# ── Rate limiting (Redis-based) ───────────────────────────────────────────────
# Key: rate:{identifier}

async def check_rate_limit(identifier: str) -> bool:
    """Returns True if allowed, False if over limit."""
    try:
        r = await get_redis()
        key = f"rate:{identifier}"
        count = await r.incr(key)
        if count == 1:
            await r.expire(key, settings.RATE_LIMIT_WINDOW_MS // 1000)
        return count <= settings.RATE_LIMIT_MAX
    except Exception:
        return True  # Fail open on Redis error


# ── Health check ──────────────────────────────────────────────────────────────

async def ping_redis() -> None:
    r = await get_redis()
    await r.ping()
