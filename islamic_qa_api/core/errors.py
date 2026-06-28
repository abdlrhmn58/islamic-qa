"""
Error types mirroring TypeScript packages/shared/src/errors.ts
"""
from typing import Any


class AppError(Exception):
    def __init__(self, message: str, context: dict[str, Any] | None = None):
        super().__init__(message)
        self.context = context or {}


class LLMError(AppError):
    def __init__(self, message: str, provider: str, context: dict | None = None):
        super().__init__(message, context)
        self.provider = provider


class LLMTimeoutError(LLMError):
    def __init__(self, provider: str, timeout_ms: int):
        super().__init__(
            f"{provider} timed out after {timeout_ms}ms",
            provider,
            {"timeoutMs": timeout_ms},
        )


class BillingError(LLMError):
    """Raised when a provider rejects the request due to billing / quota exhaustion.
    Subclasses LLMError so it participates in the router fallback chain."""


class AllProvidersFailedError(AppError):
    pass


class AllProvidersBillingError(AppError):
    """Raised when every provider in the fallback chain is out of credits."""


class SafetyCheckError(AppError):
    def __init__(self, message: str, safety_level: str, context: dict | None = None):
        super().__init__(message, context)
        self.safety_level = safety_level


class SafetyBypassError(AppError):
    pass


class ValidationError(AppError):
    pass


class DatabaseError(AppError):
    pass


class HighCostAlertError(AppError):
    def __init__(self, spent: float, limit: float):
        super().__init__(
            f"Daily cost limit exceeded: ${spent:.4f} > ${limit:.2f}",
            {"spentUsd": spent, "limitUsd": limit},
        )
        self.spent = spent
        self.limit = limit
