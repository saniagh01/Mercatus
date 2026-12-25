import { NextResponse } from "next/server";
import { createClient, validateCredentials } from "@/lib/supabase/server";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const validation = validateCredentials(body, { minPasswordLength: 8 });
  if (validation.error !== null) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: validation.data.email,
    password: validation.data.password,
  });

  if (error) {
    const isDuplicate =
      error.code === "user_already_exists" ||
      error.status === 422 ||
      /already registered|already exists/i.test(error.message);

    if (isDuplicate) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const status =
      error.status && error.status >= 400 && error.status < 500
        ? error.status
        : 400;
    return NextResponse.json({ error: error.message }, { status });
  }

  // Supabase returns an empty identities array for existing unconfirmed/confirmed users when email confirmation is enabled.
  if (
    data.user &&
    Array.isArray(data.user.identities) &&
    data.user.identities.length === 0
  ) {
    return NextResponse.json(
      { error: "An account with this email already exists." },
      { status: 409 }
    );
  }

  if (!data.user) {
    return NextResponse.json(
      { error: "Registration failed." },
      { status: 500 }
    );
  }

  const requiresEmailConfirmation = !data.session;

  return NextResponse.json(
    {
      message: requiresEmailConfirmation
        ? "Registration successful. Please check your email to confirm your account."
        : "Registration successful.",
      requiresEmailConfirmation,
      user: {
        id: data.user.id,
        email: data.user.email,
        role: data.user.role ?? null,
      },
    },
    { status: 201 }
  );
}
