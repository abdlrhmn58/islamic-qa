/**
 * chunk-tafseer.ts
 * Chunks the 4 downloaded tafseer files into retrieval-sized pieces.
 *
 * Strategy: group consecutive ayahs of the same surah into chunks of ~400 words.
 * This keeps context together (tafseer of nearby ayahs often references each other).
 *
 * Reads:  data/processed/tafseer_*.json
 * Writes: data/processed/chunks/tafseer-chunks.json
 *
 * Run: npm run chunk:tafseer
 */

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "fs";
import { join } from "path";

const PROCESSED_DIR = join(process.cwd(), "data", "processed");
const OUT_DIR       = join(process.cwd(), "data", "processed", "chunks");
const OUT_FILE      = join(OUT_DIR, "tafseer-chunks.json");

const MAX_WORDS_PER_CHUNK = 800; // max words before splitting a single ayah's tafseer

const TAFSEER_FILES = [
  { file: "tafseer_ibn_kathir.json", source: "تفسير ابن كثير"  },
  { file: "tafseer_tabari.json",     source: "تفسير الطبري"    },
  { file: "tafseer_saadi.json",      source: "تفسير السعدي"    },
  { file: "tafseer_qurtubi.json",    source: "تفسير القرطبي"   },
];

interface TafseerVerse {
  id: string;
  source: string;
  category: string;
  surahNumber: number;
  surahName: string;
  ayahNumber: number;
  text: string;
  metadata: Record<string, unknown>;
}

interface TafseerChunk {
  id: string;
  source: string;
  category: "tafseer";
  text: string;
  chunkIndex: number;
  totalChunks: number;
  metadata: {
    dataType: "tafseer";
    edition: string;
    editionName: string;
    surahNumber: number;
    surahName: string;
    ayahStart: number;
    ayahEnd: number;
  };
}

function wordCount(text: string): number {
  return text.trim().split(/\s+/).length;
}

/**
 * Each ayah = one chunk. If a single ayah's tafseer is very long (>MAX_WORDS),
 * we split it into sub-chunks but keep the ayah reference in each.
 */
function chunkTafseerSurah(
  verses: TafseerVerse[],
  edition: string,
  editionName: string,
): TafseerChunk[] {
  if (verses.length === 0) return [];

  const { surahNumber, surahName } = verses[0]!;
  const chunks: TafseerChunk[] = [];

  for (const verse of verses) {
    const text = verse.text.trim();
    const words = text.split(/\s+/);

    if (words.length <= MAX_WORDS_PER_CHUNK) {
      // Normal case: one ayah = one chunk
      chunks.push({
        id: `tafseer_${edition}_${surahNumber}_${verse.ayahNumber}`,
        source: editionName,
        category: "tafseer",
        text: `[${surahName} - آية ${verse.ayahNumber}] ${text}`,
        chunkIndex: 0,
        totalChunks: 1,
        metadata: {
          dataType: "tafseer",
          edition,
          editionName,
          surahNumber,
          surahName,
          ayahStart: verse.ayahNumber,
          ayahEnd:   verse.ayahNumber,
        },
      });
    } else {
      // Long tafseer: split into word-based sub-chunks
      let idx = 0;
      let subIdx = 0;
      const subChunks: string[] = [];

      while (idx < words.length) {
        subChunks.push(words.slice(idx, idx + MAX_WORDS_PER_CHUNK).join(" "));
        idx += MAX_WORDS_PER_CHUNK;
        subIdx++;
      }

      subChunks.forEach((sub, i) => {
        chunks.push({
          id: `tafseer_${edition}_${surahNumber}_${verse.ayahNumber}_${i}`,
          source: editionName,
          category: "tafseer",
          text: `[${surahName} - آية ${verse.ayahNumber}] ${sub}`,
          chunkIndex: i,
          totalChunks: subChunks.length,
          metadata: {
            dataType: "tafseer",
            edition,
            editionName,
            surahNumber,
            surahName,
            ayahStart: verse.ayahNumber,
            ayahEnd:   verse.ayahNumber,
          },
        });
      });
    }
  }

  return chunks;
}

function processEdition(filePath: string, edition: typeof TAFSEER_FILES[number]): TafseerChunk[] {
  if (!existsSync(filePath)) {
    console.warn(`  ⚠️  ${edition.file} غير موجود — تخطي`);
    return [];
  }

  const verses = JSON.parse(readFileSync(filePath, "utf8")) as TafseerVerse[];

  // Group by surah
  const bySurah = new Map<number, TafseerVerse[]>();
  for (const v of verses) {
    if (!bySurah.has(v.surahNumber)) bySurah.set(v.surahNumber, []);
    bySurah.get(v.surahNumber)!.push(v);
  }

  // Sort ayahs within each surah
  for (const [, arr] of bySurah) {
    arr.sort((a, b) => a.ayahNumber - b.ayahNumber);
  }

  const allChunks: TafseerChunk[] = [];
  const editionId = edition.file.replace(".json", "").replace("tafseer_", "");

  for (const [, surahVerses] of bySurah) {
    allChunks.push(...chunkTafseerSurah(surahVerses, editionId, edition.source));
  }

  return allChunks;
}

async function main() {
  console.log("✂️  Chunking tafseer files...\n");
  mkdirSync(OUT_DIR, { recursive: true });

  const allChunks: TafseerChunk[] = [];

  for (const edition of TAFSEER_FILES) {
    const filePath = join(PROCESSED_DIR, edition.file);
    const chunks   = processEdition(filePath, edition);
    console.log(`  📖 ${edition.source}: ${chunks.length.toLocaleString()} مقطع`);
    allChunks.push(...chunks);
  }

  // Sanity check for duplicate IDs
  const ids = allChunks.map((c) => c.id);
  const uniqueCount = new Set(ids).size;
  if (ids.length !== uniqueCount) {
    console.warn(`  ⚠️  ${ids.length - uniqueCount} IDs مكررة — يتم التصحيح...`);
    allChunks.forEach((c, i) => {
      if (ids.indexOf(c.id) !== i) c.id = `${c.id}_dup${i}`;
    });
  }

  writeFileSync(OUT_FILE, JSON.stringify(allChunks, null, 2), "utf8");

  console.log(`\n✅ اكتمل التقطيع:`);
  console.log(`   📦 ${allChunks.length.toLocaleString()} مقطع → tafseer-chunks.json`);
}

main().catch((err) => {
  console.error("❌ خطأ:", err);
  process.exit(1);
});
