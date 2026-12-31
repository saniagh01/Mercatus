import { supabase } from "./db";

export const PRODUCT_IMAGES_BUCKET = "product-images";
export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export function validateImageFile(file: File): string | null {
  if (!ALLOWED_IMAGE_TYPES[file.type]) {
    return "Invalid file type. Allowed types: JPEG, PNG, WebP.";
  }
  if (file.size === 0) {
    return "Image file is empty.";
  }
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    return "Image exceeds the 5 MB size limit.";
  }
  return null;
}

export function buildProductImagePath(productId: string, mimeType: string): string {
  const ext = ALLOWED_IMAGE_TYPES[mimeType] ?? "bin";
  const unique = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
  return `${productId}/${unique}.${ext}`;
}

export function getProductImageUrl(imagePath: string | null | undefined): string | null {
  if (!imagePath) return null;
  if (imagePath.startsWith("http://") || imagePath.startsWith("https://")) {
    return imagePath;
  }

  const { data } = supabase.storage
    .from(PRODUCT_IMAGES_BUCKET)
    .getPublicUrl(imagePath);

  return data.publicUrl;
}