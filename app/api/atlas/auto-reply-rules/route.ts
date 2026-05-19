import { NextResponse } from "next/server";
import { listAutoReplyRules, addAutoReplyRule, type AutoReplyRuleInput } from "@/lib/atlas/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await listAutoReplyRules();
    return NextResponse.json({ ok: true, data });
  } catch (e) {
    console.warn("[atlas/auto-reply-rules]", (e as Error).message);
    return NextResponse.json({ ok: false, error: "Atlas request failed." }, { status: 502 });
  }
}

export async function POST(req: Request) {
  let body: AutoReplyRuleInput;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid JSON" }, { status: 400 });
  }
  if (!body.action) return NextResponse.json({ ok: false, error: "action required" }, { status: 400 });
  try {
    const r = await addAutoReplyRule(body);
    return NextResponse.json({ ok: true, result: r });
  } catch (e) {
    console.warn("[atlas/auto-reply-rules]", (e as Error).message);
    return NextResponse.json({ ok: false, error: "Atlas request failed." }, { status: 502 });
  }
}
