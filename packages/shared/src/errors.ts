// Base application error
export class AppError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly statusCode: number = 500,
    public readonly context?: Record<string, unknown>
  ) {
    super(message);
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

// ---- Safety errors ----
export class SafetyCheckError extends AppError {
  constructor(
    message: string,
    public readonly safetyLevel: "SENSITIVE" | "DANGEROUS",
    context?: Record<string, unknown>
  ) {
    super(message, "SAFETY_CHECK_FAILED", 400, context);
  }
}

export class SafetyBypassError extends AppError {
  constructor(context?: Record<string, unknown>) {
    super(
      "Safety check was bypassed — critical error",
      "SAFETY_BYPASS",
      500,
      context
    );
  }
}

// ---- LLM errors ----
export class LLMError extends AppError {
  constructor(
    message: string,
    public readonly provider: "anthropic" | "openai" | "groq",
    context?: Record<string, unknown>
  ) {
    super(message, "LLM_ERROR", 503, context);
  }
}

export class LLMTimeoutError extends LLMError {
  constructor(provider: "anthropic" | "openai" | "groq", timeoutMs: number) {
    super(
      `LLM request timed out after ${timeoutMs}ms`,
      provider,
      { timeoutMs }
    );
    this.name = "LLMTimeoutError";
  }
}

export class AllProvidersFailedError extends AppError {
  constructor(context?: Record<string, unknown>) {
    super(
      "All LLM providers failed — no fallback available",
      "API_DOWN",
      503,
      context
    );
  }
}

// ---- RAG / search errors ----
export class QdrantError extends AppError {
  constructor(message: string, context?: Record<string, unknown>) {
    super(message, "QDRANT_ERROR", 503, context);
  }
}

export class EmbeddingError extends AppError {
  constructor(message: string, context?: Record<string, unknown>) {
    super(message, "EMBEDDING_ERROR", 503, context);
  }
}

// ---- Database errors ----
export class DatabaseError extends AppError {
  constructor(message: string, context?: Record<string, unknown>) {
    super(message, "DATABASE_ERROR", 503, context);
  }
}

// ---- Validation errors ----
export class ValidationError extends AppError {
  constructor(message: string, context?: Record<string, unknown>) {
    super(message, "VALIDATION_ERROR", 400, context);
  }
}

// ---- Rate limit errors ----
export class RateLimitError extends AppError {
  constructor(userId: string) {
    super(
      "Rate limit exceeded — too many requests",
      "RATE_LIMIT_EXCEEDED",
      429,
      { userId }
    );
  }
}

// ---- Cost guard ----
export class HighCostAlertError extends AppError {
  constructor(costUsd: number, thresholdUsd: number) {
    super(
      `Cost alert: $${costUsd.toFixed(4)} exceeds threshold $${thresholdUsd}`,
      "HIGH_COST_ALERT",
      500,
      { costUsd, thresholdUsd }
    );
  }
}

// ---- Type guard ----
export function isAppError(err: unknown): err is AppError {
  return err instanceof AppError;
}
