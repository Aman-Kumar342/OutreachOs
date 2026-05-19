import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Stamp atlasLeadId onto a qualified candidate after it's promoted into the Atlas pipeline,
// so the "in pipeline" badge shows and it can't be double-promoted. Writes the OutreachOS-owned
// app_state['lead-tiers'] doc directly (the source of truth getLeadTiers reads).
export async function POST(req: Request) {
  let body: { candidateId?: string; atlasLeadId?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid JSON" }, { status: 400 });
  }
  const { candidateId, atlasLeadId } = body;
  if (!candidateId || !atlasLeadId) {
    return NextResponse.json({ ok: false, error: "candidateId + atlasLeadId required" }, { status: 400 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return NextResponse.json({ ok: false, error: "Supabase not configured" }, { status: 500 });

  try {
    const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await admin.from("app_state").select("data").eq("key", "lead-tiers").maybeSingle();
    if (error) throw new Error(error.message);
    const doc = (data?.data ?? { tiers: { A: {}, B: {}, C: {} } }) as any;
    doc.tiers ??= { A: {}, B: {}, C: {} };

    let found = false;
    for (const t of ["A", "B", "C"]) {
      const entry = doc.tiers[t]?.[candidateId];
      if (entry) {
        entry.atlasLeadId = atlasLeadId;
        entry.status = "active";
        entry.updatedAt = new Date().toISOString();
        found = true;
        break;
      }
    }
    if (!found) return NextResponse.json({ ok: false, error: "candidate not in tier store" }, { status: 404 });

    const { error: upErr } = await admin.from("app_state").upsert({ key: "lead-tiers", data: doc }, { onConflict: "key" });
    if (upErr) throw new Error(upErr.message);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.warn("[leads/tiers/mark-promoted]", (e as Error).message);
    return NextResponse.json({ ok: false, error: "Failed to update tier store." }, { status: 502 });
  }
}
