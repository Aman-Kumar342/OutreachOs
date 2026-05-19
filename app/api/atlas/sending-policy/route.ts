import { NextResponse } from "next/server";
import { getSendingPolicy, updateSendingPolicy, type OutreachPolicy } from "@/lib/atlas/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await getSendingPolicy();
    return NextResponse.json({ ok: true, data });
  } catch (e) {
    console.warn("[atlas/sending-policy]", (e as Error).message);
    return NextResponse.json({ ok: false, error: "Atlas request failed." }, { status: 502 });
  }
}

export async function PATCH(req: Request) {
  let body: Partial<OutreachPolicy>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid JSON" }, { status: 400 });
  }
  try {
    const r = await updateSendingPolicy(body);
    return NextResponse.json({ ok: true, result: r });
  } catch (e) {
    console.warn("[atlas/sending-policy]", (e as Error).message);
    return NextResponse.json({ ok: false, error: "Atlas request failed." }, { status: 502 });
  }
}
