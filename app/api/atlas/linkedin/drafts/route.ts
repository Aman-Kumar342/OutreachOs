import { NextResponse } from "next/server";
import { setLinkedinDrafts, getLinkedinDrafts } from "@/lib/atlas/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const leadId = new URL(req.url).searchParams.get("leadId");
  if (!leadId) return NextResponse.json({ ok: false, error: "leadId required" }, { status: 400 });
  try {
    const result = await getLinkedinDrafts(leadId);
    return NextResponse.json({ ok: true, result });
  } catch (e) {
    console.warn("[atlas/linkedin/drafts GET]", (e as Error).message);
    return NextResponse.json({ ok: false, error: (e as Error).message || "Atlas request failed." }, { status: 502 });
  }
}

export async function POST(req: Request) {
  let body: { leadId?: string; messages?: Array<{ step?: number; body: string }> };
  try { body = await req.json(); } catch { return NextResponse.json({ ok: false, error: "invalid JSON" }, { status: 400 }); }
  if (!body.leadId || !Array.isArray(body.messages)) return NextResponse.json({ ok: false, error: "leadId + messages[] required" }, { status: 400 });
  try {
    const result = await setLinkedinDrafts(body.leadId, body.messages);
    return NextResponse.json({ ok: true, result });
  } catch (e) {
    console.warn("[atlas/linkedin/drafts]", (e as Error).message);
    return NextResponse.json({ ok: false, error: (e as Error).message || "Atlas request failed." }, { status: 502 });
  }
}
