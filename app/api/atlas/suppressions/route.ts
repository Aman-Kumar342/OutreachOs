import { NextResponse } from "next/server";
import { listSuppressions, addSuppression } from "@/lib/atlas/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// List suppressed emails/domains.
export async function GET() {
  try {
    const data = await listSuppressions();
    return NextResponse.json({ ok: true, data });
  } catch (e) {
    console.warn("[atlas/suppressions]", (e as Error).message);
    return NextResponse.json({ ok: false, error: "Atlas request failed." }, { status: 502 });
  }
}

// Suppress an email or domain.
export async function POST(req: Request) {
  let body: { value?: string; kind?: "email" | "domain"; reason?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid JSON" }, { status: 400 });
  }
  const value = (body.value ?? "").trim();
  if (!value) return NextResponse.json({ ok: false, error: "value required" }, { status: 400 });
  try {
    const r = await addSuppression(value, body.kind, body.reason);
    return NextResponse.json({ ok: true, result: r });
  } catch (e) {
    console.warn("[atlas/suppressions]", (e as Error).message);
    return NextResponse.json({ ok: false, error: "Atlas request failed." }, { status: 502 });
  }
}
