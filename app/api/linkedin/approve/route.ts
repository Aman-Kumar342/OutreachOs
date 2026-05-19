import { NextResponse } from "next/server";
import { updateDraft, readDrafts } from "@/lib/linkedin-drafts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Human approval gate. Flips a draft to approved (or back to draft). This is
// the explicit sign-off that the public claim is verified and OK to post.
export async function POST(req: Request) {
  const { draftId, approved } = await req.json().catch(() => ({}));
  if (!draftId) return NextResponse.json({ error: "draftId required" }, { status: 400 });

  const existing = readDrafts().drafts.find((d) => d.id === draftId);
  if (!existing) return NextResponse.json({ error: "draft not found" }, { status: 404 });
  if (existing.postedAt) return NextResponse.json({ error: "already posted" }, { status: 409 });

  const patch = approved === false
    ? { status: "draft", needsApproval: true, approvedAt: undefined }
    : { status: "approved", needsApproval: false, approvedAt: new Date().toISOString() };

  const draft = await updateDraft(draftId, patch);
  return NextResponse.json({ ok: true, draft });
}
