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

async function searchQdrant(vec, limit = 5, threshold = 0) {
  const res = await fetch("http://localhost:6333/collections/islamic_qa/points/search", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ vector: vec, limit, with_payload: true, score_threshold: threshold }),
  });
  return (await res.json()).result ?? [];
}

// Check a specific point's vector to confirm it's correct
async function checkPoint() {
  const res = await fetch("http://localhost:6333/collections/islamic_qa/points?limit=1&with_vectors=true", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ids: [], limit: 1, with_payload: true, with_vectors: true }),
  });
  const data = await res.json();
  const pt = data.result?.[0];
  if (pt) {
    const vec = Array.isArray(pt.vector) ? pt.vector : Object.values(pt.vector ?? {})[0];
    console.log(`Sample point: id=${pt.id}, vector_len=${Array.isArray(vec) ? vec.length : 'N/A'}, first5=${Array.isArray(vec) ? vec.slice(0,5).map(v => v.toFixed(4)).join(', ') : 'N/A'}`);
    console.log(`Payload source: ${pt.payload?.source}`);
  }
}

async function main() {
  console.log("=== Checking collection info ===");
  const info = await fetch("http://localhost:6333/collections/islamic_qa").then(r => r.json());
  console.log(`Points: ${info.result?.points_count}, Dims: ${info.result?.config?.params?.vectors?.size}`);

  console.log("\n=== Checking a stored point's vector ===");
  await checkPoint();

  console.log("\n=== Search: 'فضل آية الكرسي' (no threshold) ===");
  const vec1 = await embedQuery("فضل آية الكرسي");
  const r1 = await searchQdrant(vec1, 5, 0);
  for (const r of r1) console.log(`  ${r.score.toFixed(4)} | ${r.payload?.source} | ${String(r.payload?.text ?? '').slice(0,60)}`);

  console.log("\n=== Search: 'آية الكرسي' (no threshold) ===");
  const vec2 = await embedQuery("آية الكرسي");
  const r2 = await searchQdrant(vec2, 5, 0);
  for (const r of r2) console.log(`  ${r.score.toFixed(4)} | ${r.payload?.source} | ${String(r.payload?.text ?? '').slice(0,60)}`);
}
main().catch(console.error);
