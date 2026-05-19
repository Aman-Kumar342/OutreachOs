import { NextResponse } from "next/server";
import { linkedinEligibleLeads } from "@/lib/atlas/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Leads with a LinkedIn handle, eligible to start outreach (not already in an active sequence).
export async function GET() {
  try {
    const result = await linkedinEligibleLeads();
    return NextResponse.json({ ok: true, result });
  } catch (e) {
    console.warn("[atlas/linkedin/leads]", (e as Error).message);
    return NextResponse.json({ ok: false, error: (e as Error).message || "Atlas request failed." }, { status: 502 });
  }
}
