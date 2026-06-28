/**
 * GET /api/health — proxy to Python health endpoint
 * Returns the upstream status code (200 ok / 503 degraded) transparently.
 */
import { NextResponse } from "next/server";

const PYTHON_API = process.env.PYTHON_BACKEND_URL ?? "http://localhost:8000";

export async function GET(): Promise<NextResponse> {
  try {
    const upstream = await fetch(`${PYTHON_API}/api/health`, {
      // Short timeout — health checks should be fast
      signal: AbortSignal.timeout(5_000),
    });
    const data = await upstream.json();
    return NextResponse.json(data, { status: upstream.status });
  } catch {
    return NextResponse.json(
      { status: "degraded", checks: { python_backend: "unreachable" } },
      { status: 503 }
    );
  }
}
