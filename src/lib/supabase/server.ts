import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function getSupabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !anonKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY environment variable."
    );
  }

  return { url, anonKey };
}

export async function createClient() {
  const { url, anonKey } = getSupabaseEnv();
  const cookieStore = await cookies();

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Ignore when invoked from a Server Component where cookies are read-only.
        }
      },
    },
  });
}

export type AuthCredentials = {
  email: string;
  password: string;
};

export function validateCredentials(
  body: unknown,
  options: { minPasswordLength?: number } = {}
): { data: AuthCredentials; error: null } | { data: null; error: string } {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { data: null, error: "Request body must be a JSON object." };
  }

  const { email, password } = body as Record<string, unknown>;

  if (typeof email !== "string" || !EMAIL_REGEX.test(email.trim())) {
    return { data: null, error: "A valid email address is required." };
  }

  const minLength = options.minPasswordLength ?? 1;
  if (typeof password !== "string" || password.length < minLength) {
    const message =
      minLength > 1
        ? `Password must be at least ${minLength} characters.`
        : "Password is required.";
    return { data: null, error: message };
  }

  return {
    data: { email: email.trim().toLowerCase(), password },
    error: null,
  };
}
