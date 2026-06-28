#!/usr/bin/env tsx
/**
 * Step 2 of ingestion pipeline: Split cleaned data into retrieval-sized chunks
 *
 * Reads:  data/processed/cleaned/*.json
 * Writes: data/processed/chunks/all-chunks.json
 *
 * Strategy:
 *   - Fatwas  → keep Q+A together if ≤800 words, else split long answers
 *   - Hadiths → one hadith = one chunk (with commentary)
 *   - Books   → sentence-aware chunking with 100-word overlap
 *
 * Run: npm run process:chunk
 */

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "fs";
import { join } from "path";
import { chunkText, chunkBySentence, chunkFatwa } from "../packages/rag/src/chunker.js";
import type { ProcessedChunk } from "./types/data-schemas.js";

const CLEANED_DIR = join(process.cwd(), "data", "processed", "cleaned");
const OUT_DIR = join(process.cwd(), "data", "processed", "chunks");
const OUT_FILE = join(OUT_DIR, "all-chunks.json");

// Max words per chunk — hadiths can be longer since they're atomic
const MAX_WORDS_FATWA = 700;
const MAX_WORDS_BOOK = 600;

interface ChunkedItem extends ProcessedChunk {
  chunkIndex: number;
  totalChunks: number;
}

function chunkFatwaItem(item: ProcessedChunk): ChunkedItem[] {
  // Separate question from answer (our clean step formats as "السؤال: ...\n\nالجواب: ...")
  const parts = item.text.split("\n\nالجواب: ");
  const question = (parts[0] ?? "").replace("السؤال: ", "");
  const answer = parts[1] ?? item.text;

  const chunks = chunkFatwa(question, answer);

  return chunks.map((c) => ({
    ...item,
    id: chunks.length === 1 ? item.id : `${item.id}_${c.index}`,
    text: c.text,
    chunkIndex: c.index,
    totalChunks: c.totalChunks,
  }));
}

function chunkHadithItem(item: ProcessedChunk): ChunkedItem[] {
  // Hadiths are atomic — keep as one chunk unless unusually long
  const wordCount = item.text.split(/\s+/).length;
  if (wordCount <= 1000) {
    return [{ ...item, chunkIndex: 0, totalChunks: 1 }];
  }

  // Very long hadith with commentary — split commentary separately
  const parts = item.text.split("\n\nالشرح: ");
  const hadithText = parts[0] ?? item.text;
  const commentary = parts[1];

  const result: ChunkedItem[] = [
    { ...item, id: `${item.id}_main`, text: hadithText, chunkIndex: 0, totalChunks: commentary ? 2 : 1 },
  ];

  if (commentary) {
    const commentaryChunks = chunkBySentence(commentary, MAX_WORDS_BOOK);
    commentaryChunks.forEach((c, i) => {
      result.push({
        ...item,
        id: `${item.id}_commentary_${i}`,
        text: `(شرح) ${c.text}`,
        chunkIndex: i + 1,
        totalChunks: commentaryChunks.length + 1,
      });
    });
  }

  return result;
}

function chunkBookItem(item: ProcessedChunk): ChunkedItem[] {
  const wordCount = item.text.split(/\s+/).length;

  if (wordCount <= MAX_WORDS_BOOK) {
    return [{ ...item, chunkIndex: 0, totalChunks: 1 }];
  }

  const chunks = chunkBySentence(item.text, MAX_WORDS_BOOK);

  return chunks.map((c) => ({
    ...item,
    id: chunks.length === 1 ? item.id : `${item.id}_${c.index}`,
    text: c.text,
    chunkIndex: c.index,
    totalChunks: c.totalChunks,
  }));
}

function loadFile(filename: string): ProcessedChunk[] {
  const path = join(CLEANED_DIR, filename);
  if (!existsSync(path)) return [];
  return JSON.parse(readFileSync(path, "utf-8")) as ProcessedChunk[];
}

async function main() {
  console.log("✂️  Step 2: Chunking cleaned data...\n");

  mkdirSync(OUT_DIR, { recursive: true });

  const fatwas = loadFile("fatwas.json");
  const hadiths = loadFile("hadith.json");
  const books = loadFile("books.json");
  const quran = loadFile("quran.json");

  console.log(`  Input: ${quran.length} quran, ${fatwas.length} fatwas, ${hadiths.length} hadiths, ${books.length} book sections`);

  // Quran verses — keep atomic (one aya = one chunk)
  const chunkedQuran = quran.map((item) => ({ ...item, chunkIndex: 0, totalChunks: 1 }));
  const chunkedFatwas = fatwas.flatMap(chunkFatwaItem);
  const chunkedHadiths = hadiths.flatMap(chunkHadithItem);
  const chunkedBooks = books.flatMap(chunkBookItem);

  console.log(`  Output: ${chunkedQuran.length} quran chunks`);
  console.log(`  Output: ${chunkedFatwas.length} fatwa chunks`);
  console.log(`  Output: ${chunkedHadiths.length} hadith chunks`);
  console.log(`  Output: ${chunkedBooks.length} book chunks`);

  const allChunks = [...chunkedQuran, ...chunkedFatwas, ...chunkedHadiths, ...chunkedBooks];

  // Sanity check — no duplicate IDs
  const ids = allChunks.map((c) => c.id);
  const uniqueIds = new Set(ids);
  if (ids.length !== uniqueIds.size) {
    const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
    console.warn(`  ⚠️  ${dupes.length} duplicate IDs found — fixing...`);
    allChunks.forEach((chunk, i) => {
      if (ids.filter((id) => id === chunk.id).length > 1) {
        chunk.id = `${chunk.id}_${i}`;
      }
    });
  }

  writeFileSync(OUT_FILE, JSON.stringify(allChunks, null, 2));

  console.log(`\n✅ Chunking complete: ${allChunks.length} total chunks → data/processed/chunks/`);
}

main().catch((err) => {
  console.error("❌ Chunk failed:", err);
  process.exit(1);
});
