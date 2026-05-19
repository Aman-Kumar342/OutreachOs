import { NextResponse } from "next/server";
import { registerLinkedinAccount } from "@/lib/atlas/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Register the logged-in LinkedIn identity as the active sending account. No body needed — Atlas
// derives the identity from the live session via whoami.
export async function POST() {
  try {
    const result = await registerLinkedinAccount();
    return NextResponse.json({ ok: true, result });
  } catch (e) {
    console.warn("[atlas/linkedin/accounts]", (e as Error).message);
    return NextResponse.json({ ok: false, error: (e as Error).message || "Atlas request failed." }, { status: 502 });
  }
}
