import { search } from "../packages/rag/src/retriever.js";

async function main() {
  const results = await search({ query: "حكم صلاة الجمعة", topK: 5, scoreThreshold: 0 });
  console.log("Results:", results.length);
  results.forEach(r => console.log(`  score: ${r.score.toFixed(4)} | ${r.text.slice(0, 80)}`));
}
main();;
