import { NextResponse } from "next/server";
import {
  ContentStudioError,
  generateContentStudioOutput,
} from "../../../../lib/ai/content-studio";
import { validateContentStudioInput } from "../../../../lib/ai/content-studio-schema";

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      {
        ok: false,
        error: "Request body must be valid JSON.",
        code: "INVALID_JSON",
      },
      { status: 400 },
    );
  }

  const validation = validateContentStudioInput(body);
  if (!validation.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: validation.error,
        code: "VALIDATION_ERROR",
      },
      { status: 400 },
    );
  }

  try {
    const data = await generateContentStudioOutput(validation.data);
    return NextResponse.json({ ok: true, data }, { status: 200 });
  } catch (error) {
    if (error instanceof ContentStudioError) {
      const headers = new Headers();
      if (error.retryAfterSeconds !== undefined) {
        headers.set("Retry-After", String(error.retryAfterSeconds));
      }

      return NextResponse.json(
        {
          ok: false,
          error: error.message,
          code: error.code,
        },
        { status: error.status, headers },
      );
    }

    console.error("[api/ai/content-studio] Unexpected error:", error);
    return NextResponse.json(
      {
        ok: false,
        error: "Internal server error while generating content.",
        code: "INTERNAL_ERROR",
      },
      { status: 500 },
    );
  }
}