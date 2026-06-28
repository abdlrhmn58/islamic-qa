import Anthropic from "@anthropic-ai/sdk";

const key = process.env.ANTHROPIC_API_KEY;
console.log("Key starts with:", key?.slice(0, 20));

const client = new Anthropic({ apiKey: key });

async function main() {
  console.log("Calling Claude...");
  try {
    const res = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 100,
      messages: [{ role: "user", content: "Say hello in Arabic" }],
    });
    console.log("✅ Success:", res.content[0]);
    console.log("Tokens:", res.usage);
  } catch (err: unknown) {
    console.error("❌ Error:", err instanceof Error ? err.message : String(err));
    if (err && typeof err === 'object' && 'status' in err) {
      console.error("Status:", (err as { status: unknown }).status);
    }
  }
}
main();
