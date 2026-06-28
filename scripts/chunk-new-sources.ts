/**
 * chunk-new-sources.ts
 * Chunks seerah + fatwas into retrieval-sized pieces.
 *
 * Reads:  data/processed/seerah.json
 *         data/processed/fatwas_binbaz.json
 *         data/processed/fatwas_uthaymin.json
 * Writes: data/processed/chunks/new-sources-chunks.json
 *
 * Run: npm run chunk:new-sources
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname     = path.dirname(fileURLToPath(import.meta.url));
const PROCESSED_DIR = path.join(__dirname, "../data/processed");
const OUT_DIR       = path.join(__dirname, "../data/processed/chunks");
const OUT_FILE      = path.join(OUT_DIR, "new-sources-chunks.json");

const MAX_WORDS = 600;

interface SourceItem {
  id: string;
  source: string;
  category: string;
  title?: string;
  text: string;
  metadata: Record<string, unknown>;
}

interface Chunk {
  id: string;
  source: string;
  category: string;
  text: string;
  chunkIndex: number;
  totalChunks: number;
  metadata: Record<string, unknown>;
}

function wordCount(text: string) {
  return text.trim().split(/\s+/).length;
}

function splitLongText(text: string, maxWords: number): string[] {
  const words = text.split(/\s+/);
  if (words.length <= maxWords) return [text];

  const parts: string[] = [];
  for (let i = 0; i < words.length; i += maxWords) {
    parts.push(words.slice(i, i + maxWords).join(" "));
  }
  return parts;
}

function chunkItem(item: SourceItem): Chunk[] {
  const wc = wordCount(item.text);

  if (wc <= MAX_WORDS) {
    return [{
      id: item.id,
      source: item.source,
      category: item.category,
      text: item.text,
      chunkIndex: 0,
      totalChunks: 1,
      metadata: item.metadata,
    }];
  }

  const parts = splitLongText(item.text, MAX_WORDS);
  return parts.map((part, i) => ({
    id: `${item.id}_${i}`,
    source: item.source,
    category: item.category,
    text: part,
    chunkIndex: i,
    totalChunks: parts.length,
    metadata: item.metadata,
  }));
}

function loadFile(filename: string): SourceItem[] {
  const filePath = path.join(PROCESSED_DIR, filename);
  if (!fs.existsSync(filePath)) {
    console.log(`  ⚠️  ${filename} غير موجود — تخطي`);
    return [];
  }
  return JSON.parse(fs.readFileSync(filePath, "utf8")) as SourceItem[];
}

async function main() {
  console.log("✂️  Chunking المصادر الجديدة...\n");
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const sources = [
    { file: "seerah.json",         label: "السيرة النبوية"    },
    { file: "fatwas_binbaz.json",  label: "فتاوى ابن باز"    },
    { file: "fatwas_uthaymin.json",label: "فتاوى ابن عثيمين" },
  ];

  const allChunks: Chunk[] = [];

  for (const src of sources) {
    const items = loadFile(src.file);
    // Filter out items with very short or empty text
    const valid = items.filter((i) => i.text && wordCount(i.text) >= 10);
    const chunks = valid.flatMap(chunkItem);
    console.log(`  📄 ${src.label}: ${valid.length} مدخل → ${chunks.length} مقطع`);
    allChunks.push(...chunks);
  }

  // Fix duplicate IDs
  const idCount = new Map<string, number>();
  for (const c of allChunks) {
    idCount.set(c.id, (idCount.get(c.id) ?? 0) + 1);
  }
  let dupIdx = 0;
  for (const c of allChunks) {
    if ((idCount.get(c.id) ?? 0) > 1) {
      c.id = `${c.id}_u${dupIdx++}`;
    }
  }

  fs.writeFileSync(OUT_FILE, JSON.stringify(allChunks, null, 2), "utf8");

  console.log(`\n✅ اكتمل التقطيع:`);
  console.log(`   📦 ${allChunks.length.toLocaleString()} مقطع → new-sources-chunks.json`);
}

main().catch((err) => {
  console.error("❌ خطأ:", err);
  process.exit(1);
});
