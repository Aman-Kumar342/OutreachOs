import { NextResponse } from "next/server";
import { linkedinPolicy, updateLinkedinPolicy, type LinkedinPolicy } from "@/lib/atlas/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await linkedinPolicy();
    return NextResponse.json({ ok: true, data });
  } catch (e) {
    console.warn("[atlas/linkedin/policy]", (e as Error).message);
    return NextResponse.json({ ok: false, error: "Atlas request failed." }, { status: 502 });
  }
}

export async function PATCH(req: Request) {
  let body: Partial<LinkedinPolicy>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid JSON" }, { status: 400 });
  }
  try {
    const result = await updateLinkedinPolicy(body);
    return NextResponse.json({ ok: true, result });
  } catch (e) {
    console.warn("[atlas/linkedin/policy]", (e as Error).message);
    return NextResponse.json({ ok: false, error: "Atlas request failed." }, { status: 502 });
  }
}
