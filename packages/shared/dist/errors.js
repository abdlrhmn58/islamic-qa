"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.HighCostAlertError = exports.RateLimitError = exports.ValidationError = exports.DatabaseError = exports.EmbeddingError = exports.QdrantError = exports.AllProvidersFailedError = exports.LLMTimeoutError = exports.LLMError = exports.SafetyBypassError = exports.SafetyCheckError = exports.AppError = void 0;
exports.isAppError = isAppError;
// Base application error
class AppError extends Error {
    code;
    statusCode;
    context;
    constructor(message, code, statusCode = 500, context) {
        super(message);
        this.code = code;
        this.statusCode = statusCode;
        this.context = context;
        this.name = this.constructor.name;
        // Maintains proper prototype chain in TypeScript
        Object.setPrototypeOf(this, new.target.prototype);
    }
    toJSON() {
        return {
            name: this.name,
            code: this.code,
            message: this.message,
            statusCode: this.statusCode,
            context: this.context,
        };
    }
}
exports.AppError = AppError;
// ---- Safety errors ----
class SafetyCheckError extends AppError {
    safetyLevel;
    constructor(message, safetyLevel, context) {
        super(message, "SAFETY_CHECK_FAILED", 400, context);
        this.safetyLevel = safetyLevel;
    }
}
exports.SafetyCheckError = SafetyCheckError;
class SafetyBypassError extends AppError {
    constructor(context) {
        super("Safety check was bypassed — critical error", "SAFETY_BYPASS", 500, context);
    }
}
exports.SafetyBypassError = SafetyBypassError;
// ---- LLM errors ----
class LLMError extends AppError {
    provider;
    constructor(message, provider, context) {
        super(message, "LLM_ERROR", 503, context);
        this.provider = provider;
    }
}
exports.LLMError = LLMError;
class LLMTimeoutError extends LLMError {
    constructor(provider, timeoutMs) {
        super(`LLM request timed out after ${timeoutMs}ms`, provider, { timeoutMs });
        this.name = "LLMTimeoutError";
    }
}
exports.LLMTimeoutError = LLMTimeoutError;
class AllProvidersFailedError extends AppError {
    constructor(context) {
        super("All LLM providers failed — no fallback available", "API_DOWN", 503, context);
    }
}
exports.AllProvidersFailedError = AllProvidersFailedError;
// ---- RAG / search errors ----
class QdrantError extends AppError {
    constructor(message, context) {
        super(message, "QDRANT_ERROR", 503, context);
    }
}
exports.QdrantError = QdrantError;
class EmbeddingError extends AppError {
    constructor(message, context) {
        super(message, "EMBEDDING_ERROR", 503, context);
    }
}
exports.EmbeddingError = EmbeddingError;
// ---- Database errors ----
class DatabaseError extends AppError {
    constructor(message, context) {
        super(message, "DATABASE_ERROR", 503, context);
    }
}
exports.DatabaseError = DatabaseError;
// ---- Validation errors ----
class ValidationError extends AppError {
    constructor(message, context) {
        super(message, "VALIDATION_ERROR", 400, context);
    }
}
exports.ValidationError = ValidationError;
// ---- Rate limit errors ----
class RateLimitError extends AppError {
    constructor(userId) {
        super("Rate limit exceeded — too many requests", "RATE_LIMIT_EXCEEDED", 429, { userId });
    }
}
exports.RateLimitError = RateLimitError;
// ---- Cost guard ----
class HighCostAlertError extends AppError {
    constructor(costUsd, thresholdUsd) {
        super(`Cost alert: $${costUsd.toFixed(4)} exceeds threshold $${thresholdUsd}`, "HIGH_COST_ALERT", 500, { costUsd, thresholdUsd });
    }
}
exports.HighCostAlertError = HighCostAlertError;
// ---- Type guard ----
function isAppError(err) {
    return err instanceof AppError;
}
//# sourceMappingURL=errors.js.map