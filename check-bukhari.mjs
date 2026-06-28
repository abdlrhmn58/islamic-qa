const res = await fetch("http://localhost:6333/collections/islamic_qa/points/scroll", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    filter: { must: [{ key: "source", match: { value: "صحيح البخاري" } }] },
    limit: 5,
    with_payload: true,
    order_by: { key: "hadith_number", direction: "asc" }
  }),
});
const data = await res.json();
console.log("Total Bukhari points found:", data.result?.points?.length);
data.result?.points?.forEach(p => {
  console.log(`#${p.payload.hadith_number} | ${p.payload.text?.slice(0, 120)}`);
});

// Also search for "إنما الأعمال بالنيات" directly
const searchRes = await fetch("http://localhost:6333/collections/islamic_qa/points/scroll", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    filter: { must: [{ key: "source", match: { value: "صحيح البخاري" } }] },
    limit: 100,
    with_payload: true,
  }),
});
const allBukhari = await searchRes.json();
const found = allBukhari.result?.points?.filter(p => p.payload.text?.includes("إنما الأعمال"));
console.log("\n--- 'إنما الأعمال' in Bukhari chunks:", found?.length);
found?.forEach(p => console.log(`#${p.payload.hadith_number} ${p.payload.text?.slice(0,150)}`));
