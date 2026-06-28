/**
 * ingest-tafseer.ts
 * Uploads tafseer-embedded.jsonl to Qdrant using streaming (file too large for readFileSync)
 *
 * Run: npm run ingest:tafseer
 */

import fs from "fs";
import readline from "readline";
import path from "path";
import { fileURLToPath } from "url";
import { createHash } from "crypto";

const __dirname     = path.dirname(fileURLToPath(import.meta.url));
const EMBEDDED_FILE = path.join(__dirname, "../data/processed/chunks/tafseer-embedded.jsonl");

const QDRANT_URL        = process.env.QDRANT_URL             ?? "http://localhost:6333";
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

async function countLines(filePath: string): Promise<number> {
  return new Promise((resolve) => {
    let count = 0;
    const rl = readline.createInterface({ input: fs.createReadStream(filePath), crlfDelay: Infinity });
    rl.on("line", (line) => { if (line.trim()) count++; });
    rl.on("close", () => resolve(count));
  });
}

async function main() {
  console.log("=".repeat(60));
  console.log(`📤 Ingesting التفاسير إلى Qdrant`);
  console.log(`   Batch size: ${BATCH_SIZE}`);
  console.log("=".repeat(60));

  // Count total lines first
  process.stdout.write("  حساب عدد المقاطع...");
  const total = await countLines(EMBEDDED_FILE);
  console.log(` ${total.toLocaleString()}`);

  let uploaded = 0;
  let batch: unknown[] = [];

  const rl = readline.createInterface({
    input: fs.createReadStream(EMBEDDED_FILE),
    crlfDelay: Infinity,
  });

  for await (const line of rl) {
    if (!line.trim()) continue;

    const c = JSON.parse(line) as EmbeddedChunk;
    batch.push({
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
    });

    if (batch.length >= BATCH_SIZE) {
      await upsertBatch(batch);
      uploaded += batch.length;
      batch = [];
      process.stdout.write(
        `\r  ✅ ${uploaded.toLocaleString()}/${total.toLocaleString()} ` +
        `(${((uploaded / total) * 100).toFixed(1)}%)   `
      );
    }
  }

  // Flush remaining
  if (batch.length > 0) {
    await upsertBatch(batch);
    uploaded += batch.length;
  }

  console.log(`\r  ✅ ${uploaded.toLocaleString()}/${total.toLocaleString()} (100.0%)   `);
  console.log("\n");
  console.log("=".repeat(60));
  console.log("✅ اكتمل الـ Ingestion!");

  const res = await fetch(`${QDRANT_URL}/collections/${QDRANT_COLLECTION}`);
  const data = await res.json() as { result: { points_count: number } };
  console.log(`   📊 إجمالي النقاط في Qdrant: ${data.result.points_count.toLocaleString()}`);
  console.log("=".repeat(60));
}

main().catch((err) => {
  console.error("\n❌ خطأ:", err);
  process.exit(1);
});
