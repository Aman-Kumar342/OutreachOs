import { NextResponse } from "next/server";
import { approveBulk } from "@/lib/atlas/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function toAtlasId(id: string): string {
  return id.startsWith("atlas-") ? id.slice("atlas-".length) : id;
}

// Approve + start sequences for many leads at once (Outbox "Send selected").
export async function POST(req: Request) {
  let body: { leadIds?: string[] };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid JSON" }, { status: 400 });
  }
  const leadIds = (body.leadIds ?? []).map(toAtlasId);
  if (leadIds.length === 0) {
    return NextResponse.json({ ok: false, error: "no leads selected" }, { status: 400 });
  }
  try {
    const r = await approveBulk(leadIds);
    const approved = r?.approved ?? 0;
    const total = r?.total ?? leadIds.length;
    return NextResponse.json({
      ok: true,
      approved,
      total,
      message:
        approved === total
          ? `Sent all ${approved} — sequences started.`
          : `Sent ${approved}/${total}. The rest need a contact email or a connected mailbox.`,
    });
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 502 });
  }
}
