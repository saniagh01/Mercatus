import { NextResponse } from "next/server";
import { supabase } from "../../../lib/products/db";
import { createProductSchema } from "../../../lib/validations/products";
import { withStockStatus } from "../../../lib/products/stock";
import { getProductImageUrl } from "../../../lib/products/storage";

// GET /api/products - List products with optional search, category_id, and stock_status filters
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search")?.trim();
  const categoryId = searchParams.get("category_id")?.trim();
  const stockStatus = searchParams.get("stock_status")?.trim();

  let query = supabase
    .from("products")
    .select("*")
    .order("created_at", { ascending: false });

  if (search) {
    query = query.ilike("name", `%${search}%`);
  }

  if (categoryId) {
    query = query.eq("category_id", categoryId);
  }

  const { data, error } = await query;

  if (error) {
    return NextResponse.json(
      { error: "Failed to fetch products", details: error.message },
      { status: 500 }
    );
  }

  let products = (data ?? []).map((product) => ({
    ...withStockStatus(product),
    image_url: getProductImageUrl(product.image_path),
  }));

  if (stockStatus) {
    products = products.filter((p) => p.stock_status === stockStatus);
  }

  return NextResponse.json({ products }, { status: 200 });
}

// POST /api/products - Create a new product
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = createProductSchema.safeParse(body);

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
      .insert([parsed.data])
      .select()
      .single();

    if (error) {
      return NextResponse.json(
        { error: "Failed to create product", details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        product: {
          ...withStockStatus(data),
          image_url: getProductImageUrl(data.image_path),
        },
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
}