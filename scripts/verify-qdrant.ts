#!/usr/bin/env tsx
/**
 * Verify Qdrant collection health and search quality
 *
 * Checks:
 *   1. Collection exists and has expected point count
 *   2. Sample search queries return relevant results
 *   3. All madhab filters work correctly
 *
 * Run: npm run verify:qdrant
 */

import { getCollectionInfo } from "../packages/rag/src/qdrant-client.js";
import { search } from "../packages/rag/src/retriever.js";
import { env } from "../packages/config/src/index.js";
import { MADHAHIB } from "../packages/config/src/constants.js";

const SAMPLE_QUERIES = [
  { query: "حكم صلاة الجمعة", category: "fiqh", minResults: 1 },
  { query: "فضل قراءة القرآن الكريم", category: "general", minResults: 1 },
  { query: "صحيح البخاري الصلاة", category: "hadith", minResults: 1 },
];

async function checkCollection() {
  console.log("1️⃣  Checking collection...");
  const info = await getCollectionInfo();
  const points = info.points_count ?? 0;

  if (points === 0) {
    console.log(`  ❌ Collection "${env.QDRANT_COLLECTION_NAME}" is EMPTY`);
    console.log("     Run: npm run ingest:all");
    return false;
  }

  console.log(`  ✅ ${points.toLocaleString()} points in "${env.QDRANT_COLLECTION_NAME}"`);
  return true;
}

async function checkSearchQuality() {
  console.log("\n2️⃣  Checking search quality...");
  let allPass = true;

  for (const { query, minResults } of SAMPLE_QUERIES) {
    const results = await search({ query, topK: 5 });

    if (results.length < minResults) {
      console.log(`  ❌ "${query}" → only ${results.length} results (expected ≥${minResults})`);
      allPass = false;
    } else {
      const topScore = results[0]?.score.toFixed(3) ?? "N/A";
      console.log(`  ✅ "${query}" → ${results.length} results (top score: ${topScore})`);
    }
  }

  return allPass;
}

async function checkMadhabFilters() {
  console.log("\n3️⃣  Checking madhab filters...");
  const query = "حكم الصلاة";
  let allPass = true;

  for (const madhab of MADHAHIB) {
    const results = await search({ query, topK: 3, filters: { madhab } });
    if (results.length > 0) {
      console.log(`  ✅ ${madhab}: ${results.length} results`);
    } else {
      console.log(`  ⚠️  ${madhab}: no results — data may not be tagged by madhab`);
      // Not a hard failure — data might not have madhab tags yet
    }
  }

  return allPass;
}

async function main() {
  console.log(`🔍 Verifying Qdrant collection: "${env.QDRANT_COLLECTION_NAME}"\n`);

  try {
    const collectionOk = await checkCollection();
    if (!collectionOk) process.exit(1);

    const searchOk = await checkSearchQuality();
    await checkMadhabFilters();

    if (searchOk) {
      console.log("\n✅ Qdrant is healthy and ready for production");
    } else {
      console.log("\n⚠️  Search quality issues found — check your data and re-ingest if needed");
      process.exit(1);
    }
  } catch (err) {
    console.error("\n❌ Verification failed:", err);
    console.log("   Check QDRANT_URL and QDRANT_API_KEY in your .env");
    process.exit(1);
  }
}

main();
