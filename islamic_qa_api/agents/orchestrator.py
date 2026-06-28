"""
Orchestrator — mirrors TypeScript packages/agents/src/orchestrator.ts

Master pipeline for every user question:
  1. Rate limit check   (Redis)
  2. Daily cost guard   (Redis)
  3. Semantic cache     (Redis)
  4. Safety check       (keyword → Claude)
  5. Workflow routing   (regex → Claude)
  6. Workflow execution
  7. Cache write        (Redis)
  8. Cost tracking      (Redis)
  9. History append     (Redis)
 10. DB log             (Supabase, fire-and-forget)
"""
from __future__ import annotations

import asyncio
import json
import time
import uuid
from dataclasses import dataclass, field

import structlog

from config import settings
from core.errors import HighCostAlertError, SafetyCheckError
from core.schemas import AskRequest, Citation
from agents.safety_agent import SafetyLevel, check_safety
from workflows.base import WorkflowResult
from workflows.router import route_workflow
from llm.cache import (
    append_history,
    build_cache_key,
    check_rate_limit,
    get_cached_response,
    get_daily_spend,
    get_history,
    increment_daily_spend,
    set_cached_response,
)

log = structlog.get_logger()


@dataclass
class OrchestratorResponse:
    answer: str
    citations: list[Citation] = field(default_factory=list)
    workflow: str = "standard_path"
    model: str = ""
    tokens_in: int = 0
    tokens_out: int = 0
    cost_usd: float = 0.0
    duration_ms: int = 0
    conversation_id: str = ""
    cached: bool = False
    safety_level: SafetyLevel = "SAFE"


# ── Public entry point ────────────────────────────────────────────────────────

async def run(
    request: AskRequest,
    client_ip: str = "0.0.0.0",
    user_id: str | None = None,
) -> OrchestratorResponse:
    t0 = time.monotonic()
    conversation_id = request.conversation_id or str(uuid.uuid4())

    # 1. Rate limit ---------------------------------------------------------
    allowed = await check_rate_limit(client_ip)
    if not allowed:
        raise SafetyCheckError(
            "تم تجاوز حد الطلبات المسموح به. يُرجى الانتظار قليلًا.",
            safety_level="RATE_LIMITED",
        )

    # 2. Daily cost guard ---------------------------------------------------
    spent = await get_daily_spend()
    if spent >= settings.DAILY_COST_LIMIT_USD:
        raise HighCostAlertError(spent, settings.DAILY_COST_LIMIT_USD)

    # 3. Semantic cache -----------------------------------------------------
    cache_key = build_cache_key(request.question, request.madhab, request.language)
    cached_raw = await get_cached_response(cache_key)
    if cached_raw:
        log.info("orchestrator.cache_hit", madhab=request.madhab)
        try:
            data = json.loads(cached_raw)
            return OrchestratorResponse(
                answer=data.get("answer", ""),
                citations=[Citation.model_validate(c) for c in data.get("citations", [])],
                workflow=data.get("workflow", "cached"),
                model=data.get("model", ""),
                conversation_id=conversation_id,
                cached=True,
                safety_level="SAFE",
                duration_ms=int((time.monotonic() - t0) * 1000),
            )
        except Exception:
            pass  # Corrupt cache entry — fall through to fresh generation

    # 4. Safety check -------------------------------------------------------
    safety_level = await check_safety(request.question)
    if safety_level == "DANGEROUS":
        raise SafetyCheckError(
            "لا يمكن الإجابة على هذا السؤال لأسباب تتعلق بالسياسة العامة.",
            safety_level="DANGEROUS",
        )

    # 5. Conversation history -----------------------------------------------
    history = await get_history(conversation_id, user_id=user_id)

    # 6. Route to workflow --------------------------------------------------
    # SENSITIVE → force standard_path (more careful, RAG-grounded)
    if safety_level == "SENSITIVE":
        workflow_name = "standard_path"
        log.info("orchestrator.sensitive_override")
    else:
        workflow_name = await route_workflow(request.question, request.madhab)

    log.info("orchestrator.dispatch", workflow=workflow_name, madhab=request.madhab)

    # 7. Execute workflow ---------------------------------------------------
    result: WorkflowResult = await _dispatch(
        workflow_name=workflow_name,
        question=request.question,
        language=request.language,
        madhab=request.madhab,
        history=history,
    )

    # 7b. Sensitive disclaimer ----------------------------------------------
    if safety_level == "SENSITIVE":
        if request.language == "en":
            disclaimer = (
                "\n\n---\n"
                "⚠️ **Note:** This is a sensitive matter where scholarly opinions may differ. "
                "It is strongly recommended to consult a qualified Islamic scholar for a ruling "
                "specific to your situation. *Allah knows best.*"
            )
        else:
            disclaimer = (
                "\n\n---\n"
                "⚠️ **تنبيه:** هذا الموضوع من المسائل الحساسة التي قد تتعدد فيها الآراء الفقهية. "
                "يُنصح بشدة بالرجوع إلى عالم مختص للحصول على فتوى تناسب وضعك. *والله أعلم.*"
            )
        result.answer += disclaimer

    # 8. Cache + cost -------------------------------------------------------
    if workflow_name != "refuse_path":
        cache_payload = json.dumps({
            "answer": result.answer,
            "citations": [c.model_dump(by_alias=True) for c in result.citations],
            "workflow": result.workflow,
            "model": result.model,
        })
        await set_cached_response(cache_key, cache_payload)
        await increment_daily_spend(result.cost_usd)

    # 9. History ------------------------------------------------------------
    await append_history(conversation_id, {"role": "user", "content": request.question}, user_id=user_id)
    await append_history(conversation_id, {"role": "assistant", "content": result.answer}, user_id=user_id)

    # 10. DB log (fire-and-forget — never blocks the response) --------------
    total_ms = int((time.monotonic() - t0) * 1000)

    if user_id:
        asyncio.create_task(
            _async_save_conversation(
                conversation_id=conversation_id,
                user_id=user_id,
                question=request.question,
                answer=result.answer,
                language=request.language,
                madhab=request.madhab,
                workflow=result.workflow,
                model=result.model,
                tokens_in=result.tokens_in,
                tokens_out=result.tokens_out,
                cost_usd=result.cost_usd,
                duration_ms=total_ms,
                safety_level=safety_level,
            )
        )

    asyncio.create_task(
        _async_db_log(
            question=request.question,
            answer=result.answer,
            madhab=request.madhab,
            language=request.language,
            workflow=result.workflow,
            model=result.model,
            tokens_in=result.tokens_in,
            tokens_out=result.tokens_out,
            cost_usd=result.cost_usd,
            duration_ms=total_ms,
            conversation_id=conversation_id,
            citations_count=len(result.citations),
            safety_level=safety_level,
        )
    )

    return OrchestratorResponse(
        answer=result.answer,
        citations=result.citations,
        workflow=result.workflow,
        model=result.model,
        tokens_in=result.tokens_in,
        tokens_out=result.tokens_out,
        cost_usd=result.cost_usd,
        duration_ms=total_ms,
        conversation_id=conversation_id,
        cached=False,
        safety_level=safety_level,
    )


