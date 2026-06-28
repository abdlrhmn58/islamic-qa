#!/usr/bin/env tsx
/**
 * Step 1 of ingestion pipeline: Clean & normalize raw data
 *
 * Reads:  data/raw/fatwas/*.json, data/raw/hadith/*.json, data/raw/books/*.json
 * Writes: data/processed/cleaned/{fatwas,hadith,books}.json
 *
 * Run: npm run process:clean
 */

import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from "fs";
import { join, extname } from "path";
import type { RawFatwa, RawHadith, RawBookChunk, ProcessedChunk } from "./types/data-schemas.js";

const RAW_DIR = join(process.cwd(), "data", "raw");
const OUT_DIR = join(process.cwd(), "data", "processed", "cleaned");

// ── Arabic normalization ───────────────────────────────────────────────────

function normalizeArabic(text: string): string {
  return text
    // Remove diacritics (تشكيل)
    .replace(/[ً-ٰٟ]/g, "")
    // Normalize alef variants → ا
    .replace(/[أإآ]/g, "ا")
    // Normalize waw variants
    .replace(/ؤ/g, "و")
    // Normalize ya variants
    .replace(/ئ/g, "ي")
    // Normalize ta marbuta → ha
    .replace(/ة/g, "ه")
    // Remove tatweel (elongation character)
    .replace(/ـ/g, "")
    // Collapse multiple spaces
    .replace(/\s{2,}/g, " ")
    .trim();
}

function stripHtml(text: string): string {
  return text
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/\s{2,}/g, " ")
    .trim();
}

function cleanText(text: string): string {
  return normalizeArabic(stripHtml(text));
}

function isValidText(text: string): boolean {
  // Must have at least 20 Arabic characters
  const arabicChars = (text.match(/[؀-ۿ]/g) ?? []).length;
  return arabicChars >= 20;
}

// ── Quran XML cleaner ─────────────────────────────────────────────────────

function cleanQuranXML(inputPath: string): ProcessedChunk[] {
  const xml = readFileSync(inputPath, "utf-8");
  const chunks: ProcessedChunk[] = [];

  // Simple XML parsing for Tanzil format
  // Pattern: <sura index="N" name="سورة..."> ... <aya index="M" text="آية..." /> ... </sura>
  const suraPattern = /<sura\s+index="(\d+)"\s+name="([^"]+)">(.+?)<\/sura>/gs;
  const ayaPattern = /<aya\s+index="(\d+)"\s+text="([^"]+)"/g;

  let suraMatch;
  while ((suraMatch = suraPattern.exec(xml))) {
    const suraIndex = suraMatch[1];
    const suraName = suraMatch[2];
    const suraContent = suraMatch[3];

    let ayaMatch;
    while ((ayaMatch = ayaPattern.exec(suraContent))) {
      const ayaIndex = ayaMatch[1];
      const ayaText = cleanText(ayaMatch[2]);

      if (!isValidText(ayaText)) continue;

      chunks.push({
        id: `quran_${suraIndex}_${ayaIndex}`,
        text: ayaText,
        source: "Tanzil",
        category: "quran",
        madhab: "general",
        dataType: "quran",
        metadata: {
          sura: parseInt(suraIndex),
          suraName,
          aya: parseInt(ayaIndex),
          source: "Tanzil Project",
        },
      });
    }
  }

  console.log(`  Quran: ${chunks.length} verses cleaned`);
  return chunks;
}

// ── Fatwa cleaner ──────────────────────────────────────────────────────────

function cleanFatwas(inputPath: string): ProcessedChunk[] {
  const raw = JSON.parse(readFileSync(inputPath, "utf-8")) as RawFatwa[];
  const chunks: ProcessedChunk[] = [];
  let skipped = 0;

  for (const fatwa of raw) {
    const question = cleanText(fatwa.question);
    const answer = cleanText(fatwa.answer);

    if (!isValidText(question) || !isValidText(answer)) {
      skipped++;
      continue;
    }

    chunks.push({
      id: `fatwa_${fatwa.id}`,
      text: `السؤال: ${question}\n\nالجواب: ${answer}`,
      source: fatwa.source,
      sourceUrl: fatwa.sourceUrl,
      category: fatwa.category,
      madhab: fatwa.madhab,
      dataType: "fatwa",
      metadata: {
        scholar: fatwa.scholar,
        subcategory: fatwa.subcategory,
        date: fatwa.date,
      },
    });
  }

  console.log(`  Fatwas: ${chunks.length} cleaned, ${skipped} skipped`);
  return chunks;
}

// ── Hadith cleaner — hadith-json format ───────────────────────────────────
// Handles: { metadata, chapters, hadiths: [{ id, idInBook, chapterId, bookId, arabic, english }] }

interface HadithJsonBook {
  id: number;
  metadata: {
    length: number;
    arabic: { title: string; author: string };
    english: { title: string; author: string };
  };
  chapters: Array<{ id: number; bookId: number; arabic: string; english: string }>;
  hadiths: Array<{
    id: number;
    idInBook: number;
    chapterId: number;
    bookId: number;
    arabic: string;
    english: string;
  }>;
}

