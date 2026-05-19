import { NextResponse } from "next/server";
import { promoteLinkedinDiscovery } from "@/lib/atlas/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  let body: { handle?: string };
  try { body = await req.json(); } catch { return NextResponse.json({ ok: false, error: "invalid JSON" }, { status: 400 }); }
  if (!body.handle) return NextResponse.json({ ok: false, error: "handle required" }, { status: 400 });
  try {
    const result = await promoteLinkedinDiscovery(body.handle);
    return NextResponse.json({ ok: true, result });
  } catch (e) {
    console.warn("[atlas/linkedin/discoveries/promote]", (e as Error).message);
    return NextResponse.json({ ok: false, error: (e as Error).message || "Atlas request failed." }, { status: 502 });
  }
}
