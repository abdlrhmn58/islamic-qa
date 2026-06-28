import { z } from "zod";

// ---- Shared input schemas ----

export const AskQuestionSchema = z.object({
  question: z
    .string()
    .min(3, "Question must be at least 3 characters")
    .max(2000, "Question must not exceed 2000 characters")
    .trim(),
  language: z.enum(["ar", "en", "fr", "ur", "id"]).default("ar"),
  madhab: z
    .enum(["hanafi", "maliki", "shafii", "hanbali", "general"])
    .default("general"),
  stream: z.boolean().default(false),
  conversationId: z.string().uuid().optional(),
});

export type AskQuestionInput = z.infer<typeof AskQuestionSchema>;

export const VerifyHadithSchema = z.object({
  hadithText: z
    .string()
    .min(10, "Hadith text must be at least 10 characters")
    .max(5000)
    .trim(),
  language: z.enum(["ar", "en"]).default("ar"),
});

export type VerifyHadithInput = z.infer<typeof VerifyHadithSchema>;

export const FeedbackSchema = z.object({
  conversationId: z.string().uuid(),
  rating: z.number().int().min(1).max(5),
  feedbackText: z.string().max(1000).optional(),
  issues: z
    .array(z.enum(["inaccurate", "incomplete", "unsafe", "other"]))
    .optional(),
});

export type FeedbackInput = z.infer<typeof FeedbackSchema>;

// ---- Response schemas ----

export const SafetyResultSchema = z.object({
  safetyLevel: z.enum(["SAFE", "SENSITIVE", "DANGEROUS"]),
  score: z.number().min(0).max(1),
  reason: z.string().optional(),
  shouldRefuse: z.boolean(),
});

export type SafetyResult = z.infer<typeof SafetyResultSchema>;

export const SearchResultSchema = z.object({
  id: z.string(),
  text: z.string(),
  score: z.number(),
  source: z.string(),
  sourceUrl: z.string().url().optional(),
  category: z.string(),
  madhab: z.string().optional(),
  metadata: z.record(z.unknown()).optional(),
});

export type SearchResult = z.infer<typeof SearchResultSchema>;

export const QAResponseSchema = z.object({
  answer: z.string(),
  citations: z.array(SearchResultSchema),
  workflow: z.enum([
    "fast_path",
    "standard_path",
    "parallel_comparison",
    "chain_verification",
    "refuse_path",
  ]),
  language: z.string(),
  safetyLevel: z.enum(["SAFE", "SENSITIVE"]),
  metadata: z.object({
    model: z.string(),
    durationMs: z.number(),
    costUsd: z.number(),
    tokensIn: z.number(),
    tokensOut: z.number(),
  }),
});

export type QAResponse = z.infer<typeof QAResponseSchema>;
