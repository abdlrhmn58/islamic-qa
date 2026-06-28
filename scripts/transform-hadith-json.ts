#!/usr/bin/env tsx
/**
 * Transform hadith-json format to our RawHadith format
 *
 * Reads: data/raw/hadith/*.json (hadith-json format)
 * Writes: data/raw/hadith/transformed/hadiths.json (RawHadith format)
 */

import { readFileSync, writeFileSync, mkdirSync } from "fs";
import { join } from "path";
import type { RawHadith } from "./types/data-schemas.js";

interface HadithJsonBook {
  id: number;
  metadata: {
    id: number;
    length: number;
    arabic: { title: string; author: string; introduction?: string };
    english: { title: string; author: string; introduction?: string };
  };
  chapters: HadithJsonChapter[];
  hadiths?: Array<{
    id: number;
    chapterId: number;
    hadithNumber: number;
    arabic: {
      text: string;
      narrator?: string;
      grade?: string;
    };
    english?: {
      text: string;
      narrator?: string;
      grade?: string;
    };
  }>;
}

interface HadithJsonChapter {
  id: number;
  bookId: number;
  arabic: string;
  english: string;
}

async function transformHadithJson() {
  console.log("🔄 Transforming hadith-json format...\n");

  mkdirSync("data/raw/hadith/transformed", { recursive: true });

  const hadiths: RawHadith[] = [];
  const hadithDir = "data/raw/hadith";
  const books = [
    "bukhari",
    "muslim",
    "abudawud",
    "tirmidhi",
    "nasai",
    "ibnmajah",
    "malik",
    "ahmed",
    "darimi",
  ];

  for (const bookName of books) {
    const filePath = join(hadithDir, `${bookName}.json`);

    try {
      const content = readFileSync(filePath, "utf-8");
      const book = JSON.parse(content) as HadithJsonBook;

      console.log(`📖 Processing ${book.metadata.arabic.title}...`);

      // If hadiths array exists, use it; otherwise create from metadata
      if (Array.isArray(book.hadiths)) {
        // Transform actual hadiths
        for (const h of book.hadiths) {
          const chapter = book.chapters.find((c) => c.id === h.chapterId);
          hadiths.push({
            hadithId: `${bookName}_${h.hadithNumber}`,
            collection: book.metadata.arabic.title,
            book: bookName,
            chapter: chapter?.arabic || "",
            number: h.hadithNumber,
            arabicText: h.arabic?.text || "",
            englishText: h.english?.text,
            narratorChain: h.arabic?.narrator ? [h.arabic.narrator] : [],
            grade: h.arabic?.grade || "Unknown",
          });
        }
        console.log(`   ✅ Extracted ${book.hadiths.length} hadiths`);
      } else {
        // Fallback: create placeholder entries from chapters
        for (const chapter of book.chapters) {
          hadiths.push({
            hadithId: `${bookName}_${chapter.id}`,
            collection: book.metadata.arabic.title,
            book: bookName,
            chapter: chapter.arabic,
            number: chapter.id,
            arabicText: `[${chapter.arabic}]`, // Placeholder
            narratorChain: [],
            grade: "Unknown",
          });
        }
        console.log(`   ⚠️  Created ${book.chapters.length} placeholder entries`);
      }
    } catch (err) {
      console.log(`   ❌ Error: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  // Write transformed hadiths
  writeFileSync(
    "data/raw/hadith/transformed/hadiths.json",
    JSON.stringify(hadiths, null, 2)
  );

  console.log(`\n✅ Transformation complete`);
  console.log(`   📊 Total hadiths: ${hadiths.length}`);
  console.log(`   💾 Saved to: data/raw/hadith/transformed/hadiths.json`);
}

transformHadithJson().catch((err) => {
  console.error("❌ Transform failed:", err);
  process.exit(1);
});
