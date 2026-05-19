import { NextResponse } from "next/server";
import { updateAutoReplyRule, removeAutoReplyRule, type AutoReplyRuleInput } from "@/lib/atlas/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  let body: AutoReplyRuleInput;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid JSON" }, { status: 400 });
  }
  try {
    const r = await updateAutoReplyRule(params.id, body);
    return NextResponse.json({ ok: true, result: r });
  } catch (e) {
    console.warn("[atlas/auto-reply-rules/:id]", (e as Error).message);
    return NextResponse.json({ ok: false, error: "Atlas request failed." }, { status: 502 });
  }
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  try {
    const r = await removeAutoReplyRule(params.id);
    return NextResponse.json({ ok: true, result: r });
  } catch (e) {
    console.warn("[atlas/auto-reply-rules/:id]", (e as Error).message);
    return NextResponse.json({ ok: false, error: "Atlas request failed." }, { status: 502 });
  }
}
