import { NextResponse } from "next/server";
import { linkedinScout, type LinkedinScoutInput } from "@/lib/atlas/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Run LinkedIn discovery for a niche → candidates into the qualifier pool.
export async function POST(req: Request) {
  let body: LinkedinScoutInput;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid JSON" }, { status: 400 });
  }
  if (!body?.niche?.trim()) return NextResponse.json({ ok: false, error: "niche required" }, { status: 400 });
  try {
    const result = await linkedinScout(body);
    return NextResponse.json({ ok: true, result });
  } catch (e) {
    console.warn("[atlas/linkedin/scout]", (e as Error).message);
    return NextResponse.json({ ok: false, error: (e as Error).message || "Atlas request failed." }, { status: 502 });
  }
}
