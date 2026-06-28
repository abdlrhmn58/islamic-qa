/**
 * Check if Jina AI key is working
 * Run: npx tsx scripts/check-jina-balance.ts
 */
const JINA_API_KEY = process.env.JINA_API_KEY ?? "";

if (!JINA_API_KEY) {
  console.error("❌ JINA_API_KEY مش موجود");
  process.exit(1);
}

try {
  const res = await fetch("https://api.jina.ai/v1/embeddings", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${JINA_API_KEY}`,
    },
    body: JSON.stringify({
      model: "jina-embeddings-v3",
      input: ["اختبار"],
      dimensions: 1024,
    }),
    signal: AbortSignal.timeout(15_000),
  });

  const body = await res.json();

  if (res.ok) {
    const dims = (body as any).data?.[0]?.embedding?.length;
    console.log(`✅ Jina AI شغال! (dimensions: ${dims})`);
    console.log("   جاهز لتشغيل الـ pipeline");
  } else {
    console.error(`❌ Jina API خطأ ${res.status}:`, JSON.stringify(body, null, 2));
    if (res.status === 403) {
      console.log("   → رصيد Jina نفد، ادفع على: https://jina.ai/api-dashboard/key-manager");
    }
  }
} catch (err) {
  console.error("❌ Network error:", err);
}
