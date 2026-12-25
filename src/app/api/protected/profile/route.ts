import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();

  const expiresAt = session?.expires_at ?? null;

  return NextResponse.json(
    {
      id: user.id,
      email: user.email ?? null,
      role: user.role ?? null,
      session: {
        expiresAt,
        expiresAtIso: expiresAt ? new Date(expiresAt * 1000).toISOString() : null,
      },
    },
    { status: 200 }
  );
}
