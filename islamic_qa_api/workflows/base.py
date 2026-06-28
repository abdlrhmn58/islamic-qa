"""
Shared base types and RAG helpers used by all workflow modules.
Centralised here to avoid circular imports between workflow files.
"""
from __future__ import annotations

from dataclasses import dataclass, field

from core.schemas import Citation
from rag.search import SearchResult


@dataclass
class WorkflowResult:
    answer: str
    citations: list[Citation]
    workflow: str
    model: str
    tokens_in: int
    tokens_out: int
    cost_usd: float
    duration_ms: int


# ── Language helpers ──────────────────────────────────────────────────────────

def lang_note(language: str) -> str:
    """Appended to any system prompt to override the default Arabic output."""
    if language == "en":
        return (
            "\n\nIMPORTANT: The user's interface is in English. "
            "Respond entirely in clear, formal English. "
            "Keep Islamic terms (e.g. Salah, Zakat, Hadith, Madhab) in their common English transliterations."
        )
    return ""


# ── RAG formatting helpers ────────────────────────────────────────────────────

def format_context(results: list[SearchResult]) -> str:
    """Turn reranked search results into a numbered context block for the LLM."""
    if not results:
        return "لا توجد مصادر متاحة."
    parts = [f"[{i}] المصدر: {r.source}\n{r.text}" for i, r in enumerate(results, 1)]
    return "\n\n".join(parts)


def to_citation(r: SearchResult) -> Citation:
    """Convert a SearchResult to a Citation response object."""
    return Citation(
        id=r.id,
        text=r.text,
        source=r.source,
        score=round(r.score, 4),
        category=r.category,
        source_url=r.source_url,
        metadata=r.metadata or {},
    )
