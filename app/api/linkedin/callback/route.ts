import { NextResponse } from "next/server";
import { exchangeCode } from "@/lib/linkedin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// OAuth redirect target. Verifies CSRF state, exchanges the code for a token,
// resolves identity, stores the token in .secrets, and returns to /linkedin.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const error = url.searchParams.get("error");
  const cookieState = req.headers.get("cookie")?.match(/li_oauth_state=([^;]+)/)?.[1];
  const base = `${url.protocol}//${url.host}`;

  if (error) return NextResponse.redirect(`${base}/linkedin?li=error&reason=${encodeURIComponent(error)}`);
  if (!code) return NextResponse.redirect(`${base}/linkedin?li=error&reason=missing_code`);
  if (!state || !cookieState || state !== cookieState) {
    return NextResponse.redirect(`${base}/linkedin?li=error&reason=state_mismatch`);
  }

  try {
    const tok = await exchangeCode(code);
    return NextResponse.redirect(`${base}/linkedin?li=connected&as=${encodeURIComponent(tok.authorName ?? "you")}`);
  } catch (e) {
    return NextResponse.redirect(`${base}/linkedin?li=error&reason=${encodeURIComponent((e as Error).message.slice(0, 120))}`);
  }
}
