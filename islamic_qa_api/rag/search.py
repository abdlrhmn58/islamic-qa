"""
Qdrant semantic search — mirrors TypeScript packages/rag/src/searcher.ts
Uses the SAME collection (islamic_qa) — no data migration needed.
"""
from dataclasses import dataclass, field
from typing import Any

from qdrant_client import AsyncQdrantClient
from qdrant_client.models import Filter, FieldCondition, MatchValue, ScoredPoint  # type: ignore[attr-defined]
import structlog

from config import settings
from core.errors import BillingError
from rag.embeddings import embed_text

log = structlog.get_logger()


@dataclass
class SearchResult:
    id: str
    text: str
    source: str
    score: float
    category: str | None = None
    source_url: str | None = None
    metadata: dict[str, Any] = field(default_factory=dict)


_client: AsyncQdrantClient | None = None


def get_client() -> AsyncQdrantClient:
    global _client
    if _client is None:
        _client = AsyncQdrantClient(
            url=settings.QDRANT_URL,
            api_key=settings.QDRANT_API_KEY or None,
        )
    return _client


def _build_filter(filters: dict) -> Filter | None:
    conditions = [
        FieldCondition(key=k, match=MatchValue(value=v))
        for k, v in filters.items()
        if v is not None
    ]
    return Filter(must=conditions) if conditions else None


def _to_result(point: ScoredPoint) -> SearchResult:
    payload = point.payload or {}
    meta = {k: v for k, v in payload.items() if k not in ("text", "source", "category", "sourceUrl")}
    return SearchResult(
        id=str(point.id),
        text=payload.get("text", ""),
        source=payload.get("source", ""),
        score=point.score,
        category=payload.get("category"),
        source_url=payload.get("sourceUrl"),
        metadata=meta,
    )


async def search(
    *,
    query: str,
    top_k: int | None = None,
    filters: dict | None = None,
) -> list[SearchResult]:
    top_k = top_k or settings.RAG_TOP_K
    try:
        client = get_client()
        vector = await embed_text(query)  # raises BillingError if provider billing exhausted
        response = await client.query_points(
            collection_name=settings.QDRANT_COLLECTION_NAME,
            query=vector,
            limit=top_k,
            score_threshold=settings.SIMILARITY_THRESHOLD,
            query_filter=_build_filter(filters or {}),
            with_payload=True,
        )
        points = response.points
        log.debug("qdrant.search_done", hits=len(points), query_len=len(query))
        return [_to_result(p) for p in points]
    except BillingError:
        raise  # let workflows handle billing errors explicitly
    except Exception as e:
        log.error("qdrant.search_failed", error=str(e))
        return []
