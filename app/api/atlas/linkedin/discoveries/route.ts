import { NextResponse } from "next/server";
import { linkedinDiscoveries } from "@/lib/atlas/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// LinkedIn Studio's persistent list of discovered people.
export async function GET() {
  try {
    const result = await linkedinDiscoveries();
    return NextResponse.json({ ok: true, result });
  } catch (e) {
    console.warn("[atlas/linkedin/discoveries]", (e as Error).message);
    return NextResponse.json({ ok: false, error: (e as Error).message || "Atlas request failed." }, { status: 502 });
  }
}
