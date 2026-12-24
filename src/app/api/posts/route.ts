import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

const PLATFORMS = ["instagram", "facebook", "google_business", "website"];
const STATUSES = ["draft", "scheduled", "published"];

export async function GET() {
  const { data, error } = await supabase
    .from("posts")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}

export async function POST(request: Request) {
  const body = await request.json();
  const {
    business_id,
    product_id,
    platform,
    caption,
    image_url,
    status = "draft",
    scheduled_at,
  } = body;

  if (!business_id || !platform || !caption) {
    return NextResponse.json(
      { error: "business_id, platform and caption are required" },
      { status: 400 }
    );
  }

  if (!PLATFORMS.includes(platform)) {
    return NextResponse.json(
      { error: "platform must be instagram, facebook, google_business or website" },
      { status: 400 }
    );
  }

  if (!STATUSES.includes(status)) {
    return NextResponse.json(
      { error: "status must be draft, scheduled or published" },
      { status: 400 }
    );
  }

  if (status === "scheduled" && !scheduled_at) {
    return NextResponse.json(
      { error: "scheduled_at is required when status is scheduled" },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from("posts")
    .insert({ business_id, product_id, platform, caption, image_url, status, scheduled_at })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data, { status: 201 });
}