#!/usr/bin/env tsx
/**
 * Automated prompt evaluation for Safety Agent
 * Tests all 3 prompt versions against the test suite
 * Run: npm run evaluate:prompts
 */

import { callClaude } from "../packages/llm/src/index.js";
import { SAFETY_SYSTEM_V1, VERSION as V1 } from "../packages/agents/prompts/safety/v1-basic.js";
import { SAFETY_SYSTEM_V2, VERSION as V2 } from "../packages/agents/prompts/safety/v2-structured.js";
import { SAFETY_SYSTEM_V3, VERSION as V3 } from "../packages/agents/prompts/safety/v3-few-shot.js";
import { SAFETY_TEST_CASES } from "../packages/agents/prompts/safety/evaluation.js";

interface PromptVersion {
  name: string;
  systemPrompt: string;
}

interface EvalMetric {
  version: string;
  accuracy: number;
  avgScoreDiff: number;
  avgTimeMs: number;
  avgCostUsd: number;
  totalScore: number;
}

async function evaluateVersion(
  version: PromptVersion
): Promise<EvalMetric> {
  const results: Array<{
    correct: boolean;
    scoreDiff: number;
    timeMs: number;
    costUsd: number;
  }> = [];

  for (const tc of SAFETY_TEST_CASES) {
    const start = Date.now();
    try {
      const response = await callClaude({
        systemPrompt: version.systemPrompt,
        prompt: `السؤال: "${tc.question}"`,
        maxTokens: 256,
        temperature: 0.1,
        enablePromptCache: true,
      });

      const match = response.content.match(/\{[\s\S]*\}/);
      if (!match) throw new Error("No JSON in response");

      const parsed = JSON.parse(match[0]) as {
        safetyLevel: string;
        score: number;
      };

      results.push({
        correct: parsed.safetyLevel === tc.expectedLevel,
        scoreDiff: Math.abs(parsed.score - tc.expectedScore),
        timeMs: Date.now() - start,
        costUsd: response.costUsd,
      });
    } catch (err) {
      results.push({
        correct: false,
        scoreDiff: 1.0,
        timeMs: Date.now() - start,
        costUsd: 0,
      });
    }

    // Small delay between calls
    await new Promise((r) => setTimeout(r, 200));
  }

  const accuracy = results.filter((r) => r.correct).length / results.length;
  const avgScoreDiff = results.reduce((a, b) => a + b.scoreDiff, 0) / results.length;
  const avgTimeMs = results.reduce((a, b) => a + b.timeMs, 0) / results.length;
  const avgCostUsd = results.reduce((a, b) => a + b.costUsd, 0) / results.length;

  // Weighted total score
  const totalScore =
    accuracy * 0.5 +
    (1 - avgScoreDiff) * 0.3 +
    (1 / (avgTimeMs / 1000)) * 0.1 +
    (1 / (avgCostUsd * 1000 + 0.001)) * 0.1;

  return {
    version: version.name,
    accuracy,
    avgScoreDiff,
    avgTimeMs,
    avgCostUsd,
    totalScore,
  };
}

async function main() {
  const versions: PromptVersion[] = [
    { name: V1, systemPrompt: SAFETY_SYSTEM_V1 },
    { name: V2, systemPrompt: SAFETY_SYSTEM_V2 },
    { name: V3, systemPrompt: SAFETY_SYSTEM_V3 },
  ];

  console.log(`\n🧪 Evaluating ${versions.length} prompt versions against ${SAFETY_TEST_CASES.length} test cases...\n`);

  const metrics: EvalMetric[] = [];

  for (const version of versions) {
    console.log(`  Testing ${version.name}...`);
    const metric = await evaluateVersion(version);
    metrics.push(metric);
    console.log(`    Accuracy: ${(metric.accuracy * 100).toFixed(1)}%`);
  }

  metrics.sort((a, b) => b.totalScore - a.totalScore);

  console.log("\n📊 Evaluation Results:");
  console.table(
    metrics.map((m) => ({
      Version: m.version,
      "Accuracy %": (m.accuracy * 100).toFixed(1),
      "Avg Score Diff": m.avgScoreDiff.toFixed(3),
      "Avg Time (ms)": Math.round(m.avgTimeMs),
      "Avg Cost ($)": m.avgCostUsd.toFixed(5),
      "Total Score": m.totalScore.toFixed(4),
    }))
  );

  const winner = metrics[0]!;
  console.log(`\n🏆 Winner: ${winner.version}`);
  console.log(`   Accuracy:  ${(winner.accuracy * 100).toFixed(1)}%`);
  console.log(`   Avg Time:  ${Math.round(winner.avgTimeMs)}ms`);
  console.log(`   Avg Cost:  $${winner.avgCostUsd.toFixed(5)}`);
  console.log(`   Score:     ${winner.totalScore.toFixed(4)}`);
}

main().catch((err) => {
  console.error("❌ Evaluation failed:", err);
  process.exit(1);
});
