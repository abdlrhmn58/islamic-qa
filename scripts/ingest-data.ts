#!/usr/bin/env tsx
/**
 * Step 4 of ingestion pipeline: Upload embedded chunks to Qdrant
 *
 * Reads:  data/processed/embeddings/all-embedded.jsonl
 * Writes: Qdrant collection (QDRANT_COLLECTION_NAME env var)
 *
 * Features:
 *   - Batch upsert (500 points per request)
 *   - Resume support (checks existing IDs in Qdrant before uploading)
 *   - Progress reporting
 *
 * Run: npm run ingest:qdrant
 */

import { createReadStream } from "fs";
import { createInterface } from "readline";
import { join } from "path";
import { existsSync } from "fs";
import { createHash } from "crypto";
import { ensureCollection, upsertPoints, getCollectionInfo, getQdrantClient } from "../packages/rag/src/index.js";
import { env } from "../packages/config/src/index.js";
import type { EmbeddedChunk } from "./types/data-schemas.js";

/** Convert any string ID → deterministic UUID v5-style (Qdrant requires UUID or uint64) */
function toUuid(id: string): string {
  const h = createHash("sha1").update(id).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
}

const EMBEDDED_FILE = join(process.cwd(), "data", "processed", "embeddings", "all-embedded.jsonl");
const UPSERT_BATCH_SIZE = 500;

async function loadExistingIds(): Promise<Set<string>> {
  // Qdrant doesn't have a "list all IDs" endpoint efficiently,
  // so we track via a local checkpoint file
  const checkpointFile = join(process.cwd(), "data", "processed", "embeddings", ".ingested-ids.json");
  if (!existsSync(checkpointFile)) return new Set();

  const { readFileSync } = await import("fs");
  const ids = JSON.parse(readFileSync(checkpointFile, "utf-8")) as string[];
  return new Set(ids);
}

async function saveCheckpoint(ids: string[]): Promise<void> {
  const { writeFileSync } = await import("fs");
  const checkpointFile = join(process.cwd(), "data", "processed", "embeddings", ".ingested-ids.json");
  writeFileSync(checkpointFile, JSON.stringify(ids));
}

async function readJsonlFile(filePath: string): Promise<EmbeddedChunk[]> {
  const chunks: EmbeddedChunk[] = [];

  const rl = createInterface({
    input: createReadStream(filePath, "utf-8"),
    crlfDelay: Infinity,
  });

  for await (const line of rl) {
    if (!line.trim()) continue;
    try {
      chunks.push(JSON.parse(line) as EmbeddedChunk);
    } catch {
      console.warn("  ⚠️  Skipping malformed line");
    }
  }

  return chunks;
}

async function main() {
  console.log("📤 Step 4: Ingesting embeddings into Qdrant...\n");

  if (!existsSync(EMBEDDED_FILE)) {
    console.error("❌ No embeddings file found. Run npm run process:embed first.");
    process.exit(1);
  }

  // Ensure collection exists
  await ensureCollection();

  const collectionInfo = await getCollectionInfo();
  console.log(`  Collection: ${env.QDRANT_COLLECTION_NAME}`);
  console.log(`  Existing points: ${collectionInfo.points_count ?? 0}\n`);

  // Load already-ingested IDs from checkpoint
  const alreadyIngested = await loadExistingIds();
  const newIngestedIds: string[] = [];

  // Read all embedded chunks
  console.log("  Reading embeddings file...");
  const allChunks = await readJsonlFile(EMBEDDED_FILE);

  const pending = allChunks.filter((c) => !alreadyIngested.has(c.id));

  if (pending.length === 0) {
    console.log("✅ All chunks already in Qdrant — nothing to do.");
    return;
  }

  console.log(`  Total embedded: ${allChunks.length}`);
  console.log(`  Already in Qdrant: ${alreadyIngested.size}`);
  console.log(`  To ingest: ${pending.length}`);
  console.log(`  Batches: ${Math.ceil(pending.length / UPSERT_BATCH_SIZE)}\n`);

  let ingested = 0;

  for (let i = 0; i < pending.length; i += UPSERT_BATCH_SIZE) {
    const batch = pending.slice(i, i + UPSERT_BATCH_SIZE);

    process.stdout.write(
      `  Batch ${Math.floor(i / UPSERT_BATCH_SIZE) + 1}/${Math.ceil(pending.length / UPSERT_BATCH_SIZE)} `
    );

    try {
      await upsertPoints(
        batch.map((c) => ({
          id: toUuid(c.id),          // Qdrant requires UUID or uint64
          vector: c.vector,
          source: c.source,
          sourceUrl: c.sourceUrl,
          category: c.category,
          madhab: c.madhab,
          text: c.text,
          metadata: {
            chunkId: c.id,           // keep original string ID in payload
            dataType: c.dataType,
            ...c.metadata,
          },
        }))
      );

      newIngestedIds.push(...batch.map((c) => c.id));
      ingested += batch.length;

      console.log(`✓ (${ingested}/${pending.length})`);
    } catch (err) {
      console.error(`\n  ❌ Upsert failed at batch ${Math.floor(i / UPSERT_BATCH_SIZE) + 1}:`, err);

      // Save checkpoint so we can resume
      const allDone = [...alreadyIngested, ...newIngestedIds];
      await saveCheckpoint(allDone);

      console.log(`  Progress saved (${ingested} ingested) — re-run to continue.`);
      process.exit(1);
    }
  }

  // Save final checkpoint
  const allDone = [...alreadyIngested, ...newIngestedIds];
  await saveCheckpoint(allDone);

  const finalInfo = await getCollectionInfo();

  console.log(`\n✅ Ingestion complete:`);
  console.log(`   ${ingested} new chunks uploaded`);
  console.log(`   Total in Qdrant: ${finalInfo.points_count ?? "unknown"} points`);
  console.log(`   Collection: ${env.QDRANT_COLLECTION_NAME}`);
}

main().catch((err) => {
  console.error("❌ Ingest failed:", err);
  process.exit(1);
});
