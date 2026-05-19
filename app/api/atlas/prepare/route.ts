import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// DISABLED: this used to trigger Atlas's DeepSeek/NVIDIA drafter. Drafting is now Claude Code's job
// (no LLM in Atlas) — ask Claude Code in a session to draft, or run the `generate-leads` skill, which
// writes drafts via scripts/write_lead_draft.mjs. We return a clear message instead of firing DeepSeek.
export async function POST() {
  return NextResponse.json({
    ok: false,
    error: "Auto-drafting is off. Ask Claude Code to draft these leads (it writes the copy, no DeepSeek) — or run the generate-leads skill.",
  }, { status: 409 });
}