# ── Internal helpers ──────────────────────────────────────────────────────────

async def _dispatch(
    *,
    workflow_name: str,
    question: str,
    language: str,
    madhab: str,
    history: list[dict],
) -> WorkflowResult:
    kwargs = dict(question=question, language=language, madhab=madhab, history=history)
    match workflow_name:
        case "parallel_comparison":
            from workflows.parallel_comparison import run_parallel_comparison
            return await run_parallel_comparison(**kwargs)
        case "chain_verification":
            from workflows.chain_verification import run_chain_verification
            return await run_chain_verification(**kwargs)
        case "refuse_path":
            from workflows.refuse_path import run_refuse_path
            return await run_refuse_path(**kwargs)
        case _:
            from workflows.standard_path import run_standard_path
            return await run_standard_path(**kwargs)


async def _async_save_conversation(
    *,
    conversation_id: str,
    user_id: str,
    question: str,
    answer: str,
    language: str,
    madhab: str,
    workflow: str,
    model: str,
    tokens_in: int,
    tokens_out: int,
    cost_usd: float,
    duration_ms: int,
    safety_level: str,
) -> None:
    try:
        from db.queries import upsert_conversation, save_message
        title = question[:80] if question else None
        await upsert_conversation(conversation_id, user_id, language, madhab, title)
        await save_message(conversation_id, "user", question)
        await save_message(
            conversation_id, "assistant", answer,
            workflow=workflow, model=model,
            tokens_in=tokens_in, tokens_out=tokens_out,
            cost_usd=cost_usd, duration_ms=duration_ms,
            safety_level=safety_level,
        )
    except Exception as exc:
        log.error("orchestrator.save_conversation_failed", error=str(exc))


async def _async_db_log(**kwargs) -> None:
    try:
        from db.queries import log_qa_request, QALogEntry
        entry = QALogEntry(**kwargs)
        await log_qa_request(entry)
    except Exception as exc:
        log.error("orchestrator.db_log_failed", error=str(exc))
