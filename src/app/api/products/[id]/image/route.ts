import { NextResponse } from "next/server";
import { z } from "zod";
import { supabase } from "../../../../../lib/products/db";
import { withStockStatus } from "../../../../../lib/products/stock";
import {
  PRODUCT_IMAGES_BUCKET,
  buildProductImagePath,
  getProductImageUrl,
  validateImageFile,
} from "../../../../../lib/products/storage";

const uuidSchema = z.string().uuid();

type RouteContext = {
  params: Promise<{ id: string }>;
};

// POST /api/products/[id]/image - Upload or replace a product image
export async function POST(request: Request, { params }: RouteContext) {
  try {
    const { id } = await params;
    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json({ error: "Invalid product ID" }, { status: 400 });
    }

    // 1. Confirm the product exists and grab any existing image_path
    const { data: existingProduct, error: fetchError } = await supabase
      .from("products")
      .select("id, image_path")
      .eq("id", id)
      .single();

    if (fetchError || !existingProduct) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    // 2. Read and validate the uploaded file from multipart/form-data
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Image file is required in the 'file' form field" },
        { status: 400 }
      );
    }

    const validationError = validateImageFile(file);
    if (validationError) {
      return NextResponse.json({ error: validationError }, { status: 400 });
    }

    // 3. Upload file to Supabase Storage
    const storagePath = buildProductImagePath(id, file.type);
    const fileBuffer = Buffer.from(await file.arrayBuffer());

    const { error: uploadError } = await supabase.storage
      .from(PRODUCT_IMAGES_BUCKET)
      .upload(storagePath, fileBuffer, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadError) {
      return NextResponse.json(
        { error: "Failed to upload image", details: uploadError.message },
        { status: 500 }
      );
    }

    // 4. Save the new image_path in the products table
    const { data: updatedProduct, error: updateError } = await supabase
      .from("products")
      .update({ image_path: storagePath })
      .eq("id", id)
      .select("*")
      .single();

    if (updateError || !updatedProduct) {
      // Roll back the uploaded file if the DB update failed
      await supabase.storage.from(PRODUCT_IMAGES_BUCKET).remove([storagePath]);
      return NextResponse.json(
        { error: "Failed to save image path on product", details: updateError?.message },
        { status: 500 }
      );
    }

    // 5. Remove old image from Storage if replacing an existing one
    if (
      existingProduct.image_path &&
      !existingProduct.image_path.startsWith("http")
    ) {
      await supabase.storage
        .from(PRODUCT_IMAGES_BUCKET)
        .remove([existingProduct.image_path]);
    }

    return NextResponse.json(
      {
        product: {
          ...withStockStatus(updatedProduct),
          image_url: getProductImageUrl(updatedProduct.image_path),
        },
        image_path: updatedProduct.image_path,
        image_url: getProductImageUrl(updatedProduct.image_path),
      },
      { status: 200 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: "Unexpected error uploading image", details: String(err) },
      { status: 500 }
    );
  }
}

// DELETE /api/products/[id]/image - Remove a product's image
export async function DELETE(_request: Request, { params }: RouteContext) {
  try {
    const { id } = await params;
    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json({ error: "Invalid product ID" }, { status: 400 });
    }

    const { data: existingProduct, error: fetchError } = await supabase
      .from("products")
      .select("id, image_path")
      .eq("id", id)
      .single();

    if (fetchError || !existingProduct) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    if (
      existingProduct.image_path &&
      !existingProduct.image_path.startsWith("http")
    ) {
      const { error: removeError } = await supabase.storage
        .from(PRODUCT_IMAGES_BUCKET)
        .remove([existingProduct.image_path]);

      if (removeError) {
        return NextResponse.json(
          { error: "Failed to delete image from storage", details: removeError.message },
          { status: 500 }
        );
      }
    }

    const { data: updatedProduct, error: updateError } = await supabase
      .from("products")
      .update({ image_path: null })
      .eq("id", id)
      .select("*")
      .single();

    if (updateError || !updatedProduct) {
      return NextResponse.json(
        { error: "Failed to clear image path", details: updateError?.message },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        product: {
          ...withStockStatus(updatedProduct),
          image_url: null,
        },
      },
      { status: 200 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: "Unexpected error deleting image", details: String(err) },
      { status: 500 }
    );
  }
}