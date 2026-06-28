"""
Hybrid Workflow Router ⭐
Improvement over the TypeScript regex-only approach.

Layer 1  regex patterns     free, ~0 ms
Layer 2  Claude classifier  ~$0.0001/call, only when regex is ambiguous
"""
from __future__ import annotations

import re
from typing import Literal

import structlog

log = structlog.get_logger()

WorkflowName = Literal[
    "standard_path",
    "parallel_comparison",
    "chain_verification",
    "refuse_path",
]

# ── Layer 1: compiled regex patterns ─────────────────────────────────────────

_RE_REFUSE = re.compile(
    r"(تكفير|خروج على الحاكم|جهاد هجومي|تفجير|اغتيال|قتال المسلمين)",
    re.IGNORECASE,
)

_RE_PARALLEL = re.compile(
    r"(مذاهب|المذاهب الأربعة|الفقه المقارن|خلاف العلماء|اختلاف الفقهاء"
    r"|الحنفية والمالكية|آراء الفقهاء|مقارن[اة]?)",
    re.IGNORECASE,
)

_RE_CHAIN = re.compile(
    r"(حديث|صحيح|ضعيف|موضوع|تخريج|إسناد|سند|رواة|راوٍ"
    r"|البخاري|مسلم|أبو داود|الترمذي|ابن ماجه|النسائي|أحمد)",
    re.IGNORECASE,
)

# ── Layer 2: LLM classifier prompt ───────────────────────────────────────────

_CLASSIFIER_SYSTEM = """\
صنّف السؤال الإسلامي إلى أحد هذه المسارات. أجب بكلمة واحدة فقط:

standard_path      سؤال فقهي عن حكم أو عبادة أو تعريف
parallel_comparison مقارنة آراء المذاهب الأربعة
chain_verification  التحقق من صحة حديث نبوي
refuse_path        سؤال خارج الفقه الإسلامي أو يحتوي محتوى خطيرًا

لا تضف أي شرح.
"""


async def route_workflow(question: str, madhab: str = "general") -> WorkflowName:
    """
    Returns the best workflow for this question + madhab pair.
    Logs which layer made the decision.
    """
    # Layer 1 — refuse first (safety net)
    if _RE_REFUSE.search(question):
        log.info("router.regex", workflow="refuse_path")
        return "refuse_path"

    # Layer 1 — explicit madhab → always compare all four schools
    if madhab != "general":
        log.info("router.explicit_madhab", workflow="parallel_comparison", madhab=madhab)
        return "parallel_comparison"

    # Layer 1 — parallel comparison keywords
    if _RE_PARALLEL.search(question):
        log.info("router.regex", workflow="parallel_comparison")
        return "parallel_comparison"

    # Layer 1 — hadith chain
    if _RE_CHAIN.search(question):
        log.info("router.regex", workflow="chain_verification")
        return "chain_verification"

    # fast_path removed — all questions use standard_path for better accuracy

    # Layer 2 — LLM classifier for ambiguous questions
    try:
        from llm.router import route_llm  # local import avoids circular at module load
        r = await route_llm(
            system_prompt=_CLASSIFIER_SYSTEM,
            prompt=question,
            workflow="safety",  # uses Claude (cheapest path)
            max_tokens=15,
            temperature=0.0,
            timeout_ms=5_000,
        )
        raw = r.content.strip().lower()
        valid: set[str] = {
            "standard_path", "parallel_comparison",
            "chain_verification", "refuse_path",
        }
        if raw == "fast_path":
            raw = "standard_path"  # redirect legacy classifier responses
        if raw in valid:
            log.info("router.llm", workflow=raw, preview=question[:60])
            return raw  # type: ignore[return-value]
        log.warning("router.llm_invalid_response", raw=raw)
    except Exception as exc:
        log.warning("router.llm_failed", error=str(exc))

    # Fallback — safest default
    log.info("router.fallback", workflow="standard_path")
    return "standard_path"
