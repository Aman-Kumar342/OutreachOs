// Atlas → OutreachOS lead sync (the loose-coupling bridge).
//
// Atlas (the always-on sourcing+sending engine) writes its leads into the
// SHARED Supabase across relational tables (leads / companies / contacts /
// lead_scores). OutreachOS reads a flat JSON array from the `app_state` row
// keyed "leads". This module reads Atlas's tables with the SERVICE-ROLE key
// (required — Atlas's tables have RLS the anon key can't read), flattens each
// lead into the OutreachOS `Lead` shape, and upserts the array into app_state.
//
// One-way and read-only on Atlas's side: we never write Atlas's tables, only
// our own app_state. Shared by scripts/atlas_sync.mjs (CLI) and
// app/api/atlas/sync/route.ts (UI button) so the transform lives in one place.

import { createClient } from "@supabase/supabase-js";
import ws from "ws";

// supabase-js v2 builds a realtime client that references a global WebSocket;
// Node has none natively, so polyfill before createClient runs.
if (typeof globalThis.WebSocket === "undefined") {
  globalThis.WebSocket = ws;
}

// ---- transform decisions (confirmed defaults; tweak here) -------------------

// Atlas `tier` is a company-SIZE band (A=enterprise … D=no website).
// OutreachOS `buyerTier` is a T1–T4 SEGMENT. Straight ordinal map.
const TIER_MAP = { A: "T1", B: "T2", C: "T3", D: "T4" };

// Atlas pipeline_stage → OutreachOS free-text stage label.
const STAGE_MAP = {
  lead_found: "New",
  qualified: "Qualified",
  contacted: "Contacted",
  interested: "Interested",
  meeting_booked: "Meeting",
  proposal_sent: "Proposal",
  won: "Won",
  lost: "Lost",
};

// Readiness (Hot/Warm/Cold) from Atlas priority_score (0–100).
function readinessFromScore(score) {
  if (score >= 70) return "Hot";
  if (score >= 40) return "Warm";
  return "Cold";
}

// Confidence from overall_score (0–100).
function confidenceFromScore(score) {
  if (score >= 70) return "high";
  if (score >= 40) return "medium";
  return "low";
}

// supabase-js returns numeric/bigint columns as strings — parse safely.
function num(v) {
  const n = typeof v === "string" ? parseFloat(v) : v;
  return Number.isFinite(n) ? n : 0;
}

function budgetBand(monthly) {
  if (!monthly) return "—";
  if (monthly < 4000) return "<$4k/mo";
  if (monthly < 8000) return "$4-8k/mo";
  if (monthly < 16000) return "$8-16k/mo";
  return "$16k+/mo";
}

// top_opportunities is a jsonb array of objects; pull human-readable signals.
function signalsFrom(topOpps) {
  if (!Array.isArray(topOpps)) return [];
  return topOpps
    .map((o) => o?.painPoint || o?.title || o?.recommendedService || o?.name)
    .filter((s) => typeof s === "string" && s.trim().length > 0)
    .slice(0, 5);
}

function firmographics(company) {
  const size = company.employee_range || (company.employee_count ? `${company.employee_count} employees` : "");
  const where = [company.city, company.country].filter(Boolean).join(", ");
  return [size, company.description, where].filter(Boolean).join(" · ") || undefined;
}

/** Transform one joined Atlas record into an OutreachOS Lead. */
export function mapAtlasLead(lead, company, contact) {
  const monthly = Math.round(num(lead.est_monthly_value_cents) / 100);
  const priority = num(lead.priority_score);
  const overall = num(lead.overall_score);
  const asset = lead.suggested_asset && typeof lead.suggested_asset === "object" ? lead.suggested_asset : null;
  const topOpps = lead.top_opportunities;

  return {
    id: `atlas-${lead.id}`,
    company: company?.name ?? "(unknown)",
    contact: contact?.full_name ?? "—",
    title: contact?.title ?? "",
    email: contact?.email ?? undefined,
    discoveryQuery: lead.discovery_query ?? undefined,
    industry: company?.industry ?? "",
    buyerTier: TIER_MAP[lead.tier] ?? "T3",
    readiness: readinessFromScore(priority),
    budgetBand: budgetBand(monthly),
    budgetTier: monthly,
    matchedOffer: asset?.title || (Array.isArray(topOpps) && topOpps[0]?.recommendedService) || "—",
    expectedValue: monthly,
    stage: STAGE_MAP[lead.pipeline_stage] ?? "New",
    signals: signalsFrom(topOpps),
    firmographics: firmographics(company ?? {}),
    technographics: undefined, // populated later from website_audits if needed
    productizable: undefined,
    compliance: {
      region: company?.country ?? "US",
      canEmail: contact?.email_status === "valid" || !!contact?.email,
      requiresOptOut: true,
    },
    lastTouched: lead.last_activity_at ?? lead.updated_at ?? "—",
    needsHumanApproval: true,
    sourceAgent: company?.primary_source ? `atlas:${company.primary_source}` : "atlas",
    confidence: confidenceFromScore(overall),
    createdAt: lead.created_at ?? undefined,
    updatedAt: lead.updated_at ?? undefined,
  };
}

