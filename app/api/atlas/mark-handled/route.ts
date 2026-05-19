import { NextResponse } from "next/server";
import { markHandled } from "@/lib/atlas/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function toAtlasId(id: string): string {
  return id.startsWith("atlas-") ? id.slice("atlas-".length) : id;
}

// Mark a handed-off lead as handled — clears it from the handoff queue.
export async function POST(req: Request) {
  let body: { leadId?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid JSON" }, { status: 400 });
  }
  if (!body.leadId) return NextResponse.json({ ok: false, error: "leadId required" }, { status: 400 });
  try {
    const r = await markHandled(toAtlasId(body.leadId));
    return NextResponse.json({ ok: true, result: r });
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 502 });
  }
}
