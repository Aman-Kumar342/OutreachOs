import { NextResponse } from "next/server";
import { publishPost } from "@/lib/linkedin";
import { updateDraft, readDrafts } from "@/lib/linkedin-drafts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Publishes an APPROVED draft to LinkedIn, then stamps the result back into
// state. Refuses anything not explicitly approved (the gate).
export async function POST(req: Request) {
  const { draftId } = await req.json().catch(() => ({}));
  if (!draftId) return NextResponse.json({ error: "draftId required" }, { status: 400 });

  const draft = readDrafts().drafts.find((d) => d.id === draftId);
  if (!draft) return NextResponse.json({ error: "draft not found" }, { status: 404 });
  if (draft.status !== "approved") return NextResponse.json({ error: "draft is not approved" }, { status: 403 });
  if (draft.postedAt) return NextResponse.json({ error: "already posted", postUrl: draft.postUrl }, { status: 409 });

  const result = await publishPost(draft.body);
  if (!result.ok) return NextResponse.json({ error: result.error, status: result.status }, { status: 502 });

  const updated = await updateDraft(draftId, {
    status: "posted",
    postedAt: new Date().toISOString(),
    postUrn: result.postUrn,
    postUrl: result.postUrl,
  });
  return NextResponse.json({ ok: true, draft: updated });
}
