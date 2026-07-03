"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.QAResponseSchema = exports.SearchResultSchema = exports.SafetyResultSchema = exports.FeedbackSchema = exports.VerifyHadithSchema = exports.AskQuestionSchema = void 0;
const zod_1 = require("zod");
// ---- Shared input schemas ----
exports.AskQuestionSchema = zod_1.z.object({
    question: zod_1.z
        .string()
        .min(3, "Question must be at least 3 characters")
        .max(2000, "Question must not exceed 2000 characters")
        .trim(),
    language: zod_1.z.enum(["ar", "en", "fr", "ur", "id"]).default("ar"),
    madhab: zod_1.z
        .enum(["hanafi", "maliki", "shafii", "hanbali", "general"])
        .default("general"),
    stream: zod_1.z.boolean().default(false),
    conversationId: zod_1.z.string().uuid().optional(),
});
exports.VerifyHadithSchema = zod_1.z.object({
    hadithText: zod_1.z
        .string()
        .min(10, "Hadith text must be at least 10 characters")
        .max(5000)
        .trim(),
    language: zod_1.z.enum(["ar", "en"]).default("ar"),
});
exports.FeedbackSchema = zod_1.z.object({
    conversationId: zod_1.z.string().uuid(),
    rating: zod_1.z.number().int().min(1).max(5),
    feedbackText: zod_1.z.string().max(1000).optional(),
    issues: zod_1.z
        .array(zod_1.z.enum(["inaccurate", "incomplete", "unsafe", "other"]))
        .optional(),
});
// ---- Response schemas ----
exports.SafetyResultSchema = zod_1.z.object({
    safetyLevel: zod_1.z.enum(["SAFE", "SENSITIVE", "DANGEROUS"]),
    score: zod_1.z.number().min(0).max(1),
    reason: zod_1.z.string().optional(),
    shouldRefuse: zod_1.z.boolean(),
});
exports.SearchResultSchema = zod_1.z.object({
    id: zod_1.z.string(),
    text: zod_1.z.string(),
    score: zod_1.z.number(),
    source: zod_1.z.string(),
    sourceUrl: zod_1.z.string().url().optional(),
    category: zod_1.z.string(),
    madhab: zod_1.z.string().optional(),
    metadata: zod_1.z.record(zod_1.z.unknown()).optional(),
});
exports.QAResponseSchema = zod_1.z.object({
    answer: zod_1.z.string(),
    citations: zod_1.z.array(exports.SearchResultSchema),
    workflow: zod_1.z.enum([
        "fast_path",
        "standard_path",
        "parallel_comparison",
        "chain_verification",
        "refuse_path",
    ]),
    language: zod_1.z.string(),
    safetyLevel: zod_1.z.enum(["SAFE", "SENSITIVE"]),
    metadata: zod_1.z.object({
        model: zod_1.z.string(),
        durationMs: zod_1.z.number(),
        costUsd: zod_1.z.number(),
        tokensIn: zod_1.z.number(),
        tokensOut: zod_1.z.number(),
    }),
});
//# sourceMappingURL=validation.js.map