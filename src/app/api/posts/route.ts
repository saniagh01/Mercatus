import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

const PLATFORMS = ["instagram", "facebook", "google_business", "website"];
const STATUSES = ["draft", "scheduled", "published"];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function invalid(message: string) {
  return NextResponse.json({ error: message }, { status: 400 });
}

function validDay(day: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day.startsWith("0000")) return false;
  const date = new Date(day + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === day;
}

// Example: /api/posts?platform=instagram&status=draft&page=1&limit=5
export async function GET(request: Request) {
  const { searchParams: params } = new URL(request.url);

  // Keep the original array response for screens that call /api/posts directly.
  if (!params.toString()) {
    const { data, error } = await supabase
      .from("posts")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: "Could not load posts" }, { status: 500 });
    }
    return NextResponse.json(data);
  }

  const businessId = params.get("business_id");
  const productId = params.get("product_id");
  const platform = params.get("platform");
  const status = params.get("status");
  const from = params.get("from");
  const to = params.get("to");
  const pageText = params.get("page") ?? "1";
  const limitText = params.get("limit") ?? "20";

  if (platform !== null && !PLATFORMS.includes(platform)) {
    return invalid("platform must be instagram, facebook, google_business or website");
  }
  if (status !== null && !STATUSES.includes(status)) {
    return invalid("status must be draft, scheduled or published");
  }
  if (businessId !== null && !UUID.test(businessId)) {
    return invalid("business_id must be a UUID");
  }
  if (productId !== null && !UUID.test(productId)) {
    return invalid("product_id must be a UUID");
  }
  if ((from !== null && !validDay(from)) || (to !== null && !validDay(to))) {
    return invalid("Use valid dates in YYYY-MM-DD format for from and to");
  }
  if (from && to && from > to) {
    return invalid("from must be on or before to");
  }

  const page = Number(pageText);
  const limit = Number(limitText);
  if (!/^[1-9]\d*$/.test(limitText) || limit > 100) {
    return invalid("limit must be a whole number from 1 to 100");
  }
  if (!/^[1-9]\d*$/.test(pageText) || !Number.isSafeInteger(page * limit)) {
    return invalid("page must be a positive whole number within range");
  }

  let query = supabase.from("posts").select("*", { count: "exact" });
  if (businessId) query = query.eq("business_id", businessId);
  if (productId) query = query.eq("product_id", productId);
  if (platform) query = query.eq("platform", platform);
  if (status) query = query.eq("status", status);

  // Calendar days use India Standard Time. Include the entire final day.
  if (from) {
    query = query.gte("scheduled_at", from + "T00:00:00+05:30");
  }
  if (to) {
    const nextMidnight = Date.parse(to + "T00:00:00+05:30") + 86_400_000;
    query = query.lt("scheduled_at", new Date(nextMidnight).toISOString());
  }

  // Supabase includes both range endpoints. Use id to break timestamp ties.
  const start = (page - 1) * limit;
  const { data, error, count } = await query
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(start, start + limit - 1);

  if (error) {
    return NextResponse.json({ error: "Could not load posts" }, { status: 500 });
  }
  return NextResponse.json({ data: data ?? [], page, limit, total: count ?? 0 });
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
