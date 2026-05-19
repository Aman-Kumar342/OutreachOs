import { NextResponse } from "next/server";
import { addSmtpMailbox, type SmtpMailbox } from "@/lib/atlas/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Register a Smartlead/SMTP mailbox as an Atlas sending account. Atlas verifies
// the SMTP connection before saving and rejects bad creds.
export async function POST(req: Request) {
  let body: Partial<SmtpMailbox>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid JSON" }, { status: 400 });
  }
  if (!body.fromEmail || !body.host || !body.user || !body.pass || !body.port) {
    return NextResponse.json({ ok: false, error: "fromEmail, host, port, user, pass are required" }, { status: 400 });
  }
  try {
    await addSmtpMailbox(body as SmtpMailbox);
    return NextResponse.json({ ok: true });
  } catch (e) {
    // Generic message — don't echo Atlas/SMTP internals (acts as a creds/host oracle).
    // Log the detail server-side only.
    console.warn(`[add-mailbox] failed: ${(e as Error).message}`);
    return NextResponse.json(
      { ok: false, error: "Could not add the mailbox. Check the SMTP host, port, and password." },
      { status: 502 },
    );
  }
}
