"""
Embeddings — text-embedding-3-small @ 1024 dims (same as TypeScript)
"""
from openai import AsyncOpenAI
import structlog

from config import settings
from core.errors import BillingError, LLMError

log = structlog.get_logger()

_client: AsyncOpenAI | None = None


def get_client() -> AsyncOpenAI:
    global _client
    if _client is None:
        _client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)
    return _client


def _classify_embed_error(e: Exception) -> None:
    """Re-raise openai errors as BillingError or LLMError."""
    import openai as _openai
    if isinstance(e, (_openai.AuthenticationError, _openai.PermissionDeniedError)):
        raise BillingError(f"Embedding provider auth/billing: {e}", "openai")
    if isinstance(e, _openai.RateLimitError):
        msg = str(e).lower()
        if any(k in msg for k in ("insufficient_quota", "billing", "quota", "balance", "exceeded")):
            raise BillingError(f"Embedding quota exhausted: {e}", "openai")
    raise LLMError(f"Embedding failed: {e}", "openai")


async def embed_text(text: str) -> list[float]:
    client = get_client()
    try:
        response = await client.embeddings.create(
            model=settings.EMBEDDING_MODEL,
            input=text,
            dimensions=settings.EMBEDDING_DIMENSIONS,
        )
        return response.data[0].embedding
    except Exception as e:
        _classify_embed_error(e)
        raise  # unreachable but satisfies type checker


async def embed_batch(texts: list[str]) -> list[list[float]]:
    if not texts:
        return []
    client = get_client()
    try:
        response = await client.embeddings.create(
            model=settings.EMBEDDING_MODEL,
            input=texts,
            dimensions=settings.EMBEDDING_DIMENSIONS,
        )
        return [item.embedding for item in response.data]
    except Exception as e:
        _classify_embed_error(e)
        raise  # unreachable