function cleanHadithJsonBook(inputPath: string): ProcessedChunk[] {
  const raw = JSON.parse(readFileSync(inputPath, "utf-8")) as HadithJsonBook;
  const chunks: ProcessedChunk[] = [];
  let skipped = 0;

  const bookTitleAr = raw.metadata?.arabic?.title ?? "حديث";
  const chapterMap = new Map(raw.chapters?.map((c) => [c.id, c.arabic]) ?? []);

  for (const hadith of raw.hadiths ?? []) {
    const arabicText = cleanText(hadith.arabic ?? "");
    if (!isValidText(arabicText)) { skipped++; continue; }

    const chapterName = chapterMap.get(hadith.chapterId) ?? "";

    chunks.push({
      id: `hadith_${raw.id}_${hadith.id}`,
      text: arabicText,
      source: bookTitleAr,
      category: "hadith",
      madhab: "general",
      dataType: "hadith",
      metadata: {
        book: bookTitleAr,
        chapter: chapterName,
        number: hadith.idInBook,
        hadithId: hadith.id,
      },
    });
  }

  console.log(`    ${bookTitleAr}: ${chunks.length} hadiths, ${skipped} skipped`);
  return chunks;
}

// ── Book cleaner ───────────────────────────────────────────────────────────

function cleanBooks(inputPath: string): ProcessedChunk[] {
  const raw = JSON.parse(readFileSync(inputPath, "utf-8")) as RawBookChunk[];
  const chunks: ProcessedChunk[] = [];
  let skipped = 0;

  for (const chunk of raw) {
    const text = cleanText(chunk.text);

    if (!isValidText(text)) {
      skipped++;
      continue;
    }

    chunks.push({
      id: `book_${chunk.chunkId}`,
      text,
      source: `${chunk.bookTitle} — ${chunk.author}`,
      category: "tafsir",
      madhab: chunk.madhab ?? "general",
      dataType: "book",
      metadata: {
        bookTitle: chunk.bookTitle,
        author: chunk.author,
        chapter: chunk.chapter,
        page: chunk.page,
      },
    });
  }

  console.log(`  Books: ${chunks.length} cleaned, ${skipped} skipped`);
  return chunks;
}

// ── Main ───────────────────────────────────────────────────────────────────

function processDirectory(subDir: string, cleanFn: (path: string) => ProcessedChunk[]): ProcessedChunk[] {
  const dir = join(RAW_DIR, subDir);
  if (!existsSync(dir)) {
    console.log(`  Skipping ${subDir}/ — directory not found`);
    return [];
  }

  const files = readdirSync(dir).filter((f) => extname(f) === ".json");
  if (files.length === 0) {
    console.log(`  Skipping ${subDir}/ — no JSON files found`);
    return [];
  }

  return files.flatMap((file) => cleanFn(join(dir, file)));
}

async function main() {
  console.log("🧹 Step 1: Cleaning raw data...\n");

  mkdirSync(OUT_DIR, { recursive: true });

  const chunks: ProcessedChunk[] = [];

  // 1. Process Quran XML if exists
  const quranFile = join(RAW_DIR, "quran", "tanzil-quran.xml");
  if (existsSync(quranFile)) {
    console.log("  Processing Quran (Tanzil XML)...");
    chunks.push(...cleanQuranXML(quranFile));
  } else {
    console.log("  Skipping quran/ — no Tanzil XML found");
  }

  // 2. Process Fatwas
  const fatwas = processDirectory("fatwas", cleanFatwas);
  chunks.push(...fatwas);

  // 3. Hadiths — hadith-json format (9 canonical books)
  const hadithDir = join(RAW_DIR, "hadith");
  if (existsSync(hadithDir)) {
    const hadithFiles = readdirSync(hadithDir).filter((f) => extname(f) === ".json");
    if (hadithFiles.length > 0) {
      console.log(`  Processing ${hadithFiles.length} hadith books...`);
      for (const file of hadithFiles) {
        chunks.push(...cleanHadithJsonBook(join(hadithDir, file)));
      }
    } else {
      console.log("  Skipping hadith/ — no JSON files found");
    }
  }

  // 4. Process Books
  const books = processDirectory("books", cleanBooks);
  chunks.push(...books);

  // Write separate files per type (required by chunk-data.ts)
  const quranChunks  = chunks.filter((c) => c.dataType === "quran");
  const hadithChunks = chunks.filter((c) => c.dataType === "hadith");
  const fatwaChunks  = chunks.filter((c) => c.dataType === "fatwa");
  const bookChunks   = chunks.filter((c) => c.dataType === "book");

  writeFileSync(join(OUT_DIR, "quran.json"),  JSON.stringify(quranChunks,  null, 2));
  writeFileSync(join(OUT_DIR, "hadith.json"), JSON.stringify(hadithChunks, null, 2));
  writeFileSync(join(OUT_DIR, "fatwas.json"), JSON.stringify(fatwaChunks,  null, 2));
  writeFileSync(join(OUT_DIR, "books.json"),  JSON.stringify(bookChunks,   null, 2));
  // Also write combined for reference
  writeFileSync(join(OUT_DIR, "all-chunks.json"), JSON.stringify(chunks, null, 2));

  console.log(`\n✅ Cleaning complete: ${chunks.length} total chunks → data/processed/cleaned/`);
  console.log(`   quran=${quranChunks.length}  hadith=${hadithChunks.length}  fatwas=${fatwaChunks.length}  books=${bookChunks.length}`);
}

main().catch((err) => {
  console.error("❌ Clean failed:", err);
  process.exit(1);
});
