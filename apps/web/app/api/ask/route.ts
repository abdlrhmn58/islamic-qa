/**
 * POST /api/ask — thin proxy to Python backend
 *
 * Validates the request with Zod (fast, free), then forwards to Python.
 * All business logic (orchestration, RAG, caching, safety) lives in Python.
 * X-Internal-Key authenticates the proxy → backend call.
 */
import { NextRequest, NextResponse } from "next/server";
import { AskQuestionSchema } from "@islamic-qa/shared";

const PYTHON_API = process.env.PYTHON_BACKEND_URL ?? "http://localhost:8000";
const INTERNAL_KEY = process.env.INTERNAL_API_KEY ?? "";

const MAX_BODY_BYTES = 16_384; // 16 KB — defence-in-depth, Python enforces the same

export async function POST(req: NextRequest): Promise<NextResponse> {
  // 0. Reject oversized bodies before parsing (DoS guard)
  const contentLength = Number(req.headers.get("content-length") ?? 0);
  if (contentLength > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Request body too large" }, { status: 413 });
  }

  // 1. Parse & validate with Zod (returns 400 before touching Python)
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = AskQuestionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  // 2. Determine the real client IP from a trusted source.
  //    Priority: platform-specific trusted headers → last XFF entry (added by trusted proxy).
  //    NEVER take the first XFF value — it is client-controlled and trivially spoofable.
  const clientIp =
    req.headers.get("cf-connecting-ip") ??          // Cloudflare
    req.headers.get("x-real-ip") ??                 // nginx / Vercel
    req.headers.get("x-forwarded-for")              // last entry = trusted proxy's addition
      ?.split(",")
      .at(-1)
      ?.trim() ??
    "unknown";

  // 3. Proxy to Python
  // x-user-id is set by middleware.ts after Supabase JWT verification.
  // Python trusts it only when x-internal-key is valid.
  const userId = req.headers.get("x-user-id") ?? "";

  try {
    const upstream = await fetch(`${PYTHON_API}/api/ask`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(INTERNAL_KEY && { "x-internal-key": INTERNAL_KEY }),
        "x-real-client-ip": clientIp,
        ...(userId && { "x-user-id": userId }),
      },
      body: JSON.stringify(parsed.data),
    });

    const data = await upstream.json();
    return NextResponse.json(data, { status: upstream.status });
  } catch (err) {
    console.error("[ask proxy] upstream error:", err);
    return NextResponse.json(
      { error: "حدث خطأ أثناء معالجة سؤالك. يُرجى المحاولة مرة أخرى." },
      { status: 502 }
    );
  }
}
