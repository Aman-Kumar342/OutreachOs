import { NextResponse } from "next/server";
import { editDraft } from "@/lib/atlas/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Edit a draft's subject/body before it's approved/sent.
export async function POST(req: Request) {
  let body: { draftId?: string; subject?: string; body?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid JSON" }, { status: 400 });
  }
  if (!body.draftId) return NextResponse.json({ ok: false, error: "draftId required" }, { status: 400 });
  try {
    await editDraft(body.draftId, { subject: body.subject, body: body.body });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 502 });
  }
}
