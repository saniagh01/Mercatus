import { NextResponse } from "next/server";
import { z } from "zod";
import { supabase } from "../../../../lib/products/db";
import { updateProductSchema } from "../../../../lib/validations/products";
import { withStockStatus } from "../../../../lib/products/stock";

const uuidSchema = z.string().uuid("Invalid product ID format");

type RouteContext = {
  params: Promise<{ id: string }>;
};

// GET /api/products/[id] - Get a single product
export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;

  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid product ID" }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("products")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !data) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  return NextResponse.json({ product: withStockStatus(data) }, { status: 200 });
}

// PATCH /api/products/[id] - Update a product (name, price, stock, etc.)
export async function PATCH(request: Request, context: RouteContext) {
  const { id } = await context.params;

  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid product ID" }, { status: 400 });
  }

  try {
    const body = await request.json();
    const parsed = updateProductSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from("products")
      .update({
        ...parsed.data,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select()
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: "Product not found or update failed", details: error?.message },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { product: withStockStatus(data) },
      { status: 200 }
    );
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
}

// DELETE /api/products/[id] - Delete a product
export async function DELETE(_request: Request, context: RouteContext) {
  const { id } = await context.params;

  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid product ID" }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("products")
    .delete()
    .eq("id", id)
    .select()
    .single();

  if (error || !data) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  return NextResponse.json(
    { message: "Product deleted", product: data },
    { status: 200 }
  );
}