import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

type Context = { params: Promise<{ id: string }> };

const SENTIMENTS = ["positive", "neutral", "negative"];

function parseId(id: string) {
  const n = Number(id);
  return Number.isInteger(n) ? n : null;
}

export async function GET(_request: Request, { params }: Context) {
  const reviewId = parseId((await params).id);
  if (reviewId === null) {
    return NextResponse.json({ error: "review id must be a number" }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("reviews")
    .select("*")
    .eq("id", reviewId)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: "Review not found" }, { status: 404 });
  }

  return NextResponse.json(data);
}

export async function PATCH(request: Request, { params }: Context) {
  const reviewId = parseId((await params).id);
  if (reviewId === null) {
    return NextResponse.json({ error: "review id must be a number" }, { status: 400 });
  }

  const { sentiment } = await request.json();

  if (!SENTIMENTS.includes(sentiment)) {
    return NextResponse.json(
      { error: "sentiment must be positive, neutral or negative" },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from("reviews")
    .update({ sentiment })
    .eq("id", reviewId)
    .select()
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: "Review not found" }, { status: 404 });
  }

  return NextResponse.json(data);
}

export async function DELETE(_request: Request, { params }: Context) {
  const reviewId = parseId((await params).id);
  if (reviewId === null) {
    return NextResponse.json({ error: "review id must be a number" }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("reviews")
    .delete()
    .eq("id", reviewId)
    .select()
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: "Review not found" }, { status: 404 });
  }

  return NextResponse.json({ message: "Review deleted" });
}