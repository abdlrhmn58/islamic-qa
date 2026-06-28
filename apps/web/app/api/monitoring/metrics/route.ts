/**
 * GET /api/monitoring/metrics — admin proxy to Python metrics endpoint
 *
 * Passes X-Admin-Key through so Python validates it.
 * Next.js never touches the metrics data — it just proxies.
 */
import { NextRequest, NextResponse } from "next/server";

const PYTHON_API = process.env.PYTHON_BACKEND_URL ?? "http://localhost:8000";

export async function GET(req: NextRequest): Promise<NextResponse> {
  const adminKey = req.headers.get("x-admin-key") ?? "";
  const days = req.nextUrl.searchParams.get("days") ?? "7";

  try {
    const upstream = await fetch(
      `${PYTHON_API}/api/metrics?days=${encodeURIComponent(days)}`,
      {
        headers: {
          ...(adminKey && { "x-admin-key": adminKey }),
        },
      }
    );

    const data = await upstream.json();
    return NextResponse.json(data, { status: upstream.status });
  } catch (err) {
    console.error("[metrics proxy] upstream error:", err);
    return NextResponse.json(
      { error: "Failed to fetch metrics" },
      { status: 502 }
    );
  }
}
