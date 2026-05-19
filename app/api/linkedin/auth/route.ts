import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { buildAuthUrl } from "@/lib/linkedin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Starts 3-legged OAuth. Stores a CSRF state in an httpOnly cookie and
// redirects to LinkedIn's consent screen.
export async function GET() {
  const state = randomUUID();
  const url = buildAuthUrl(state);
  if (!url) {
    return NextResponse.json({ error: "LinkedIn not configured. Add .secrets/linkedin.json." }, { status: 400 });
  }
  const res = NextResponse.redirect(url);
  res.cookies.set("li_oauth_state", state, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 600 });
  return res;
}
