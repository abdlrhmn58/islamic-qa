"""
Error monitoring — mirrors TypeScript monitoring/errors.ts

• Captures exceptions to Sentry when SENTRY_DSN is configured.
• Redacts user content before capture (no question text leaks to Sentry).
• Gracefully no-ops when Sentry is not installed or SENTRY_DSN is unset.
"""
from __future__ import annotations

import re
import structlog

log = structlog.get_logger()

# Patterns that might contain user-submitted text — redact before logging
_REDACT = [
    (re.compile(r'"question"\s*:\s*"[^"]{10,}"'), '"question":"[REDACTED]"'),
    (re.compile(r'"content"\s*:\s*"[^"]{10,}"'),  '"content":"[REDACTED]"'),
    (re.compile(r'"prompt"\s*:\s*"[^"]{10,}"'),   '"prompt":"[REDACTED]"'),
    (re.compile(r'"text"\s*:\s*"[^"]{10,}"'),      '"text":"[REDACTED]"'),
    (re.compile(r'"input"\s*:\s*"[^"]{10,}"'),     '"input":"[REDACTED]"'),
    (re.compile(r'\bsk-[A-Za-z0-9_-]{10,}\b'),    "[API_KEY]"),
]

# Context keys that may contain user-submitted text — drop before Sentry
_SENSITIVE_CONTEXT_KEYS = frozenset({"question", "content", "prompt", "text", "input", "answer"})


def redact(text: str) -> str:
    """Remove user content snippets from log/error strings."""
    for pattern, replacement in _REDACT:
        text = pattern.sub(replacement, text)
    return text


def capture_exception(exc: Exception, context: dict | None = None) -> None:
    """
    Send exception to Sentry (if configured) else fall back to structured log.
    Never raises — monitoring must not break the application.
    """
    try:
        from config import settings
        if settings.SENTRY_DSN:
            import sentry_sdk  # type: ignore[import]
            with sentry_sdk.push_scope() as scope:
                if context:
                    for k, v in context.items():
                        if k in _SENSITIVE_CONTEXT_KEYS:
                            continue  # never send user text to Sentry
                        scope.set_extra(k, redact(str(v))[:200])
            sentry_sdk.capture_exception(exc)
        else:
            log.error(
                "exception_captured",
                exc_type=type(exc).__name__,
                message=redact(str(exc))[:300],
                context=context,
            )
    except Exception:
        pass  # Never let monitoring code crash the app
