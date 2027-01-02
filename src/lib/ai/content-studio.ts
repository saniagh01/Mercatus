import {
  CONTENT_STUDIO_JSON_SCHEMA,
  validateContentStudioOutput,
  type ContentStudioInput,
  type ContentStudioOutput,
} from "./content-studio-schema";

const GROQ_CHAT_COMPLETIONS_URL =
  "https://api.groq.com/openai/v1/chat/completions";
const DEFAULT_VISION_MODEL = "qwen/qwen3.8-27b";
const REQUEST_TIMEOUT_MS = 30_000;

interface GroqChatCompletionResponse {
  choices?: Array<{
    finish_reason?: string | null;
    message?: {
      content?: string | null;
    };
  }>;
}

export class ContentStudioError extends Error {
  readonly status: number;
  readonly code: string;
  readonly retryAfterSeconds?: number;

  constructor(
    message: string,
    status: number,
    code: string,
    retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = "ContentStudioError";
    this.status = status;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

function buildSystemPrompt(): string {
  return [
    "You are an AI Content Studio assistant helping local shops write product listings and social media captions.",
    "Inspect the product image carefully and combine visible evidence with the owner's notes.",
    "Strict grounding rules:",
    "- Only state facts supported by the photo or the owner's notes.",
    "- Do not invent prices, weights, dimensions, ingredients, materials, stock counts, brands, discounts, or warranties.",
    "- If no concrete specifications are clearly visible or provided, return an empty specifications array ([]).",
    "- Keep SEO keywords relevant to what a local shopper would actually search for (avoid generic spam).",
    "Platform caption style:",
    "- google_business: Clear, concise update with a straightforward local-shop call to action.",
    "- instagram: Engaging visual caption with a few relevant hashtags.",
    "- facebook: Friendly community-oriented post ready to publish.",
    "- website: Clean, scannable product summary without hashtags.",
    "Return strictly valid JSON matching the requested schema.",
  ].join("\n");
}

function buildUserTextPrompt(input: ContentStudioInput): string {
  return [
    "Generate structured product content and platform captions for this item.",
    `Product name: ${input.productName ?? "(not provided — infer concisely from photo)"}`,
    `Category: ${input.category ?? "(not provided)"}`,
    `Price: ${input.price ?? "(not provided — do not mention a price)"}`,
    `Owner notes: ${input.notes ?? "(none)"}`,
    `Desired tone: ${input.tone}`,
  ].join("\n");
}

function parseRetryAfterSeconds(headerValue: string | null): number | undefined {
  if (!headerValue) return undefined;
  const parsed = Number.parseInt(headerValue.trim(), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

function extractUpstreamErrorMessage(rawText: string): string | undefined {
  try {
    const parsed = JSON.parse(rawText) as { error?: { message?: unknown } };
    if (typeof parsed.error?.message === "string") {
      return parsed.error.message.trim().slice(0, 200);
    }
  } catch {
    // Upstream returned non-JSON text (e.g., proxy HTML error page)
  }
  return undefined;
}

export async function generateContentStudioOutput(
  input: ContentStudioInput,
): Promise<ContentStudioOutput> {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) {
    throw new ContentStudioError(
      "GROQ_API_KEY is not configured on the server.",
      500,
      "MISSING_API_KEY",
    );
  }

  const model = process.env.GROQ_VISION_MODEL?.trim() || DEFAULT_VISION_MODEL;

  let response: Response;
  try {
    response = await fetch(GROQ_CHAT_COMPLETIONS_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        temperature: 0.4,
        max_completion_tokens: 1200,
        // Instruct mode skips thinking tokens on qwen/qwen3.8-27b to save TPM quota.
        // Remove this field if you swap GROQ_VISION_MODEL to a model that rejects it.
        reasoning_effort: "none",
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "content_studio_output",
            strict: true,
            schema: CONTENT_STUDIO_JSON_SCHEMA,
          },
        },
        messages: [
          {
            role: "system",
            content: buildSystemPrompt(),
          },
          {
            role: "user",
            content: [
              { type: "text", text: buildUserTextPrompt(input) },
              {
                type: "image_url",
                image_url: { url: input.imageUrl },
              },
            ],
          },
        ],
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError")
    ) {
      throw new ContentStudioError(
        "The AI request timed out. Please try again.",
        504,
        "UPSTREAM_TIMEOUT",
      );
    }
    console.error("[content-studio] Network error reaching Groq:", error);
    throw new ContentStudioError(
      "Could not reach the AI provider. Please try again shortly.",
      502,
      "NETWORK_ERROR",
    );
  }

  if (!response.ok) {
    const rawBody = await response.text().catch(() => "");
    const upstreamMessage = extractUpstreamErrorMessage(rawBody);

    if (response.status === 429) {
      const retryAfterSeconds = parseRetryAfterSeconds(
        response.headers.get("retry-after"),
      );
      throw new ContentStudioError(
        retryAfterSeconds
          ? `Rate limit reached. Please retry in about ${retryAfterSeconds} seconds.`
          : "Rate limit reached. Please wait a moment and try again.",
        429,
        "RATE_LIMITED",
        retryAfterSeconds,
      );
    }

    if (response.status === 401 || response.status === 403) {
      console.error("[content-studio] Groq auth/permission failure:", response.status);
      throw new ContentStudioError(
        "AI provider authentication failed. Check GROQ_API_KEY on the server.",
        502,
        "AI_AUTH_ERROR",
      );
    }

    if (response.status === 404) {
      console.error(
        `[content-studio] Model "${model}" returned 404:`,
        upstreamMessage ?? "Not found",
      );
      throw new ContentStudioError(
        `Configured model "${model}" is unavailable or inaccessible. Check GROQ_VISION_MODEL.`,
        502,
        "MODEL_UNAVAILABLE",
      );
    }

    if (response.status === 400) {
      throw new ContentStudioError(
        upstreamMessage
          ? `Invalid AI request: ${upstreamMessage}`
          : "Invalid image or request payload for AI generation.",
        400,
        "INVALID_AI_REQUEST",
      );
    }

    console.error(
      `[content-studio] Groq unexpected HTTP ${response.status}:`,
      upstreamMessage ?? "Unknown error",
    );
    throw new ContentStudioError(
      "AI provider returned an unexpected error.",
      502,
      "AI_UPSTREAM_ERROR",
    );
  }

  const data = (await response.json()) as GroqChatCompletionResponse;
  const choice = data.choices?.[0];

  if (choice?.finish_reason === "length") {
    throw new ContentStudioError(
      "AI response was cut off before finishing. Try shortening your notes.",
      502,
      "AI_OUTPUT_TRUNCATED",
    );
  }

  const content = choice?.message?.content;
  if (typeof content !== "string" || content.trim().length === 0) {
    throw new ContentStudioError(
      "AI provider returned an empty response.",
      502,
      "EMPTY_AI_RESPONSE",
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    throw new ContentStudioError(
      "AI provider returned malformed JSON.",
      502,
      "INVALID_AI_JSON",
    );
  }

  try {
    return validateContentStudioOutput(parsed);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Model output failed validation.";
    throw new ContentStudioError(message, 502, "INVALID_AI_OUTPUT");
  }
}