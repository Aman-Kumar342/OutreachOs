import { NextResponse } from "next/server";
import { removeSuppression } from "@/lib/atlas/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Remove a suppression (re-allow contacting that address/domain).
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  if (!params.id) return NextResponse.json({ ok: false, error: "id required" }, { status: 400 });
  try {
    const r = await removeSuppression(params.id);
    return NextResponse.json({ ok: true, result: r });
  } catch (e) {
    console.warn("[atlas/suppressions/:id]", (e as Error).message);
    return NextResponse.json({ ok: false, error: "Atlas request failed." }, { status: 502 });
  }
}
