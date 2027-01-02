import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

type Context = { params: Promise<{ id: string }> };

const REPLY_STATUSES = ["draft", "sent"];

export async function GET(_request: Request, { params }: Context) {
  const { id } = await params;
  const reviewId = Number(id);

  if (!Number.isInteger(reviewId)) {
    return NextResponse.json({ error: "review id must be a number" }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("review_replies")
    .select("*")
    .eq("review_id", reviewId)
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}

export async function POST(request: Request, { params }: Context) {
  const { id } = await params;
  const reviewId = Number(id);

  if (!Number.isInteger(reviewId)) {
    return NextResponse.json({ error: "review id must be a number" }, { status: 400 });
  }

  const body = await request.json();
  const { reply_text, is_ai_generated = false, status = "draft" } = body;

  if (!reply_text) {
    return NextResponse.json({ error: "reply_text is required" }, { status: 400 });
  }

  if (!REPLY_STATUSES.includes(status)) {
    return NextResponse.json({ error: "status must be draft or sent" }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("review_replies")
    .insert({ review_id: reviewId, reply_text, is_ai_generated, status })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data, { status: 201 });
}