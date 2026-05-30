// Write Claude-authored COLD EMAIL drafts into Atlas's `outreach_drafts` table, so they show up
// send-ready in Mail Studio → Outbox (gap → offer → draft → Approve & send).
//
// This is the Claude-Code drafter — NO DeepSeek. YOU (Claude) write the copy; this script just
// persists it. Used by the `generate-leads` skill (stage 7) or when you ask "draft cold emails for
// these leads". The lead must already exist in the `leads` table (promote it first — stage 4).
//
//   node --env-file=.env.local scripts/write_lead_draft.mjs '<draft-json | array>'
//
// Each item is either a one-step opener or a full sequence:
//   { "leadId": "<atlas lead uuid>", "subject": "...", "body": "..." }
//   { "leadId": "<uuid>", "steps": [ { "step": 1, "subject": "...", "body": "..." }, { "step": 2, ... } ] }
//
// Re-running REPLACES the lead's existing email drafts (idempotent).

import { createClient } from "@supabase/supabase-js";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!URL || !KEY) { console.error("Missing NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY in .env.local"); process.exit(1); }

const arg = process.argv[2];
if (!arg) { console.error("usage: write_lead_draft.mjs '<draft-json | array>'"); process.exit(1); }
let incoming;
try { incoming = JSON.parse(arg); } catch (e) { console.error("invalid JSON:", e.message); process.exit(1); }
const items = Array.isArray(incoming) ? incoming : [incoming];

const sb = createClient(URL, KEY, { auth: { persistSession: false } });

let totalDrafts = 0;
for (const it of items) {
  if (!it?.leadId) { console.warn("skipping item with no leadId"); continue; }
  const { data: lead, error: le } = await sb
    .from("leads").select("id, organization_id, tier").eq("id", it.leadId).limit(1).maybeSingle();
  if (le) { console.error(`lookup failed for ${it.leadId}: ${le.message}`); continue; }
  if (!lead) { console.warn(`lead ${it.leadId} not found — promote it into the leads table first (stage 4)`); continue; }

  const steps = (Array.isArray(it.steps) && it.steps.length)
    ? it.steps
    : [{ step: 1, subject: it.subject, body: it.body }];
  const rows = steps
    .filter((s) => (s?.body || "").trim())
    .map((s, i) => ({
      organization_id: lead.organization_id,
      lead_id: lead.id,
      tier: lead.tier,
      channel: "email",
      step: s.step ?? i + 1,
      subject: s.subject ?? null,
      body: s.body,
      status: "pending",   // shows in the Outbox; "Approve & send" promotes + sends it
      variant: "claude",   // marks it as Claude-written (vs the disabled DeepSeek drafter)
    }));

  // Replace this lead's existing EMAIL drafts (leave LinkedIn drafts untouched).
  await sb.from("outreach_drafts").delete().eq("lead_id", lead.id).eq("channel", "email");
  if (rows.length) {
    const { error } = await sb.from("outreach_drafts").insert(rows);
    if (error) { console.error(`insert failed for lead ${lead.id}: ${error.message}`); continue; }
  }
  totalDrafts += rows.length;
  console.log(`lead ${lead.id} (${lead.tier}): ${rows.length} email draft(s)`);
}
console.log(`done — wrote ${totalDrafts} email draft(s) across ${items.length} lead(s). They're now in Mail Studio → Outbox.`);
