#!/usr/bin/env tsx
/**
 * Initialize Qdrant collection with proper schema
 * Run: npm run setup:qdrant
 */

import { ensureCollection, getCollectionInfo } from "../packages/rag/src/index.js";

async function main() {
  console.log("🔵 Setting up Qdrant collection...");

  await ensureCollection();

  const info = await getCollectionInfo();
  console.log("✅ Collection ready:", {
    name: info.config?.params,
    pointsCount: info.points_count,
  });
}

main().catch((err) => {
  console.error("❌ Setup failed:", err);
  process.exit(1);
});
