import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
// @ts-expect-error — plain-JS module shared with the CLI script (typed via sync.d.ts)
import { runAtlasSync } from "@/lib/atlas/sync.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Pull leads from Atlas (shared Supabase) into app_state, then bust the leads
// page cache so they show immediately. Triggered by the "Sync from Atlas" button.
export async function POST() {
  try {
    const { count } = await runAtlasSync();
    revalidatePath("/leads");
    revalidatePath("/");
    return NextResponse.json({ ok: true, count });
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 502 });
  }
}
