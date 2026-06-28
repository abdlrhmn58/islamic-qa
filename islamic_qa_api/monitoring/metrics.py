"""
Request metrics — structured log entry per completed request.
Picked up by log aggregators (Datadog, CloudWatch, Loki, etc.)
"""
from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timezone

import structlog

log = structlog.get_logger()


@dataclass
class RequestMetric:
    workflow: str
    model: str
    duration_ms: int
    tokens_in: int
    tokens_out: int
    cost_usd: float
    cached: bool
    safety_level: str
    timestamp: str = field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )


def log_request_metric(m: RequestMetric) -> None:
    """Emit one structured log line per request for observability pipelines."""
    log.info(
        "request_metric",
        workflow=m.workflow,
        model=m.model,
        duration_ms=m.duration_ms,
        tokens_in=m.tokens_in,
        tokens_out=m.tokens_out,
        cost_usd=round(m.cost_usd, 6),
        cached=m.cached,
        safety_level=m.safety_level,
        ts=m.timestamp,
    )
