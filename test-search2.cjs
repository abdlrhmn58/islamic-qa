// Load env vars
const fs = require('fs');
const path = require('path');
const envFile = fs.readFileSync(path.join(__dirname, 'apps/web/.env.local'), 'utf8');
for (const line of envFile.split('\n')) {
  const idx = line.indexOf('=');
  if (idx < 0 || line.startsWith('#')) continue;
  process.env[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
}

async function embedQuery(text) {
  const res = await fetch("https://api.openai.com/v1/embeddings", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
    body: JSON.stringify({ model: "text-embedding-3-small", input: [text], dimensions: 1024 }),
  });
  const json = await res.json();
  return json.data[0].embedding;
}

async function main() {
  console.log("Embedding query...");
  const vec = await embedQuery("فضل آية الكرسي");
  console.log(`Vector length: ${vec.length}`);

  const res = await fetch("http://localhost:6333/collections/islamic_qa/points/search", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ vector: vec, limit: 5, with_payload: true }),
  });
  const data = await res.json();
  console.log(`\nTop ${data.result?.length ?? 0} results:`);
  for (const r of (data.result ?? [])) {
    console.log(`  score: ${r.score.toFixed(4)} | source: ${r.payload?.source} | text: ${String(r.payload?.text ?? '').slice(0,80)}`);
  }
}
main().catch(console.error);
