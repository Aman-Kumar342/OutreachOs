import { NextResponse } from "next/server";
import { promoteLeads, type PromoteCandidate } from "@/lib/atlas/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Promote qualified candidates into real Atlas leads.
export async function POST(req: Request) {
  let body: { candidates?: PromoteCandidate[] };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid JSON" }, { status: 400 });
  }
  const candidates = body.candidates ?? [];
  if (candidates.length === 0) return NextResponse.json({ ok: false, error: "candidates required" }, { status: 400 });
  try {
    const result = await promoteLeads(candidates);
    return NextResponse.json({ ok: true, result });
  } catch (e) {
    console.warn("[atlas/promote]", (e as Error).message);
    return NextResponse.json({ ok: false, error: "Atlas request failed." }, { status: 502 });
  }
}
