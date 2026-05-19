import { NextResponse } from "next/server";
import { linkedinHealth } from "@/lib/atlas/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// LinkedIn sidecar status (installed? creds? logged in?).
export async function GET() {
  try {
    const data = await linkedinHealth();
    return NextResponse.json({ ok: true, data });
  } catch (e) {
    console.warn("[atlas/linkedin/health]", (e as Error).message);
    return NextResponse.json({ ok: false, error: (e as Error).message || "Atlas request failed." }, { status: 502 });
  }
}
