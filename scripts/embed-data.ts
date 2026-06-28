#!/usr/bin/env tsx
/**
 * Step 3 of ingestion pipeline: Generate embeddings for all chunks
 *
 * Reads:  data/processed/chunks/all-chunks.json
 * Writes: data/processed/embeddings/all-embedded.jsonl  (JSON Lines for memory efficiency)
 *
 * Uses OpenAI text-embedding-3-small (1536 dims, $0.02/1M tokens)
 * Processes in batches of 100 with 500ms delay between batches
 *
 * Run: npm run process:embed
 * Resume: if embeddings file exists, skips already-processed IDs
 */

import { readFileSync, writeFileSync, appendFileSync, mkdirSync, existsSync } from "fs";
import { join } from "path";
import { embedBatch } from "../packages/rag/src/embedder.js";
import type { ProcessedChunk, EmbeddedChunk } from "./types/data-schemas.js";

const CHUNKS_FILE = join(process.cwd(), "data", "processed", "chunks", "all-chunks.json");
const OUT_DIR = join(process.cwd(), "data", "processed", "embeddings");
const OUT_FILE = join(OUT_DIR, "all-embedded.jsonl");

const BATCH_SIZE = 100;  // OpenAI text-embedding-3-small: supports large batches
const DELAY_MS = 200;   // 200ms between batches

function loadAlreadyEmbedded(): Set<string> {
  if (!existsSync(OUT_FILE)) return new Set();

  const done = new Set<string>();
  const lines = readFileSync(OUT_FILE, "utf-8").split("\n").filter(Boolean);

  for (const line of lines) {
    try {
      const obj = JSON.parse(line) as { id: string };
      done.add(obj.id);
    } catch {
      // Malformed line — skip
    }
  }

  return done;
}

function estimateCost(tokenCount: number): number {
  // text-embedding-3-small: $0.02 per 1M tokens
  return (tokenCount / 1_000_000) * 0.02;
}

// Rough token estimate: ~1.3 tokens per Arabic word
function estimateTokens(texts: string[]): number {
  const totalWords = texts.reduce((sum, t) => sum + t.split(/\s+/).length, 0);
  return Math.ceil(totalWords * 1.3);
}

async function main() {
  console.log("🔢 Step 3: Generating embeddings...\n");

  if (!existsSync(CHUNKS_FILE)) {
    console.error("❌ No chunks file found. Run npm run process:chunk first.");
    process.exit(1);
  }

  mkdirSync(OUT_DIR, { recursive: true });

  const allChunks = JSON.parse(readFileSync(CHUNKS_FILE, "utf-8")) as ProcessedChunk[];
  const alreadyDone = loadAlreadyEmbedded();

  const pending = allChunks.filter((c) => !alreadyDone.has(c.id));

  if (pending.length === 0) {
    console.log("✅ All chunks already embedded — nothing to do.");
    return;
  }

  const estimatedTokens = estimateTokens(pending.map((c) => c.text));
  const estimatedCost = estimateCost(estimatedTokens);

  console.log(`  Total chunks: ${allChunks.length}`);
  console.log(`  Already done: ${alreadyDone.size}`);
  console.log(`  To embed:     ${pending.length}`);
  console.log(`  Est. tokens:  ${estimatedTokens.toLocaleString()}`);
  console.log(`  Est. cost:    $${estimatedCost.toFixed(4)}`);
  console.log(`  Batches:      ${Math.ceil(pending.length / BATCH_SIZE)} × ${BATCH_SIZE}\n`);

  let processed = 0;
  let totalCost = 0;

  for (let i = 0; i < pending.length; i += BATCH_SIZE) {
    const batch = pending.slice(i, i + BATCH_SIZE);
    const texts = batch.map((c) => c.text);

    process.stdout.write(
      `  Batch ${Math.floor(i / BATCH_SIZE) + 1}/${Math.ceil(pending.length / BATCH_SIZE)} `
    );

    try {
      const vectors = await embedBatch(texts, BATCH_SIZE, 0); // embedBatch handles its own delay

      const embedded: EmbeddedChunk[] = batch.map((chunk, idx) => ({
        ...chunk,
        vector: vectors[idx] ?? [],
      }));

      // Append to JSONL file (one JSON object per line)
      const lines = embedded.map((e) => JSON.stringify(e)).join("\n") + "\n";
      appendFileSync(OUT_FILE, lines);

      processed += batch.length;
      const batchTokens = estimateTokens(texts);
      totalCost += estimateCost(batchTokens);

      console.log(`✓ (${processed}/${pending.length}) $${totalCost.toFixed(4)} total`);
    } catch (err) {
      console.error(`\n  ❌ Batch failed at index ${i}:`, err);
      console.log(`  Progress saved — re-run to continue from chunk ${processed}`);
      process.exit(1);
    }

    // Delay between batches to stay within rate limits
    if (i + BATCH_SIZE < pending.length) {
      await new Promise((r) => setTimeout(r, DELAY_MS));
    }
  }

  console.log(`\n✅ Embedding complete:`);
  console.log(`   ${processed} new chunks embedded`);
  console.log(`   Total cost: $${totalCost.toFixed(4)}`);
  console.log(`   Output: data/processed/embeddings/all-embedded.jsonl`);
}

main().catch((err) => {
  console.error("❌ Embed failed:", err);
  process.exit(1);
});
