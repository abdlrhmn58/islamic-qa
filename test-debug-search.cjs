// Load env vars first
const fs = require('fs');
const path = require('path');
const envFile = fs.readFileSync(path.join(__dirname, 'apps/web/.env.local'), 'utf8');
for (const line of envFile.split('\n')) {
  const idx = line.indexOf('=');
  if (idx < 0 || line.startsWith('#')) continue;
  process.env[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
}

async function main() {
  // Test the EXACT same call as standard-path does
  const { search, rerank } = require('./packages/rag/dist/index.js');

  const question = "ما فضل آية الكرسي؟";
  const madhab = "general";

  console.log("Calling search exactly like standard-path...");
  console.log("OPENAI_API_KEY set:", !!process.env.OPENAI_API_KEY);
  console.log("QDRANT_URL:", process.env.QDRANT_URL);
  console.log("QDRANT_COLLECTION_NAME:", process.env.QDRANT_COLLECTION_NAME);

  try {
    const rawResults = await search({
      query: question,
      topK: 8,
      filters: madhab !== "general" ? { madhab } : {},
    });
    console.log(`\nRaw results count: ${rawResults.length}`);
    for (const r of rawResults) {
      console.log(`  ${r.score.toFixed(4)} | ${r.source} | ${r.text.slice(0,60)}`);
    }

    const citations = rerank({ query: question, results: rawResults, topK: 5 });
    console.log(`\nAfter rerank: ${citations.length} citations`);
  } catch (err) {
    console.error("ERROR:", err.message);
    console.error(err);
  }
}
main();
