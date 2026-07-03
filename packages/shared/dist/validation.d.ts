import { z } from "zod";
export declare const AskQuestionSchema: z.ZodObject<{
    question: z.ZodString;
    language: z.ZodDefault<z.ZodEnum<["ar", "en", "fr", "ur", "id"]>>;
    madhab: z.ZodDefault<z.ZodEnum<["hanafi", "maliki", "shafii", "hanbali", "general"]>>;
    stream: z.ZodDefault<z.ZodBoolean>;
    conversationId: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    question: string;
    language: "ar" | "en" | "fr" | "ur" | "id";
    madhab: "hanafi" | "maliki" | "shafii" | "hanbali" | "general";
    stream: boolean;
    conversationId?: string | undefined;
}, {
    question: string;
    language?: "ar" | "en" | "fr" | "ur" | "id" | undefined;
    madhab?: "hanafi" | "maliki" | "shafii" | "hanbali" | "general" | undefined;
    stream?: boolean | undefined;
    conversationId?: string | undefined;
}>;
export type AskQuestionInput = z.infer<typeof AskQuestionSchema>;
export declare const VerifyHadithSchema: z.ZodObject<{
    hadithText: z.ZodString;
    language: z.ZodDefault<z.ZodEnum<["ar", "en"]>>;
}, "strip", z.ZodTypeAny, {
    language: "ar" | "en";
    hadithText: string;
}, {
    hadithText: string;
    language?: "ar" | "en" | undefined;
}>;
export type VerifyHadithInput = z.infer<typeof VerifyHadithSchema>;
export declare const FeedbackSchema: z.ZodObject<{
    conversationId: z.ZodString;
    rating: z.ZodNumber;
    feedbackText: z.ZodOptional<z.ZodString>;
    issues: z.ZodOptional<z.ZodArray<z.ZodEnum<["inaccurate", "incomplete", "unsafe", "other"]>, "many">>;
}, "strip", z.ZodTypeAny, {
    conversationId: string;
    rating: number;
    issues?: ("inaccurate" | "incomplete" | "unsafe" | "other")[] | undefined;
    feedbackText?: string | undefined;
}, {
    conversationId: string;
    rating: number;
    issues?: ("inaccurate" | "incomplete" | "unsafe" | "other")[] | undefined;
    feedbackText?: string | undefined;
}>;
export type FeedbackInput = z.infer<typeof FeedbackSchema>;
export declare const SafetyResultSchema: z.ZodObject<{
    safetyLevel: z.ZodEnum<["SAFE", "SENSITIVE", "DANGEROUS"]>;
    score: z.ZodNumber;
    reason: z.ZodOptional<z.ZodString>;
    shouldRefuse: z.ZodBoolean;
}, "strip", z.ZodTypeAny, {
    safetyLevel: "SENSITIVE" | "DANGEROUS" | "SAFE";
    score: number;
    shouldRefuse: boolean;
    reason?: string | undefined;
}, {
    safetyLevel: "SENSITIVE" | "DANGEROUS" | "SAFE";
    score: number;
    shouldRefuse: boolean;
    reason?: string | undefined;
}>;
export type SafetyResult = z.infer<typeof SafetyResultSchema>;
export declare const SearchResultSchema: z.ZodObject<{
    id: z.ZodString;
    text: z.ZodString;
    score: z.ZodNumber;
    source: z.ZodString;
    sourceUrl: z.ZodOptional<z.ZodString>;
    category: z.ZodString;
    madhab: z.ZodOptional<z.ZodString>;
    metadata: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
}, "strip", z.ZodTypeAny, {
    id: string;
    score: number;
    text: string;
    source: string;
    category: string;
    madhab?: string | undefined;
    sourceUrl?: string | undefined;
    metadata?: Record<string, unknown> | undefined;
}, {
    id: string;
    score: number;
    text: string;
    source: string;
    category: string;
    madhab?: string | undefined;
    sourceUrl?: string | undefined;
    metadata?: Record<string, unknown> | undefined;
}>;
export type SearchResult = z.infer<typeof SearchResultSchema>;
export declare const QAResponseSchema: z.ZodObject<{
    answer: z.ZodString;
    citations: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        text: z.ZodString;
        score: z.ZodNumber;
        source: z.ZodString;
        sourceUrl: z.ZodOptional<z.ZodString>;
        category: z.ZodString;
        madhab: z.ZodOptional<z.ZodString>;
        metadata: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, "strip", z.ZodTypeAny, {
        id: string;
        score: number;
        text: string;
        source: string;
        category: string;
        madhab?: string | undefined;
        sourceUrl?: string | undefined;
        metadata?: Record<string, unknown> | undefined;
    }, {
        id: string;
        score: number;
        text: string;
        source: string;
        category: string;
        madhab?: string | undefined;
        sourceUrl?: string | undefined;
        metadata?: Record<string, unknown> | undefined;
    }>, "many">;
    workflow: z.ZodEnum<["fast_path", "standard_path", "parallel_comparison", "chain_verification", "refuse_path"]>;
    language: z.ZodString;
    safetyLevel: z.ZodEnum<["SAFE", "SENSITIVE"]>;
    metadata: z.ZodObject<{
        model: z.ZodString;
        durationMs: z.ZodNumber;
        costUsd: z.ZodNumber;
        tokensIn: z.ZodNumber;
        tokensOut: z.ZodNumber;
    }, "strip", z.ZodTypeAny, {
        costUsd: number;
        model: string;
        durationMs: number;
        tokensIn: number;
        tokensOut: number;
    }, {
        costUsd: number;
        model: string;
        durationMs: number;
        tokensIn: number;
        tokensOut: number;
    }>;
}, "strip", z.ZodTypeAny, {
    language: string;
    safetyLevel: "SENSITIVE" | "SAFE";
    metadata: {
        costUsd: number;
        model: string;
        durationMs: number;
        tokensIn: number;
        tokensOut: number;
    };
    answer: string;
    citations: {
        id: string;
        score: number;
        text: string;
        source: string;
        category: string;
        madhab?: string | undefined;
        sourceUrl?: string | undefined;
        metadata?: Record<string, unknown> | undefined;
    }[];
    workflow: "fast_path" | "standard_path" | "parallel_comparison" | "chain_verification" | "refuse_path";
}, {
    language: string;
    safetyLevel: "SENSITIVE" | "SAFE";
    metadata: {
        costUsd: number;
        model: string;
        durationMs: number;
        tokensIn: number;
        tokensOut: number;
    };
    answer: string;
    citations: {
        id: string;
        score: number;
        text: string;
        source: string;
        category: string;
        madhab?: string | undefined;
        sourceUrl?: string | undefined;
        metadata?: Record<string, unknown> | undefined;
    }[];
    workflow: "fast_path" | "standard_path" | "parallel_comparison" | "chain_verification" | "refuse_path";
}>;
export type QAResponse = z.infer<typeof QAResponseSchema>;
//# sourceMappingURL=validation.d.ts.map