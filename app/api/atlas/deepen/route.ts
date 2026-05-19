import { NextResponse } from "next/server";
import { deepenLead } from "@/lib/atlas/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Enrich a promoted lead (find decision-maker contact + email).
export async function POST(req: Request) {
  let body: { leadId?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid JSON" }, { status: 400 });
  }
  if (!body.leadId) return NextResponse.json({ ok: false, error: "leadId required" }, { status: 400 });
  try {
    const result = await deepenLead(body.leadId);
    return NextResponse.json({ ok: true, result });
  } catch (e) {
    console.warn("[atlas/deepen]", (e as Error).message);
    return NextResponse.json({ ok: false, error: "Atlas request failed." }, { status: 502 });
  }
}
