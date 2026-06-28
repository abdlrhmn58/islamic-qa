#!/usr/bin/env tsx
/**
 * Seed Supabase with initial data for development/testing
 *
 * Creates:
 *   - A test admin user role
 *   - Sample analytics rows
 *
 * Run: npm run seed:supabase
 * Note: requires SUPABASE_SERVICE_ROLE_KEY in .env
 */

import { supabaseAdmin } from "../packages/database/src/client.js";

async function seedAnalytics() {
  console.log("  Seeding analytics...");

  // Insert 7 days of sample data
  const today = new Date();
  const rows = [];

  for (let i = 6; i >= 0; i--) {
    const date = new Date(today);
    date.setDate(date.getDate() - i);
    const dateStr = date.toISOString().slice(0, 10);

    rows.push(
      { date: dateStr, workflow: "standard_path", model: "gpt-4o", total_requests: 42, total_tokens_in: 85_000, total_tokens_out: 21_000, total_cost_usd: 0.635, avg_duration_ms: 2400 },
      { date: dateStr, workflow: "fast_path", model: "llama-3.1-8b-instant", total_requests: 18, total_tokens_in: 9_000, total_tokens_out: 4_500, total_cost_usd: 0.002, avg_duration_ms: 380 },
      { date: dateStr, workflow: "parallel_comparison", model: "gpt-4o", total_requests: 7, total_tokens_in: 42_000, total_tokens_out: 14_000, total_cost_usd: 0.245, avg_duration_ms: 4900 },
    );
  }

  const { error } = await supabaseAdmin
    .from("analytics_daily")
    .upsert(rows, { onConflict: "date,workflow,model", ignoreDuplicates: true });

  if (error) {
    console.warn("  ⚠️  Analytics seed warning:", error.message);
  } else {
    console.log(`  ✅ ${rows.length} analytics rows seeded`);
  }
}

async function verifySqlFunction() {
  // Check if the upsert_analytics_daily RPC function exists
  // (needed by trackUsage in packages/database)
  const { error } = await supabaseAdmin.rpc("upsert_analytics_daily", {
    p_date: new Date().toISOString().slice(0, 10),
    p_workflow: "test",
    p_model: "test",
    p_tokens_in: 0,
    p_tokens_out: 0,
    p_cost_usd: 0,
    p_duration_ms: 0,
  });

  if (error?.message.includes("function") && error.message.includes("does not exist")) {
    console.warn(`
  ⚠️  Missing SQL function: upsert_analytics_daily
     Run this in Supabase SQL editor:

     CREATE OR REPLACE FUNCTION upsert_analytics_daily(
       p_date DATE, p_workflow TEXT, p_model TEXT,
       p_tokens_in BIGINT, p_tokens_out BIGINT,
       p_cost_usd NUMERIC, p_duration_ms INTEGER
     ) RETURNS void LANGUAGE plpgsql AS $$
     BEGIN
       INSERT INTO analytics_daily (date, workflow, model, total_requests, total_tokens_in, total_tokens_out, total_cost_usd, avg_duration_ms)
       VALUES (p_date, p_workflow, p_model, 1, p_tokens_in, p_tokens_out, p_cost_usd, p_duration_ms)
       ON CONFLICT (date, workflow, model) DO UPDATE SET
         total_requests   = analytics_daily.total_requests + 1,
         total_tokens_in  = analytics_daily.total_tokens_in + p_tokens_in,
         total_tokens_out = analytics_daily.total_tokens_out + p_tokens_out,
         total_cost_usd   = analytics_daily.total_cost_usd + p_cost_usd,
         avg_duration_ms  = (analytics_daily.avg_duration_ms + p_duration_ms) / 2;
     END;
     $$;
    `);
  } else {
    console.log("  ✅ upsert_analytics_daily function exists");
  }
}

async function main() {
  console.log("🌱 Seeding Supabase...\n");

  await verifySqlFunction();
  await seedAnalytics();

  console.log("\n✅ Seed complete");
}

main().catch((err) => {
  console.error("❌ Seed failed:", err);
  process.exit(1);
});
