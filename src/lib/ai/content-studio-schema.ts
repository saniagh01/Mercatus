export const ALLOWED_TONES = [
  "warm",
  "professional",
  "playful",
  "minimal",
  "luxury",
] as const;

export type ContentTone = (typeof ALLOWED_TONES)[number];

export interface ContentStudioInput {
  imageUrl: string;
  productName?: string;
  category?: string;
  price?: string;
  notes?: string;
  tone: ContentTone;
}

export interface ProductSpecification {
  label: string;
  value: string;
}

export interface ContentStudioCaptions {
  google_business: string;
  instagram: string;
  facebook: string;
  website: string;
}

export interface ContentStudioOutput {
  title: string;
  description: string;
  seo_keywords: string[];
  specifications: ProductSpecification[];
  captions: ContentStudioCaptions;
}

export type ValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

const MAX_BASE64_IMAGE_BYTES = 15 * 1024 * 1024; // Safety margin under Groq's 20 MB URL limit
const MAX_URL_LENGTH = 2048;

export const CONTENT_STUDIO_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "title",
    "description",
    "seo_keywords",
    "specifications",
    "captions",
  ],
  properties: {
    title: { type: "string" },
    description: { type: "string" },
    seo_keywords: {
      type: "array",
      items: { type: "string" },
    },
    specifications: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["label", "value"],
        properties: {
          label: { type: "string" },
          value: { type: "string" },
        },
      },
    },
    captions: {
      type: "object",
      additionalProperties: false,
      required: ["google_business", "instagram", "facebook", "website"],
      properties: {
        google_business: { type: "string" },
        instagram: { type: "string" },
        facebook: { type: "string" },
        website: { type: "string" },
      },
    },
  },
} as const;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function readOptionalString(
  obj: Record<string, unknown>,
  key: string,
  maxLength: number,
): ValidationResult<string | undefined> {
  const value = obj[key];
  if (value === undefined || value === null) {
    return { ok: true, data: undefined };
  }
  if (typeof value !== "string") {
    return { ok: false, error: `"${key}" must be a string.` };
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return { ok: true, data: undefined };
  }
  if (trimmed.length > maxLength) {
    return {
      ok: false,
      error: `"${key}" must be ${maxLength} characters or fewer.`,
    };
  }
  return { ok: true, data: trimmed };
}

function validateImageUrl(raw: unknown): ValidationResult<string> {
  if (!isNonEmptyString(raw)) {
    return { ok: false, error: '"imageUrl" is required and must be a non-empty string.' };
  }
  const trimmed = raw.trim();

  if (trimmed.startsWith("data:")) {
    const commaIndex = trimmed.indexOf(",");
    if (commaIndex === -1) {
      return { ok: false, error: '"imageUrl" data URI is malformed.' };
    }
    const header = trimmed.slice(0, commaIndex);
    const base64Data = trimmed.slice(commaIndex + 1).replace(/\s+/g, "");

    if (!/^data:image\/(jpeg|jpg|png|webp);base64$/i.test(header)) {
      return {
        ok: false,
        error: "Only base64 JPEG, PNG, and WebP data URIs are supported.",
      };
    }
    if (base64Data.length === 0) {
      return { ok: false, error: '"imageUrl" base64 payload is empty.' };
    }

    const padding = base64Data.endsWith("==")
      ? 2
      : base64Data.endsWith("=")
        ? 1
        : 0;
    const approxBytes = Math.floor((base64Data.length * 3) / 4) - padding;
    if (approxBytes > MAX_BASE64_IMAGE_BYTES) {
      return {
        ok: false,
        error: "Image payload is too large. Please compress it under 15 MB.",
      };
    }

    return { ok: true, data: `${header},${base64Data}` };
  }

  if (trimmed.length > MAX_URL_LENGTH) {
    return { ok: false, error: '"imageUrl" exceeds the maximum URL length.' };
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") {
      return {
        ok: false,
        error: '"imageUrl" must use HTTPS (or a supported base64 image data URI).',
      };
    }
    return { ok: true, data: trimmed };
  } catch {
    return { ok: false, error: '"imageUrl" is not a valid URL.' };
  }
}

export function validateContentStudioInput(
  raw: unknown,
): ValidationResult<ContentStudioInput> {
  if (!isPlainObject(raw)) {
    return { ok: false, error: "Request body must be a JSON object." };
  }

  const imageUrl = validateImageUrl(raw.imageUrl);
  if (!imageUrl.ok) return imageUrl;

  const productName = readOptionalString(raw, "productName", 150);
  if (!productName.ok) return productName;

  const category = readOptionalString(raw, "category", 80);
  if (!category.ok) return category;

  const price = readOptionalString(raw, "price", 50);
  if (!price.ok) return price;

  const notes = readOptionalString(raw, "notes", 1000);
  if (!notes.ok) return notes;

  let tone: ContentTone = "warm";
  if (raw.tone !== undefined && raw.tone !== null) {
    if (typeof raw.tone !== "string") {
      return { ok: false, error: '"tone" must be a string.' };
    }
    const candidate = raw.tone.trim().toLowerCase();
    if (candidate.length > 0) {
      if (!(ALLOWED_TONES as readonly string[]).includes(candidate)) {
        return {
          ok: false,
          error: `"tone" must be one of: ${ALLOWED_TONES.join(", ")}.`,
        };
      }
      tone = candidate as ContentTone;
    }
  }

  return {
    ok: true,
    data: {
      imageUrl: imageUrl.data,
      productName: productName.data,
      category: category.data,
      price: price.data,
      notes: notes.data,
      tone,
    },
  };
}

export function validateContentStudioOutput(raw: unknown): ContentStudioOutput {
  if (!isPlainObject(raw)) {
    throw new Error("Model output is not a JSON object.");
  }

  if (!isNonEmptyString(raw.title)) {
    throw new Error('Model output is missing a valid "title".');
  }
  if (!isNonEmptyString(raw.description)) {
    throw new Error('Model output is missing a valid "description".');
  }

  if (
    !Array.isArray(raw.seo_keywords) ||
    raw.seo_keywords.length === 0 ||
    !raw.seo_keywords.every(isNonEmptyString)
  ) {
    throw new Error('Model output is missing a valid "seo_keywords" array.');
  }

  if (!Array.isArray(raw.specifications)) {
    throw new Error('Model output is missing a valid "specifications" array.');
  }
  const specifications: ProductSpecification[] = raw.specifications.map(
    (item, index) => {
      if (
        !isPlainObject(item) ||
        !isNonEmptyString(item.label) ||
        !isNonEmptyString(item.value)
      ) {
        throw new Error(
          `Model output "specifications[${index}]" must have non-empty "label" and "value" strings.`,
        );
      }
      return {
        label: item.label.trim(),
        value: item.value.trim(),
      };
    },
  );

  if (!isPlainObject(raw.captions)) {
    throw new Error('Model output is missing a valid "captions" object.');
  }
  const captionKeys = [
    "google_business",
    "instagram",
    "facebook",
    "website",
  ] as const;
  for (const key of captionKeys) {
    if (!isNonEmptyString(raw.captions[key])) {
      throw new Error(`Model output is missing a valid "captions.${key}".`);
    }
  }

  return {
    title: raw.title.trim(),
    description: raw.description.trim(),
    seo_keywords: raw.seo_keywords.map((keyword) => keyword.trim()),
    specifications,
    captions: {
      google_business: (raw.captions.google_business as string).trim(),
      instagram: (raw.captions.instagram as string).trim(),
      facebook: (raw.captions.facebook as string).trim(),
      website: (raw.captions.website as string).trim(),
    },
  };
}