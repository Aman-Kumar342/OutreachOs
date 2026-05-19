import { NextResponse } from "next/server";
import { updateDraft } from "@/lib/x-drafts";

// Toggle an X draft's approval. Approving records intent that the human has
// verified the claim is true and OK to post. Posting itself is copy-only until
// an X API integration is added; this only flips status in state/x-drafts.json.
export async function POST(req: Request) {
  let body: { draftId?: string; approved?: boolean };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid JSON" }, { status: 400 });
  }
  const { draftId, approved } = body;
  if (!draftId) return NextResponse.json({ error: "draftId required" }, { status: 400 });

  const patch = approved
    ? { status: "approved", approvedAt: new Date().toISOString() }
    : { status: "draft", approvedAt: undefined };
  const draft = updateDraft(draftId, patch);
  if (!draft) return NextResponse.json({ error: "draft not found" }, { status: 404 });
  return NextResponse.json({ draft });
}
