import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { spawn } from "node:child_process";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

// Manual "Refresh drafts": scrape (last 7 days) -> analyze -> generate 14 Twitter
// drafts. Resilient if the live scrape is unavailable.
function runRefresh(): Promise<{ code: number; tail: string }> {
  return new Promise((resolve) => {
    // shell:true wraps in cmd.exe so the child node gets a console (avoids Windows
    // 0xC0000142 when the dev server was started headless). Env inherited from Next.
    const child = spawn(`"${process.execPath}" scripts/twitter_refresh.mjs`, {
      cwd: process.cwd(),
      env: process.env,
      shell: true,
      windowsHide: true,
    });
    let buf = "";
    const cap = (d: Buffer) => { buf = (buf + d.toString()).slice(-2000); };
    child.stdout.on("data", cap);
    child.stderr.on("data", cap);
    child.on("close", (code) => resolve({ code: code ?? 1, tail: buf }));
    child.on("error", (e) => resolve({ code: 1, tail: String(e) }));
  });
}

export async function POST() {
  const { code, tail } = await runRefresh();
  if (code !== 0) {
    return NextResponse.json({ ok: false, error: tail || "refresh failed" }, { status: 500 });
  }
  revalidatePath("/twitter");
  return NextResponse.json({ ok: true, message: "14 Twitter drafts refreshed for the week." });
}
