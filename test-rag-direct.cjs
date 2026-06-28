const fs = require('fs');
const envFile = fs.readFileSync('./apps/web/.env.local', 'utf8');
for (const line of envFile.split('\n')) {
  const idx = line.indexOf('=');
  if (idx < 0 || line.startsWith('#')) continue;
  process.env[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
}

async function main() {
  const { search, rerank } = require('./packages/rag/dist/index.js');

  console.log("Testing search() from rag dist...");
  const results = await search({ query: "فضل آية الكرسي", topK: 8 });
  console.log(`Raw results: ${results.length}`);
  for (const r of results) {
    console.log(`  ${r.score.toFixed(4)} | ${r.source} | ${r.text.slice(0,60)}`);
  }

  console.log("\nAfter rerank:");
  const reranked = rerank({ query: "فضل آية الكرسي", results, topK: 5 });
  console.log(`Reranked: ${reranked.length}`);
  for (const r of reranked) {
    console.log(`  ${r.score.toFixed(4)} | ${r.source} | ${r.text.slice(0,60)}`);
  }
}
main().catch(console.error);
