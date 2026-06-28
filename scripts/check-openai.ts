/**
 * Check if OpenAI key has billing enabled
 * Run: npx tsx scripts/check-openai.ts
 */
async function main() {
const OPENAI_API_KEY = process.env.OPENAI_API_KEY ?? "";

if (!OPENAI_API_KEY) {
  console.error("❌ OPENAI_API_KEY مش موجود");
  process.exit(1);
}

try {
  const res = await fetch("https://api.openai.com/v1/embeddings", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: "text-embedding-3-small",
      input: ["اختبار"],
      dimensions: 1024,
    }),
    signal: AbortSignal.timeout(15_000),
  });

  const body = await res.json() as any;

  if (res.ok) {
    const dims = body.data?.[0]?.embedding?.length;
    const cost = (body.usage?.total_tokens ?? 0) * 0.00000002;
    console.log(`✅ OpenAI شغال! (dimensions: ${dims}, tokens: ${body.usage?.total_tokens}, cost: $${cost.toFixed(6)})`);
    console.log("   جاهز لتشغيل الـ pipeline — شغّل:");
    console.log("   npm run reingest:all");
  } else {
    console.error(`❌ OpenAI API خطأ ${res.status}:`, body.error?.message ?? JSON.stringify(body));
    if (body.error?.code === "insufficient_quota") {
      console.log("   → محتاج تشحن الرصيد: platform.openai.com/settings/billing");
    }
    process.exit(1);
  }
} catch (err) {
  console.error("❌ Network error:", err);
  process.exit(1);
}
}
main();
