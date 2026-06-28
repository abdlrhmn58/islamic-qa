"""
Reranker — mirrors TypeScript packages/rag/src/reranker.ts

Final score = vector*0.85 + source_authority*0.15
(keyword overlap removed — it disadvantages hadith texts that use different
 vocabulary than the question, e.g. "ركعات الضحى" vs "صلاة الضحى")

Source authority weights:
  Tier 1 (1.00): البخاري، مسلم، القرطبي، ابن كثير
  Tier 2 (0.90): الترمذي، النسائي، أبو داود، الطبري، Tanzil
  Tier 3 (0.80): ابن ماجه، موطأ مالك، السعدي، الدارمي، مسند أحمد
  Tier 4 (0.70): السيرة + مصادر غير معروفة
"""
from config import settings
from rag.search import SearchResult
import dataclasses


# ─── ترجيح المصادر ────────────────────────────────────────────────────────────
# الحديث
_HADITH_WEIGHTS: dict[str, float] = {
    "صحيح البخاري": 1.00,
    "صحيح مسلم":   1.00,   # same tier as البخاري — both mutafaq alaih
    "جامع الترمذي": 0.88,
    "سنن النسائي":  0.87,
    "سنن أبي داود": 0.86,
    "سنن ابن ماجه": 0.83,
    "موطأ مالك":   0.82,
    "مسند الإمام أحمد بن حنبل": 0.80,
    "سنن الدارمي": 0.78,
}

# التفسير
_TAFSIR_WEIGHTS: dict[str, float] = {
    "تفسير القرطبي":  1.00,  # الأشمل في الأحكام
    "تفسير ابن كثير": 0.98,  # الأشهر والأوسع انتشاراً
    "تفسير الطبري":  0.92,  # أقدم التفاسير وأوثقها
    "تفسير السعدي":  0.85,  # ميسّر وموثوق
}

# مصادر أخرى
_OTHER_WEIGHTS: dict[str, float] = {
    "Tanzil":       0.95,  # نص القرآن الكريم
    "السيرة النبوية": 0.75,
}

# جمع الكل في قاموس واحد
SOURCE_WEIGHTS: dict[str, float] = {
    **_HADITH_WEIGHTS,
    **_TAFSIR_WEIGHTS,
    **_OTHER_WEIGHTS,
}

_DEFAULT_WEIGHT = 0.70  # مصادر غير مصنّفة


def _source_authority(source: str) -> float:
    return SOURCE_WEIGHTS.get(source, _DEFAULT_WEIGHT)


def _combined_score(query: str, result: SearchResult) -> float:
    authority = _source_authority(result.source)
    # vector 85% | source authority 15%
    # keyword overlap intentionally excluded — it penalizes hadith texts
    # that use different vocabulary than the question (e.g. "ركعات" vs "صلاة")
    return min(1.0, result.score * 0.85 + authority * 0.15)


_MAX_PER_SOURCE = 2  # diversity cap: no single source dominates the final list


def rerank(
    *,
    query: str,
    results: list[SearchResult],
    top_k: int | None = None,
) -> list[SearchResult]:
    top_k = top_k or settings.RAG_RERANK_TOP_K
    min_score = settings.MIN_RERANKED_SCORE

    scored = [(r, _combined_score(query, r)) for r in results]
    filtered = [(r, s) for r, s in scored if s >= min_score]
    filtered.sort(key=lambda x: x[1], reverse=True)

    if not filtered:
        # fallback: return all results sorted by combined score (don't return empty)
        scored.sort(key=lambda x: x[1], reverse=True)
        filtered = scored

    # Apply source diversity: limit results per source to avoid one book monopolising
    source_counts: dict[str, int] = {}
    diverse: list[tuple[SearchResult, float]] = []
    for r, s in filtered:
        count = source_counts.get(r.source, 0)
        if count < _MAX_PER_SOURCE:
            diverse.append((r, s))
            source_counts[r.source] = count + 1
        if len(diverse) == top_k:
            break

    # If diversity filter left us short, fill from remaining
    if len(diverse) < top_k:
        used_ids = {id(r) for r, _ in diverse}
        for r, s in filtered:
            if id(r) not in used_ids:
                diverse.append((r, s))
            if len(diverse) == top_k:
                break

    return [
        dataclasses.replace(r, score=s)
        for r, s in diverse
    ]
