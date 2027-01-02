import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

type Context = { params: Promise<{ id: string }> };

const PLATFORMS = ["instagram", "facebook", "google_business", "website"];
const STATUSES = ["draft", "scheduled", "published"];
const EDITABLE = ["product_id", "platform", "caption", "image_url", "status", "scheduled_at"];

export async function GET(_request: Request, { params }: Context) {
  const { id } = await params;

  const { data, error } = await supabase
    .from("posts")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: "Post not found" }, { status: 404 });
  }

  return NextResponse.json(data);
}

export async function PATCH(request: Request, { params }: Context) {
  const { id } = await params;
  const body = await request.json();

  const updates: Record<string, unknown> = Object.fromEntries(
    Object.entries(body).filter(([key]) => EDITABLE.includes(key))
  );

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "Nothing to update" }, { status: 400 });
  }

  if (updates.platform && !PLATFORMS.includes(String(updates.platform))) {
    return NextResponse.json(
      { error: "platform must be instagram, facebook, google_business or website" },
      { status: 400 }
    );
  }

  if (updates.status && !STATUSES.includes(String(updates.status))) {
    return NextResponse.json(
      { error: "status must be draft, scheduled or published" },
      { status: 400 }
    );
  }

  if (updates.scheduled_at && Number.isNaN(Date.parse(String(updates.scheduled_at)))) {
    return NextResponse.json({ error: "scheduled_at is not a valid date" }, { status: 400 });
  }

  if (updates.status === "scheduled") {
    if (!updates.scheduled_at) {
      return NextResponse.json(
        { error: "scheduled_at is required when status is scheduled" },
        { status: 400 }
      );
    }
    if (new Date(String(updates.scheduled_at)) <= new Date()) {
      return NextResponse.json(
        { error: "scheduled_at must be in the future" },
        { status: 400 }
      );
    }
  }

  const { data, error } = await supabase
    .from("posts")
    .update(updates)
    .eq("id", id)
    .select()
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: "Post not found" }, { status: 404 });
  }

  return NextResponse.json(data);
}

export async function DELETE(_request: Request, { params }: Context) {
  const { id } = await params;

  const { data, error } = await supabase
    .from("posts")
    .delete()
    .eq("id", id)
    .select()
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: "Post not found" }, { status: 404 });
  }

  return NextResponse.json({ message: "Post deleted" });
}