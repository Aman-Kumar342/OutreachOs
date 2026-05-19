import { NextResponse } from "next/server";
import { linkedinPipeline } from "@/lib/atlas/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await linkedinPipeline();
    return NextResponse.json({ ok: true, data });
  } catch (e) {
    console.warn("[atlas/linkedin/pipeline]", (e as Error).message);
    return NextResponse.json({ ok: false, error: "Atlas request failed." }, { status: 502 });
  }
}
