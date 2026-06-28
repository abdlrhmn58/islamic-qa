import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const SUPABASE_SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY!;

export async function GET(_req: NextRequest): Promise<NextResponse> {
  const cookieStore = await cookies();

  // Use anon key + cookies to verify the user's identity
  const authClient = createServerClient(SUPABASE_URL, SUPABASE_ANON, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: () => {},   // read-only — we only need auth here
    },
  });

  const { data: { user }, error: authError } = await authClient.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Use service role to bypass RLS — safe because we filter by the verified user.id
  const serviceClient = createServerClient(SUPABASE_URL, SUPABASE_SERVICE, {
    cookies: { getAll: () => [], setAll: () => {} },
  });

  const { data, error } = await serviceClient
    .from("conversations")
    .select("id,title,language,madhab,created_at,updated_at")
    .eq("user_id", user.id)
    .order("updated_at", { ascending: false })
    .limit(30);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ conversations: data ?? [] });
}
