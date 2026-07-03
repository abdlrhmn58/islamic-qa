export declare class AppError extends Error {
    readonly code: string;
    readonly statusCode: number;
    readonly context?: Record<string, unknown> | undefined;
    constructor(message: string, code: string, statusCode?: number, context?: Record<string, unknown> | undefined);
    toJSON(): {
        name: string;
        code: string;
        message: string;
        statusCode: number;
        context: Record<string, unknown> | undefined;
    };
}
export declare class SafetyCheckError extends AppError {
    readonly safetyLevel: "SENSITIVE" | "DANGEROUS";
    constructor(message: string, safetyLevel: "SENSITIVE" | "DANGEROUS", context?: Record<string, unknown>);
}
export declare class SafetyBypassError extends AppError {
    constructor(context?: Record<string, unknown>);
}
export declare class LLMError extends AppError {
    readonly provider: "anthropic" | "openai" | "groq";
    constructor(message: string, provider: "anthropic" | "openai" | "groq", context?: Record<string, unknown>);
}
export declare class LLMTimeoutError extends LLMError {
    constructor(provider: "anthropic" | "openai" | "groq", timeoutMs: number);
}
export declare class AllProvidersFailedError extends AppError {
    constructor(context?: Record<string, unknown>);
}
export declare class QdrantError extends AppError {
    constructor(message: string, context?: Record<string, unknown>);
}
export declare class EmbeddingError extends AppError {
    constructor(message: string, context?: Record<string, unknown>);
}
export declare class DatabaseError extends AppError {
    constructor(message: string, context?: Record<string, unknown>);
}
export declare class ValidationError extends AppError {
    constructor(message: string, context?: Record<string, unknown>);
}
export declare class RateLimitError extends AppError {
    constructor(userId: string);
}
export declare class HighCostAlertError extends AppError {
    constructor(costUsd: number, thresholdUsd: number);
}
export declare function isAppError(err: unknown): err is AppError;
//# sourceMappingURL=errors.d.ts.map