// Read every row of a table (optionally org-scoped), paging past Supabase's
// 1000-row response cap.
async function readAll(admin, table, orgId) {
  const PAGE = 1000;
  const rows = [];
  for (let from = 0; ; from += PAGE) {
    let q = admin.from(table).select("*").range(from, from + PAGE - 1);
    if (orgId) q = q.eq("organization_id", orgId);
    const { data, error } = await q;
    if (error) throw new Error(`read ${table} failed: ${error.message}`);
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE) break;
  }
  return rows;
}

/**
 * Read Atlas leads from the shared Supabase and return them as OutreachOS Leads.
 * Reads each table in full (paged) and joins in-JS — robust against FK-name
 * differences and large datasets (the `.in()` URL-length limit at ~hundreds of ids).
 */
export async function fetchAtlasLeads(admin, orgId) {
  const leads = (await readAll(admin, "leads", orgId)).filter((l) => !l.deleted_at);
  if (!leads.length) return [];

  // Pull companies/contacts for the same scope and index by id.
  const [companyRows, contactRows] = await Promise.all([
    readAll(admin, "companies", orgId),
    readAll(admin, "contacts", orgId),
  ]);
  const companies = new Map(companyRows.map((c) => [c.id, c]));
  const contacts = new Map(contactRows.map((c) => [c.id, c]));

  return leads.map((l) => mapAtlasLead(l, companies.get(l.company_id), contacts.get(l.primary_contact_id)));
}

/**
 * Full sync: read Atlas leads → upsert into app_state["leads"]. Returns the
 * synced lead array + count. Throws on missing config so callers can report it.
 */
export async function runAtlasSync({ url, serviceKey, orgId } = {}) {
  const supaUrl = url || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supaKey = serviceKey || process.env.SUPABASE_SERVICE_ROLE_KEY;
  const org = orgId || process.env.ATLAS_ORG_ID || null; // null = all orgs (single-tenant)

  if (!supaUrl || !supaKey) {
    throw new Error("Supabase not configured: need NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY");
  }

  const admin = createClient(supaUrl, supaKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const leads = await fetchAtlasLeads(admin, org);
  const { error } = await admin.from("app_state").upsert({ key: "leads", data: { leads } }, { onConflict: "key" });
  if (error) throw new Error(`upsert app_state failed: ${error.message}`);

  return { count: leads.length, leads };
}

/**
 * Read the raw, UNJUDGED scout candidates Atlas's scout worker wrote to
 * app_state['lead-candidates']. The Claude Code qualifier reads these, tiers
 * them, and writes app_state['lead-tiers'] via scripts/write_lead_tiers.mjs.
 * Returns { generatedAt, niche, candidates: [...] } (or an empty shape).
 */
export async function readCandidates({ url, serviceKey } = {}) {
  const supaUrl = url || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supaKey = serviceKey || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supaUrl || !supaKey) {
    throw new Error("Supabase not configured: need NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY");
  }
  const admin = createClient(supaUrl, supaKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await admin
    .from("app_state")
    .select("data")
    .eq("key", "lead-candidates")
    .maybeSingle();
  if (error) throw new Error(`read app_state[lead-candidates] failed: ${error.message}`);
  const doc = data?.data ?? {};
  return {
    generatedAt: doc.generatedAt ?? null,
    niche: doc.niche ?? null,
    candidates: Array.isArray(doc.candidates) ? doc.candidates : [],
  };
}
