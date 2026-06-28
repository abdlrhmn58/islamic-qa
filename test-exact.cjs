// Test: search for the EXACT text of آية الكرسي — should return score ~1.0
const fs = require('fs');
const envFile = fs.readFileSync('./apps/web/.env.local', 'utf8');
for (const line of envFile.split('\n')) {
  const idx = line.indexOf('=');
  if (idx < 0 || line.startsWith('#')) continue;
  process.env[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
}

async function embed(text) {
  const res = await fetch("https://api.openai.com/v1/embeddings", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
    body: JSON.stringify({ model: "text-embedding-3-small", input: [text], dimensions: 1024 }),
  });
  return (await res.json()).data[0].embedding;
}

async function search(vec, limit = 3) {
  const res = await fetch("http://localhost:6333/collections/islamic_qa/points/search", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ vector: vec, limit, with_payload: true }),
  });
  return (await res.json()).result ?? [];
}

async function main() {
  // Test 1: exact آية الكرسي text
  const exactText = "اللَّهُ لَا إِلَهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ";
  console.log("=== Test: exact آية الكرسي text ===");
  const v1 = await embed(exactText);
  const r1 = await search(v1);
  for (const r of r1) console.log(`  ${r.score.toFixed(4)} | ${r.payload?.source} | ${String(r.payload?.text ?? '').slice(0,80)}`);

  // Test 2: english equivalent
  console.log("\n=== Test: English query ===");
  const v2 = await embed("What is the virtue of Ayat al-Kursi?");
  const r2 = await search(v2);
  for (const r of r2) console.log(`  ${r.score.toFixed(4)} | ${r.payload?.source} | ${String(r.payload?.text ?? '').slice(0,80)}`);
}
main().catch(console.error);
