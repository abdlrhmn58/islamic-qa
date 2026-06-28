// ── Raw data formats (as ingested from external sources) ──────────────────

export interface RawFatwa {
  id: string;
  question: string;
  answer: string;
  source: string;            // "IslamWeb" | "Dar Al-Ifta" | "IslamQA" | "Binbaz"
  sourceUrl?: string;
  category: string;
  subcategory?: string;
  madhab: string;
  date?: string;
  scholar?: string;
}

export interface RawHadith {
  hadithId: string;
  collection: string;        // "Sahih Bukhari" | "Sahih Muslim" | ...
  book: string;
  chapter?: string;
  number: number;
  arabicText: string;
  englishText?: string;
  narratorChain: string[];
  grade: string;             // "Sahih" | "Hasan" | "Da'if" | ...
  commentary?: string;
}

export interface RawBookChunk {
  chunkId: string;
  bookTitle: string;
  author: string;
  chapter: string;
  text: string;
  page?: number;
  madhab?: string;
}

// ── Processed chunk (after clean + chunk steps) ───────────────────────────

export interface ProcessedChunk {
  id: string;
  text: string;
  source: string;
  sourceUrl?: string;
  category: string;           // "fiqh" | "hadith" | "tafsir" | "aqeedah" | ...
  madhab: string;
  dataType: "fatwa" | "hadith" | "book";
  metadata: Record<string, unknown>;
}

// ── Embeddable chunk (after embed step) ──────────────────────────────────

export interface EmbeddedChunk extends ProcessedChunk {
  vector: number[];
}
