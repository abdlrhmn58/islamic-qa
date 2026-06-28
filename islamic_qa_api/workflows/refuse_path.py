"""
Refuse Path Workflow — mirrors TypeScript packages/workflows/src/refuse_path.ts

No LLM call — instant polite refusal in the user's language.
Triggered for DANGEROUS questions or explicitly out-of-scope content.
"""
from __future__ import annotations

import time

from workflows.base import WorkflowResult

_MESSAGES: dict[str, str] = {
    "ar": (
        "عذرًا، هذا السؤال خارج نطاق ما يمكنني الإجابة عليه. "
        "أنا متخصص في الأسئلة الفقهية الإسلامية المتعلقة بالعبادات "
        "والمعاملات والأحوال الشخصية."
    ),
    "en": (
        "I'm sorry, this question is outside the scope of what I can answer. "
        "I specialise in Islamic fiqh questions related to acts of worship, "
        "transactions, and personal matters."
    ),
    "fr": (
        "Je suis désolé, cette question dépasse le cadre de ce que je peux répondre. "
        "Je suis spécialisé dans les questions de fiqh islamique relatives "
        "aux actes d'adoration, aux transactions et aux affaires personnelles."
    ),
    "ur": (
        "معذرت، یہ سوال میری دائرہ اختیار سے باہر ہے۔ "
        "میں عبادات، معاملات اور احوال شخصیہ سے متعلق "
        "فقہی سوالات میں مہارت رکھتا ہوں۔"
    ),
    "id": (
        "Maaf, pertanyaan ini di luar lingkup yang dapat saya jawab. "
        "Saya spesialis dalam pertanyaan fiqih Islam yang berkaitan dengan "
        "ibadah, muamalah, dan hukum perdata."
    ),
}


async def run_refuse_path(
    question: str,
    language: str = "ar",
    madhab: str = "general",
    history: list[dict] | None = None,
) -> WorkflowResult:
    t0 = time.monotonic()
    message = _MESSAGES.get(language, _MESSAGES["ar"])
    duration_ms = int((time.monotonic() - t0) * 1000)

    return WorkflowResult(
        answer=message,
        citations=[],
        workflow="refuse_path",
        model="none",
        tokens_in=0,
        tokens_out=0,
        cost_usd=0.0,
        duration_ms=duration_ms,
    )
