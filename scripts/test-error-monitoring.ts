#!/usr/bin/env tsx
/**
 * End-to-end test for the monitoring system.
 *
 * Tests:
 *   1. Health endpoint — all services reachable
 *   2. Metrics endpoint — returns analytics summary
 *   3. Error reporter — sends to n8n (if N8N_WEBHOOK_URL is set)
 *
 * Run: npm run test:error-monitoring
 */

import { checkHealth } from "../packages/monitoring/src/health-checker.js";
import { getMetricsSummary } from "../packages/monitoring/src/metrics.js";
import { reportError } from "../packages/monitoring/src/error-reporter.js";

async function testHealth() {
  process.stdout.write("  Testing health checker... ");
  const health = await checkHealth();

  const icons = { ok: "✅", down: "❌" } as const;
  const statusLine = Object.entries(health.services)
    .map(([k, v]) => `${k}=${icons[v as "ok" | "down"]}`)
    .join("  ");

  const overall =
    health.status === "healthy"
      ? "✅ healthy"
      : health.status === "degraded"
      ? "⚠️  degraded"
      : "❌ unhealthy";

  console.log(`${overall}   (${statusLine})`);
  console.log(`     uptime: ${Math.round(health.uptimeMs / 1000)}s`);

  return health;
}

async function testMetrics() {
  process.stdout.write("  Testing metrics (last 7 days)... ");
  const summary = await getMetricsSummary(7);

  console.log(`✅`);
  console.log(`     total requests : ${summary.totalRequests}`);
  console.log(`     total cost     : $${summary.totalCostUsd}`);
  console.log(`     avg duration   : ${summary.avgDurationMs}ms`);
  console.log(
    `     workflows      : ${summary.byWorkflow.map((w) => w.workflow).join(", ") || "(none)"}`
  );

  return summary;
}

async function testErrorReporter() {
  process.stdout.write("  Testing error reporter... ");

  await reportError({
    level: "error",
    service: "test-script",
    errorType: "TestError",
    message: "This is a test error from test-error-monitoring.ts",
    context: { runAt: new Date().toISOString(), source: "manual-test" },
  });

  const webhookUrl = process.env.N8N_WEBHOOK_URL;
  if (webhookUrl) {
    console.log(`✅  (logged + sent to n8n webhook)`);
  } else {
    console.log(`✅  (logged to Supabase — N8N_WEBHOOK_URL not set, skipped webhook)`);
  }
}

async function testCriticalAlert() {
  process.stdout.write("  Testing critical alert... ");

  await reportError({
    level: "critical",
    service: "test-script",
    errorType: "TestCriticalError",
    message: "CRITICAL TEST — All LLM providers failed (test)",
    context: { runAt: new Date().toISOString() },
  });

  console.log(`✅`);
}

async function main() {
  console.log("🔍 Testing error monitoring system\n");

  let passed = 0;
  let failed = 0;

  const run = async (label: string, fn: () => Promise<unknown>) => {
    try {
      await fn();
      passed++;
    } catch (err) {
      console.error(`\n  ❌ ${label} failed:`, err instanceof Error ? err.message : err);
      failed++;
    }
  };

  await run("Health check", testHealth);
  await run("Metrics summary", testMetrics);
  await run("Error reporter", testErrorReporter);
  await run("Critical alert", testCriticalAlert);

  console.log(`\n${passed === 4 ? "✅" : "⚠️ "} ${passed}/4 tests passed`);

  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error("❌ Test runner failed:", err);
  process.exit(1);
});
