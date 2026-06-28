/**
 * embed-tafseer.ts
 * Embeds new-sources-chunks.json using Jina AI (free tier)
 * Resume-safe: skips already-embedded chunks via .new-sources-embedded-ids.json
 *
 * Run: npm run embed:tafseer
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname  = path.dirname(fileURLToPath(import.meta.url));
const CHUNKS_FILE   = path.join(__dirname, "../data/processed/chunks/new-sources-chunks.json");
const EMBEDDED_FILE = path.join(__dirname, "../data/processed/chunks/new-sources-embedded.jsonl");
const PROGRESS_FILE = path.join(__dirname, "../data/processed/chunks/.new-sources-embedded-ids.json");

const OPENAI_API_KEY = process.env.OPENAI_API_KEY ?? "";
const BATCH_SIZE   = 100;
const DELAY_MS     = 200;
const MAX_RETRIES  = 3;

interface Chunk {
  id: string;
  source: string;
  category: string;
  text: string;
  chunkIndex: number;
  totalChunks: number;
  metadata: Record<string, unknown>;
}

interface EmbeddedChunk extends Chunk {
  embedding: number[];
}

async function embedBatch(texts: string[]): Promise<number[][]> {
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const res = await fetch("https://api.openai.com/v1/embeddings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: "text-embedding-3-small",
          input: texts,
          dimensions: 1024,
        }),
        signal: AbortSignal.timeout(60_000),
      });

      if (res.status === 429) {
        const wait = 10_000 * attempt;
        console.warn(`  ⏳ Rate limit — waiting ${wait / 1000}s...`);
        await sleep(wait);
        continue;
      }

      if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);

      const data = await res.json() as { data: Array<{ embedding: number[] }> };
      return data.data.map((d) => d.embedding);
    } catch (err) {
      if (attempt === MAX_RETRIES) throw err;
      console.warn(`  ⚠️  Attempt ${attempt}/${MAX_RETRIES} failed: ${String(err)}`);
      await sleep(5_000 * attempt);
    }
  }
  throw new Error("Max retries exceeded");
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function main() {
  if (!OPENAI_API_KEY) { console.error("❌ OPENAI_API_KEY مش موجود"); process.exit(1); }

  const chunks: Chunk[] = JSON.parse(fs.readFileSync(CHUNKS_FILE, "utf8"));
  const done: Set<string> = fs.existsSync(PROGRESS_FILE)
    ? new Set(JSON.parse(fs.readFileSync(PROGRESS_FILE, "utf8")) as string[])
    : new Set();

  const pending = chunks.filter((c) => !done.has(c.id));

  console.log("=".repeat(60));
  console.log("🔢 Embedding المصادر الجديدة");
  console.log(`   الكلي:    ${chunks.length.toLocaleString()}`);
  console.log(`   مكتمل:   ${done.size.toLocaleString()}`);
  console.log(`   متبقي:   ${pending.length.toLocaleString()}`);
  const etaMins = Math.ceil((pending.length / BATCH_SIZE) * (DELAY_MS / 1000) / 60);
  console.log(`   وقت متوقع: ~${etaMins} دقيقة`);
  console.log("=".repeat(60));

  if (pending.length === 0) {
    console.log("✅ كل شيء مكتمل بالفعل!");
    return;
  }

  const outStream = fs.createWriteStream(EMBEDDED_FILE, { flags: "a" });
  let processed = 0;
  const startTime = Date.now();

  for (let i = 0; i < pending.length; i += BATCH_SIZE) {
    const batch = pending.slice(i, i + BATCH_SIZE);
    const texts  = batch.map((c) => c.text);

    const embeddings = await embedBatch(texts);

    for (let j = 0; j < batch.length; j++) {
      const embedded: EmbeddedChunk = { ...batch[j]!, embedding: embeddings[j]! };
      outStream.write(JSON.stringify(embedded) + "\n");
      done.add(batch[j]!.id);
    }

    processed += batch.length;

    // Save progress
    fs.writeFileSync(PROGRESS_FILE, JSON.stringify([...done]), "utf8");

    const elapsed   = (Date.now() - startTime) / 1000;
    const rate      = processed / elapsed;
    const remaining = pending.length - processed;
    const etaSec    = Math.round(remaining / rate);
    const etaMin    = Math.floor(etaSec / 60);
    const etaSec2   = etaSec % 60;

    process.stdout.write(
      `\r  ✅ ${processed.toLocaleString()}/${pending.length.toLocaleString()} ` +
      `(${((processed / pending.length) * 100).toFixed(1)}%) ` +
      `— ETA: ${etaMin}m ${etaSec2}s   `
    );

    if (i + BATCH_SIZE < pending.length) await sleep(DELAY_MS);
  }

  outStream.end();
  console.log("\n");
  console.log("=".repeat(60));
  console.log(`✅ اكتمل الـ Embedding!`);
  console.log(`   📁 new-sources-embedded.jsonl`);
  console.log("=".repeat(60));
}

main().catch((err) => {
  console.error("\n❌ خطأ:", err);
  process.exit(1);
});
