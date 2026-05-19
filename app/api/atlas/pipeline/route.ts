import { NextResponse } from "next/server";
import { getPipeline, atlasConfigured } from "@/lib/atlas/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Full outreach pipeline (leads with drafts) for the review section.
export async function GET() {
  const cfg = atlasConfigured();
  if (!cfg.ok) {
    return NextResponse.json({ ok: false, error: `Atlas not configured: ${cfg.missing.join(", ")}` }, { status: 400 });
  }
  try {
    const pipeline = await getPipeline();
    return NextResponse.json({ ok: true, pipeline });
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 502 });
  }
}
