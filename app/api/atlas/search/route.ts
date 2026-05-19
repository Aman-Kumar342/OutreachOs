import { NextResponse } from "next/server";
import { discover, type DiscoverInput } from "@/lib/atlas/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Start a lead search in Atlas from the OutreachOS UI. Atlas runs discovery
// asynchronously (scrape → judge fit → score → enrich) and writes results to
// the shared Supabase; run "Sync from Atlas" after to pull them in.
export async function POST(req: Request) {
  let body: { query?: string; tiers?: DiscoverInput["tiers"]; countries?: string[]; source?: DiscoverInput["source"] };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid JSON" }, { status: 400 });
  }

  const tiers = body.tiers?.length ? body.tiers : (["A", "B", "C", "D"] as DiscoverInput["tiers"]);
  if (!body.query?.trim()) {
    return NextResponse.json({ ok: false, error: "query is required" }, { status: 400 });
  }

  try {
    const result = await discover({
      tiers,
      query: body.query.trim(),
      countries: body.countries,
      source: body.source,
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 502 });
  }
}
