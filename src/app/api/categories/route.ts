import { NextResponse } from "next/server";
import { supabase } from "../../../lib/products/db";
import { createCategorySchema } from "../../../lib/validations/categories";

// GET /api/categories - List all categories
export async function GET() {
  const { data, error } = await supabase
    .from("categories")
    .select("*")
    .order("name", { ascending: true });

  if (error) {
    return NextResponse.json(
      { error: "Failed to fetch categories", details: error.message },
      { status: 500 }
    );
  }

  return NextResponse.json({ categories: data ?? [] }, { status: 200 });
}

// POST /api/categories - Create a new category
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = createCategorySchema.safeParse(body);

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
      .from("categories")
      .insert([parsed.data])
      .select()
      .single();

    if (error) {
      return NextResponse.json(
        { error: "Failed to create category", details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ category: data }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
}