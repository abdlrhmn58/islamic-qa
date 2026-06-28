/**
 * ingest-tafseer.ts
 * Uploads new-sources-embedded.jsonl to Qdrant (incremental — skips existing points)
 *
 * Run: npm run ingest:tafseer
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createHash } from "crypto";

const __dirname    = path.dirname(fileURLToPath(import.meta.url));
const EMBEDDED_FILE = path.join(__dirname, "../data/processed/chunks/new-sources-embedded.jsonl");

const QDRANT_URL        = process.env.QDRANT_URL        ?? "http://localhost:6333";
const QDRANT_COLLECTION = process.env.QDRANT_COLLECTION_NAME ?? "islamic_qa";
const BATCH_SIZE        = 500;

function toUuid(id: string): string {
  const hash = createHash("sha1").update(id).digest("hex");
  return [
    hash.slice(0, 8),
    hash.slice(8, 12),
    "5" + hash.slice(13, 16),
    ((parseInt(hash.slice(16, 18), 16) & 0x3f) | 0x80).toString(16) + hash.slice(18, 20),
    hash.slice(20, 32),
  ].join("-");
}

interface EmbeddedChunk {
  id: string;
  source: string;
  category: string;
  text: string;
  embedding: number[];
  metadata: Record<string, unknown>;
}

async function upsertBatch(points: unknown[]) {
  const res = await fetch(`${QDRANT_URL}/collections/${QDRANT_COLLECTION}/points?wait=true`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ points }),
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) throw new Error(`Qdrant upsert failed: HTTP ${res.status} — ${await res.text()}`);
}

async function main() {
  const lines = fs.readFileSync(EMBEDDED_FILE, "utf8").trim().split("\n").filter(Boolean);
  const chunks: EmbeddedChunk[] = lines.map((l) => JSON.parse(l) as EmbeddedChunk);

  console.log("=".repeat(60));
  console.log(`📤 Ingesting المصادر الجديدة إلى Qdrant`);
  console.log(`   المقاطع: ${chunks.length.toLocaleString()}`);
  console.log(`   Batch size: ${BATCH_SIZE}`);
  console.log("=".repeat(60));

  let uploaded = 0;

  for (let i = 0; i < chunks.length; i += BATCH_SIZE) {
    const batch = chunks.slice(i, i + BATCH_SIZE);

    const points = batch.map((c) => ({
      id: toUuid(c.id),
      vector: c.embedding,
      payload: {
        chunkId:  c.id,
        source:   c.source,
        category: c.category,
        madhab:   "general",
        text:     c.text,
        metadata: c.metadata,
      },
    }));

    await upsertBatch(points);
    uploaded += batch.length;

    process.stdout.write(
      `\r  ✅ ${uploaded.toLocaleString()}/${chunks.length.toLocaleString()} ` +
      `(${((uploaded / chunks.length) * 100).toFixed(1)}%)   `
    );
  }

  console.log("\n");
  console.log("=".repeat(60));
  console.log("✅ اكتمل الـ Ingestion!");

  // Verify count in Qdrant
  const res = await fetch(`${QDRANT_URL}/collections/${QDRANT_COLLECTION}`);
  const data = await res.json() as { result: { points_count: number } };
  console.log(`   📊 إجمالي النقاط في Qdrant: ${data.result.points_count.toLocaleString()}`);
  console.log("=".repeat(60));
}

main().catch((err) => {
  console.error("\n❌ خطأ:", err);
  process.exit(1);
});
