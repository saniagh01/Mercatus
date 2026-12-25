import { NextResponse } from "next/server";
import { createClient, validateCredentials } from "@/lib/supabase/server";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const validation = validateCredentials(body, { minPasswordLength: 1 });
  if (validation.error !== null) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: validation.data.email,
    password: validation.data.password,
  });

  if (error || !data.user || !data.session) {
    return NextResponse.json(
      { error: error?.message ?? "Invalid email or password." },
      { status: 401 }
    );
  }

  return NextResponse.json(
    {
      user: {
        id: data.user.id,
        email: data.user.email,
        role: data.user.role ?? null,
      },
      expiresAt: data.session.expires_at ?? null,
    },
    { status: 200 }
  );
}
