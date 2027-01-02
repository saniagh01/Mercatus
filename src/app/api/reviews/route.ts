import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

const SENTIMENTS = ["positive", "neutral", "negative"];

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const businessId = searchParams.get("business_id");
  const productId = searchParams.get("product_id");
  const sentiment = searchParams.get("sentiment");
  const rating = searchParams.get("rating");
  const page = Math.max(Number(searchParams.get("page")) || 1, 1);
  const limit = Math.min(Math.max(Number(searchParams.get("limit")) || 20, 1), 100);

  if (sentiment && !SENTIMENTS.includes(sentiment)) {
    return NextResponse.json(
      { error: "sentiment must be positive, neutral or negative" },
      { status: 400 }
    );
  }

  if (rating && (!Number.isInteger(Number(rating)) || Number(rating) < 1 || Number(rating) > 5)) {
    return NextResponse.json({ error: "rating must be 1 to 5" }, { status: 400 });
  }

  let query = supabase
    .from("reviews")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * limit, page * limit - 1);

  if (businessId) query = query.eq("business_id", businessId);
  if (productId) query = query.eq("product_id", productId);
  if (sentiment) query = query.eq("sentiment", sentiment);
  if (rating) query = query.eq("rating", Number(rating));

  const { data, error, count } = await query;

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ data, page, limit, total: count ?? 0 });
}

export async function POST(request: Request) {
  const body = await request.json();
  const { business_id, product_id, reviewer_name, rating, review_text } = body;

  if (!business_id || !reviewer_name || !review_text || !rating) {
    return NextResponse.json(
      { error: "business_id, reviewer_name, rating and review_text are required" },
      { status: 400 }
    );
  }

  if (rating < 1 || rating > 5) {
    return NextResponse.json(
      { error: "rating must be between 1 and 5" },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from("reviews")
    .insert({ business_id, product_id, reviewer_name, rating, review_text })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data, { status: 201 });
}