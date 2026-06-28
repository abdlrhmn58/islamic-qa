"""
Supabase queries — mirrors TypeScript packages/db/src/queries.ts
Uses service-role key for server-side writes (qa_logs).
Gracefully no-ops when Supabase is not configured (dev mode).
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta
from typing import Any

import structlog

from config import settings

log = structlog.get_logger()

# Lazy-initialised async client
_client = None


async def _get_client():
    """Returns AsyncClient or None if Supabase is not configured."""
    global _client
    if _client is not None:
        return _client
    if not settings.NEXT_PUBLIC_SUPABASE_URL or not settings.SUPABASE_SERVICE_ROLE_KEY:
        log.debug("db.no_config_skipping")
        return None
    try:
        from supabase import acreate_client  # type: ignore[import]
        _client = await acreate_client(
            settings.NEXT_PUBLIC_SUPABASE_URL,
            settings.SUPABASE_SERVICE_ROLE_KEY,
        )
    except Exception as e:
        log.error("db.init_failed", error=str(e))
        return None
    return _client


# ── Write ─────────────────────────────────────────────────────────────────────

@dataclass
class QALogEntry:
    question: str
    answer: str
    madhab: str
    language: str
    workflow: str
    model: str
    tokens_in: int
    tokens_out: int
    cost_usd: float
    duration_ms: int
    conversation_id: str | None = None
    citations_count: int = 0
    safety_level: str = "SAFE"


async def upsert_conversation(
    conversation_id: str,
    user_id: str,
    language: str,
    madhab: str,
    title: str | None = None,
) -> None:
    """Create conversation row if it doesn't exist, update timestamp if it does."""
    client = await _get_client()
    if client is None:
        return
    try:
        await (
            client.table("conversations")
            .upsert({
                "id": conversation_id,
                "user_id": user_id,
                "language": language,
                "madhab": madhab,
                **({"title": title} if title else {}),
            }, on_conflict="id")
            .execute()
        )
    except Exception as e:
        log.error("db.upsert_conversation_failed", error=str(e))


async def save_message(
    conversation_id: str,
    role: str,
    content: str,
    workflow: str | None = None,
    model: str | None = None,
    tokens_in: int = 0,
    tokens_out: int = 0,
    cost_usd: float = 0.0,
    duration_ms: int = 0,
    safety_level: str = "SAFE",
) -> str | None:
    """Insert a single message row, return its id."""
    client = await _get_client()
    if client is None:
        return None
    try:
        result = await (
            client.table("messages")
            .insert({
                "conversation_id": conversation_id,
                "role": role,
                "content": content,
                "workflow": workflow,
                "model_used": model,
                "tokens_in": tokens_in,
                "tokens_out": tokens_out,
                "cost_usd": cost_usd,
                "duration_ms": duration_ms,
                "safety_level": safety_level,
            })
            .execute()
        )
        if result.data:
            return result.data[0].get("id")
    except Exception as e:
        log.error("db.save_message_failed", error=str(e))
    return None


async def list_conversations(user_id: str, limit: int = 30) -> list[dict]:
    """Return latest conversations for a user, newest first."""
    client = await _get_client()
    if client is None:
        return []
    try:
        result = await (
            client.table("conversations")
            .select("id,title,language,madhab,created_at,updated_at")
            .eq("user_id", user_id)
            .order("updated_at", desc=True)
            .limit(limit)
            .execute()
        )
        return result.data or []
    except Exception as e:
        log.error("db.list_conversations_failed", error=str(e))
        return []


async def get_conversation_messages(conversation_id: str) -> list[dict]:
    """Return all messages for a conversation ordered by creation time."""
    client = await _get_client()
    if client is None:
        return []
    try:
        result = await (
            client.table("messages")
            .select("id,role,content,workflow,model_used,created_at")
            .eq("conversation_id", conversation_id)
            .order("created_at", desc=False)
            .execute()
        )
        return result.data or []
    except Exception as e:
        log.error("db.get_messages_failed", error=str(e))
        return []


async def log_qa_request(entry: QALogEntry) -> str | None:
    """Insert a Q&A log record. Returns the inserted row ID or None on failure."""
    client = await _get_client()
    if client is None:
        return None
    try:
        result = await (
            client.table("qa_logs")
            .insert({
                "question": entry.question,
                "answer": entry.answer,
                "madhab": entry.madhab,
                "language": entry.language,
                "workflow": entry.workflow,
                "model": entry.model,
                "tokens_in": entry.tokens_in,
                "tokens_out": entry.tokens_out,
                "cost_usd": entry.cost_usd,
                "duration_ms": entry.duration_ms,
                "conversation_id": entry.conversation_id,
                "citations_count": entry.citations_count,
                "safety_level": entry.safety_level,
            })
            .execute()
        )
        if result.data:
            return result.data[0].get("id")
    except Exception as e:
        log.error("db.log_failed", error=str(e))
    return None


# ── Read ──────────────────────────────────────────────────────────────────────

async def get_metrics(days: int = 7) -> dict[str, Any]:
    """Aggregated metrics for the last N days. Falls back to empty dict."""
    client = await _get_client()
    if client is None:
        return {}
    try:
        since = (date.today() - timedelta(days=days)).isoformat()
        result = await (
            client.table("qa_logs")
            .select("cost_usd,tokens_in,tokens_out,workflow,duration_ms,safety_level")
            .gte("created_at", f"{since}T00:00:00")
            .execute()
        )
        rows: list[dict] = result.data or []
        total = len(rows)
        return {
            "days": days,
            "total_requests": total,
            "total_cost_usd": round(sum(r.get("cost_usd", 0) for r in rows), 6),
            "total_tokens_in": sum(r.get("tokens_in", 0) for r in rows),
            "total_tokens_out": sum(r.get("tokens_out", 0) for r in rows),
            "avg_duration_ms": (
                int(sum(r.get("duration_ms", 0) for r in rows) / total) if total else 0
            ),
            "workflow_counts": _count_by(rows, "workflow"),
            "safety_counts": _count_by(rows, "safety_level"),
        }
    except Exception as e:
        log.error("db.metrics_failed", error=str(e))
        return {}


def _count_by(rows: list[dict], key: str) -> dict[str, int]:
    counts: dict[str, int] = {}
    for row in rows:
        val = str(row.get(key, "unknown"))
        counts[val] = counts.get(val, 0) + 1
    return counts
