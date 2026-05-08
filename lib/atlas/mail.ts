// Mail-Studio data fetchers. Reads Atlas's email + lead + contact tables from
// the shared Supabase using the service-role key (Atlas's RLS otherwise hides
// the rows). Pure read-only; actions hit Atlas's existing API client.

// Mail-Studio data fetchers — server-only. Reads Atlas's emails/leads/contacts
// from the SHARED Supabase using the service-role key. (Never import this from
// a client component; it would expose the service key.)

import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const orgId = process.env.ATLAS_BRIDGE_ORG_ID; // No hardcoded fallback — multi-tenant safety.

let admin: ReturnType<typeof createClient> | null = null;
if (url && serviceKey) {
  admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
}

const INBOX_LIMIT = 500; // most-recent N emails for the dashboard view
const LEADS_LIMIT = 500; // most-recent N active-status leads for the action board

function notConfigured(): string | null {
  if (!admin) return "Supabase not configured (NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY missing)";
  if (!orgId) return "ATLAS_BRIDGE_ORG_ID not configured";
  return null;
}

export type MailEmail = {
  id: string;
  leadId: string | null;
  contactId: string | null;
  channel: string;
  direction: "outbound" | "inbound";
  threadId: string | null;
  subject: string | null;
  body: string | null;
  sentAt: string | null;
  repliedAt: string | null;
  status: string | null;
  sentiment: "positive" | "negative" | "neutral" | "auto_reply" | null;
  intentSummary: string | null;
  createdAt: string;
  // joined
  company: string | null;
  contactName: string | null;
  contactEmail: string | null;
};

export type MailLead = {
  leadId: string;
  company: string;
  contactName: string | null;
  contactEmail: string | null;
  emailStatus: string | null;
  outreachStatus: string | null;
  tier: string;
  domain: string | null;
  lastActivityAt: string | null;
  suggestedAsset: { title?: string } | null;
};

export type MailOverview = {
  configured: boolean;
  error: string | null;
  openConversations: number;
  awaitingReply: number;
  needsYou: number; // positive replies + bounces
  sentLast7Days: number;
  byStatus: Record<string, number>;
};

// Paged read of joined ids (lead/contact/company hydration). `.in()` can carry
// hundreds of ids; we chunk to be safe past ~500.
async function fetchIn<T = Record<string, unknown>>(table: string, column: string, ids: string[]): Promise<T[]> {
  if (!admin || ids.length === 0) return [];
  const CHUNK = 300;
  const out: T[] = [];
  for (let i = 0; i < ids.length; i += CHUNK) {
    const slice = ids.slice(i, i + CHUNK);
    const { data, error } = await admin.from(table).select("*").in(column, slice);
    if (error) throw new Error(`read ${table}: ${error.message}`);
    out.push(...((data ?? []) as T[]));
  }
  return out;
}

/** Most-recent emails for the org with joined company/contact (capped at INBOX_LIMIT for dashboard responsiveness). */
export async function getInbox(): Promise<{ emails: MailEmail[]; error: string | null; truncated: boolean }> {
  const err = notConfigured();
  if (err) return { emails: [], error: err, truncated: false };
  try {
    const { data: emails, error } = await admin!
      .from("emails")
      .select("*")
      .eq("organization_id", orgId!)
      .order("created_at", { ascending: false })
      .limit(INBOX_LIMIT);
    if (error) throw new Error(`read emails: ${error.message}`);
    const rows = (emails ?? []) as Record<string, unknown>[];
    if (!rows.length) return { emails: [], error: null, truncated: false };

    const leadIds = Array.from(new Set(rows.map((e) => e.lead_id as string).filter(Boolean)));
    const contactIds = Array.from(new Set(rows.map((e) => e.contact_id as string).filter(Boolean)));

    const [leadRows, contactRows] = await Promise.all([
      fetchIn<Record<string, unknown>>("leads", "id", leadIds),
      fetchIn<Record<string, unknown>>("contacts", "id", contactIds),
    ]);
    const companyIds = Array.from(new Set(leadRows.map((l) => l.company_id as string).filter(Boolean)));
    const companies = await fetchIn<Record<string, unknown>>("companies", "id", companyIds);
    const companyById = new Map(companies.map((c) => [c.id as string, c.name as string]));
    const leadById = new Map(leadRows.map((l) => [l.id as string, l]));
    const contactById = new Map(contactRows.map((c) => [c.id as string, c]));

    const out: MailEmail[] = rows.map((e) => {
      const lead = e.lead_id ? leadById.get(e.lead_id as string) : null;
      const contact = e.contact_id ? contactById.get(e.contact_id as string) : null;
      return {
        id: e.id as string,
        leadId: (e.lead_id as string) ?? null,
        contactId: (e.contact_id as string) ?? null,
        channel: (e.channel as string) ?? "email",
        direction: e.direction as "outbound" | "inbound",
        threadId: (e.thread_id as string) ?? null,
        subject: (e.subject as string) ?? null,
        body: (e.body as string) ?? null,
        sentAt: (e.sent_at as string) ?? null,
        repliedAt: (e.replied_at as string) ?? null,
        status: (e.status as string) ?? null,
        sentiment: (e.sentiment as MailEmail["sentiment"]) ?? null,
        intentSummary: (e.intent_summary as string) ?? null,
        createdAt: e.created_at as string,
        company: lead ? companyById.get(lead.company_id as string) ?? null : null,
        contactName: (contact?.full_name as string) ?? null,
        contactEmail: (contact?.email as string) ?? null,
      };
    });
    return { emails: out, error: null, truncated: rows.length >= INBOX_LIMIT };
  } catch (e) {
    return { emails: [], error: (e as Error).message, truncated: false };
  }
}

export type LeadActivity = { id: string; verb: string; meta: Record<string, unknown> | null; createdAt: string; actorType: string | null };
export type LeadDetail = {
  leadId: string;
  company: string | null;
  contactName: string | null;
  contactEmail: string | null;
  title: string | null;
  tier: string | null;
  outreachStatus: string | null;
  pipelineStage: string | null;
  suggestedAsset: { title?: string; description?: string } | null;
  topOpportunities: unknown[];
  emails: MailEmail[];
  activities: LeadActivity[];
  error: string | null;
};

/** Full context bundle for one lead — drives the lead-detail drawer. */
export async function getLeadDetail(rawLeadId: string): Promise<LeadDetail> {
  const leadId = rawLeadId.startsWith("atlas-") ? rawLeadId.slice("atlas-".length) : rawLeadId;
  const base: LeadDetail = {
    leadId, company: null, contactName: null, contactEmail: null, title: null, tier: null,
    outreachStatus: null, pipelineStage: null, suggestedAsset: null, topOpportunities: [],
    emails: [], activities: [], error: notConfigured(),
  };
  if (base.error) return base;
  try {
    const { data: leadRows } = await admin!.from("leads").select("*").eq("id", leadId).limit(1);
    const lead = (leadRows ?? [])[0] as Record<string, unknown> | undefined;
    if (lead) {
      base.tier = (lead.tier as string) ?? null;
      base.outreachStatus = (lead.outreach_status as string) ?? null;
      base.pipelineStage = (lead.pipeline_stage as string) ?? null;
      base.suggestedAsset = (lead.suggested_asset as LeadDetail["suggestedAsset"]) ?? null;
      base.topOpportunities = (lead.top_opportunities as unknown[]) ?? [];
      const [company, contact] = await Promise.all([
        lead.company_id ? admin!.from("companies").select("name").eq("id", lead.company_id as string).limit(1) : Promise.resolve({ data: [] as any[] }),
        lead.primary_contact_id ? admin!.from("contacts").select("*").eq("id", lead.primary_contact_id as string).limit(1) : Promise.resolve({ data: [] as any[] }),
      ]);
      base.company = ((company.data ?? [])[0]?.name as string) ?? null;
      const c = (contact.data ?? [])[0];
      base.contactName = (c?.full_name as string) ?? null;
      base.contactEmail = (c?.email as string) ?? null;
      base.title = (c?.title as string) ?? null;
    }

    const [{ data: emailRows }, { data: actRows }] = await Promise.all([
      admin!.from("emails").select("*").eq("organization_id", orgId!).eq("lead_id", leadId).order("created_at", { ascending: true }),
      admin!.from("activities").select("*").eq("organization_id", orgId!).eq("lead_id", leadId).order("created_at", { ascending: false }).limit(50),
    ]);
    base.emails = ((emailRows ?? []) as Record<string, unknown>[]).map((e) => ({
      id: e.id as string, leadId, contactId: (e.contact_id as string) ?? null, channel: (e.channel as string) ?? "email",
      direction: e.direction as "outbound" | "inbound", threadId: (e.thread_id as string) ?? null,
      subject: (e.subject as string) ?? null, body: (e.body as string) ?? null, sentAt: (e.sent_at as string) ?? null,
      repliedAt: (e.replied_at as string) ?? null, status: (e.status as string) ?? null,
      sentiment: (e.sentiment as MailEmail["sentiment"]) ?? null, intentSummary: (e.intent_summary as string) ?? null,
      createdAt: e.created_at as string, company: base.company, contactName: base.contactName, contactEmail: base.contactEmail,
    }));
    base.activities = ((actRows ?? []) as Record<string, unknown>[]).map((a) => ({
      id: a.id as string, verb: (a.verb as string) ?? "", meta: (a.meta as Record<string, unknown>) ?? null,
      createdAt: a.created_at as string, actorType: (a.actor_type as string) ?? null,
    }));
    return base;
  } catch (e) {
    return { ...base, error: (e as Error).message };
  }
}

/** Cheap "needs you" count for the nav badge — just COUNT queries, no row hydration. */
export async function getNeedsYouCount(): Promise<number> {
  if (notConfigured()) return 0;
  try {
    const [positive, handoff, bounced] = await Promise.all([
      admin!.from("emails").select("id", { count: "exact", head: true })
        .eq("organization_id", orgId!).eq("direction", "inbound").eq("sentiment", "positive").neq("status", "handled"),
      admin!.from("leads").select("id", { count: "exact", head: true })
        .eq("organization_id", orgId!).eq("outreach_status", "needs_handoff"),
      admin!.from("emails").select("id", { count: "exact", head: true })
        .eq("organization_id", orgId!).eq("status", "bounced"),
    ]);
    return (positive.count ?? 0) + (handoff.count ?? 0) + (bounced.count ?? 0);
  } catch {
    return 0;
  }
}

export type Mailbox = {
  id: string;
  type: string; // gmail | smtp
  fromEmail: string;
  fromName: string | null;
  dailyCap: number;
  sentToday: number;
  sentDate: string | null;
  status: string; // warming | active | paused | error
  lastSentAt: string | null;
  lastError: string | null;
};

/** Sending accounts (Gmail + Smartlead SMTP mailboxes) for the Mailboxes tab. */
export async function getMailboxes(): Promise<{ mailboxes: Mailbox[]; error: string | null }> {
  const err = notConfigured();
  if (err) return { mailboxes: [], error: err };
  try {
    const { data, error } = await admin!
      .from("sending_accounts")
      .select("*")
      .eq("organization_id", orgId!)
      .order("created_at", { ascending: true });
    if (error) throw new Error(`read sending_accounts: ${error.message}`);
    const rows = (data ?? []) as Record<string, unknown>[];
    return {
      error: null,
      mailboxes: rows.map((m) => ({
        id: m.id as string,
        type: (m.type as string) ?? "smtp",
        fromEmail: (m.from_email as string) ?? "",
        fromName: (m.from_name as string) ?? null,
        dailyCap: (m.daily_cap as number) ?? 0,
        sentToday: (m.sent_today as number) ?? 0,
        sentDate: (m.sent_date as string) ?? null,
        status: (m.status as string) ?? "warming",
        lastSentAt: (m.last_sent_at as string) ?? null,
        lastError: (m.last_error as string) ?? null,
      })),
    };
  } catch (e) {
    return { mailboxes: [], error: (e as Error).message };
  }
}

/** Leads with an active outreach status (capped at LEADS_LIMIT). */
export async function getMailLeads(): Promise<{ leads: MailLead[]; error: string | null; truncated: boolean }> {
  const err = notConfigured();
  if (err) return { leads: [], error: err, truncated: false };
  try {
    const { data, error } = await admin!
      .from("leads")
      .select("*")
      .eq("organization_id", orgId!)
      .not("outreach_status", "is", null)
      .order("last_activity_at", { ascending: false, nullsFirst: false })
      .limit(LEADS_LIMIT);
    if (error) throw new Error(`read leads: ${error.message}`);
    const leads = (data ?? []) as Record<string, unknown>[];
    if (!leads.length) return { leads: [], error: null, truncated: false };
    const companyIds = Array.from(new Set(leads.map((l) => l.company_id as string).filter(Boolean)));
    const contactIds = Array.from(new Set(leads.map((l) => l.primary_contact_id as string).filter(Boolean)));
    const [companies, contacts] = await Promise.all([
      fetchIn<Record<string, unknown>>("companies", "id", companyIds),
      fetchIn<Record<string, unknown>>("contacts", "id", contactIds),
    ]);
    const compById = new Map(companies.map((c) => [c.id as string, c]));
    const cById = new Map(contacts.map((c) => [c.id as string, c]));
    return {
      truncated: leads.length >= LEADS_LIMIT,
      leads: leads.map((l) => {
        const c = l.company_id ? compById.get(l.company_id as string) : null;
        const ct = l.primary_contact_id ? cById.get(l.primary_contact_id as string) : null;
        return {
          leadId: l.id as string,
          company: ((c?.name as string) ?? "(unknown)") as string,
          contactName: (ct?.full_name as string) ?? null,
          contactEmail: (ct?.email as string) ?? null,
          emailStatus: (ct?.email_status as string) ?? null,
          outreachStatus: (l.outreach_status as string) ?? null,
          tier: (l.tier as string) ?? "?",
          domain: (c?.domain as string) ?? null,
          lastActivityAt: (l.last_activity_at as string) ?? null,
          suggestedAsset: (l.suggested_asset as { title?: string }) ?? null,
        };
      }),
      error: null,
    };
  } catch (e) {
    return { leads: [], error: (e as Error).message, truncated: false };
  }
}

export type Campaign = {
  query: string; // the discovery query / niche — the campaign key
  leads: number;
  contacted: number; // leads with ≥1 outbound email
  replied: number; // leads with ≥1 inbound reply
  positive: number; // leads with a positive reply
  handoff: number; // leads needing handoff
  closedLost: number;
  sent: number; // total outbound emails
  replies: number; // total inbound emails
  replyRate: number; // replied / contacted (0–1)
  lastActivityAt: string | null;
};

const CAMPAIGN_LEADS_CAP = 4000;

/**
 * Per-campaign rollup. A "campaign" = a discovery query / niche (leads.discovery_query).
 * Joins lead status + email send/reply counts in one pass. Read-only over Supabase
 * so the analytics view loads without Atlas running.
 */
export async function getCampaigns(): Promise<{ campaigns: Campaign[]; error: string | null; truncated: boolean }> {
  const err = notConfigured();
  if (err) return { campaigns: [], error: err, truncated: false };
  try {
    const { data: leadRows, error: lErr } = await admin!
      .from("leads")
      .select("id, discovery_query, outreach_status, last_activity_at")
      .eq("organization_id", orgId!)
      .not("outreach_status", "is", null)
      .order("last_activity_at", { ascending: false, nullsFirst: false })
      .limit(CAMPAIGN_LEADS_CAP);
    if (lErr) throw new Error(`read leads: ${lErr.message}`);
    const leads = (leadRows ?? []) as Record<string, unknown>[];
    if (!leads.length) return { campaigns: [], error: null, truncated: false };

    const leadToQuery = new Map<string, string>();
    for (const l of leads) {
      leadToQuery.set(l.id as string, ((l.discovery_query as string) || "(ungrouped)"));
    }

    // Email rollup — fetched scoped to the loaded lead ids (chunked .in), NOT a separate global
    // window. A separate cap/sort would silently drop emails belonging to in-scope leads and
    // undercount sent/replied per campaign. Light projection (no bodies); every email counted.
    const leadIds = Array.from(leadToQuery.keys());
    const emails: Record<string, unknown>[] = [];
    for (let i = 0; i < leadIds.length; i += 300) {
      const { data, error: eErr } = await admin!
        .from("emails")
        .select("lead_id, direction, sentiment")
        .eq("organization_id", orgId!)
        .in("lead_id", leadIds.slice(i, i + 300));
      if (eErr) throw new Error(`read emails: ${eErr.message}`);
      emails.push(...((data ?? []) as Record<string, unknown>[]));
    }

    const outboundLeads = new Set<string>();
    const inboundLeads = new Set<string>();
    const positiveLeads = new Set<string>();
    const sentByQuery = new Map<string, number>();
    const repliesByQuery = new Map<string, number>();
    for (const e of emails) {
      const lid = e.lead_id as string;
      const q = leadToQuery.get(lid);
      if (!q) continue; // email for a lead outside our window
      if (e.direction === "outbound") {
        outboundLeads.add(lid);
        sentByQuery.set(q, (sentByQuery.get(q) ?? 0) + 1);
      } else if (e.direction === "inbound") {
        inboundLeads.add(lid);
        repliesByQuery.set(q, (repliesByQuery.get(q) ?? 0) + 1);
        if (e.sentiment === "positive") positiveLeads.add(lid);
      }
    }

    const byQuery = new Map<string, Campaign>();
    for (const l of leads) {
      const lid = l.id as string;
      const q = leadToQuery.get(lid)!;
      let c = byQuery.get(q);
      if (!c) {
        c = { query: q, leads: 0, contacted: 0, replied: 0, positive: 0, handoff: 0, closedLost: 0, sent: 0, replies: 0, replyRate: 0, lastActivityAt: null };
        byQuery.set(q, c);
      }
      c.leads++;
      // A reply implies prior contact — count inbound-only leads as contacted so replyRate
      // (replied/contacted) is never an impossible >100% or a contradictory 0%.
      if (outboundLeads.has(lid) || inboundLeads.has(lid)) c.contacted++;
      if (inboundLeads.has(lid)) c.replied++;
      if (positiveLeads.has(lid)) c.positive++;
      const status = (l.outreach_status as string) ?? "";
      if (status === "needs_handoff") c.handoff++;
      if (status === "closed_lost") c.closedLost++;
      const la = l.last_activity_at as string | null;
      if (la && (!c.lastActivityAt || la > c.lastActivityAt)) c.lastActivityAt = la;
    }
    for (const c of Array.from(byQuery.values())) {
      c.sent = sentByQuery.get(c.query) ?? 0;
      c.replies = repliesByQuery.get(c.query) ?? 0;
      c.replyRate = c.contacted > 0 ? c.replied / c.contacted : 0;
    }

    const campaigns = Array.from(byQuery.values()).sort((a, b) => b.leads - a.leads);
    // Emails are now fully counted per loaded lead, so truncation only means the lead list was
    // paged (counts for the campaigns shown are exact).
    return { campaigns, error: null, truncated: leads.length >= CAMPAIGN_LEADS_CAP };
  } catch (e) {
    return { campaigns: [], error: (e as Error).message, truncated: false };
  }
}

/**
 * Aggregate counters. Page fetches emails + leads once and passes them in,
 * so we don't double-hit Supabase. This is pure compute.
 */
export function computeOverview(emails: MailEmail[], leads: MailLead[]): MailOverview {
  const err = notConfigured();
  if (err) {
    return {
      configured: false, error: err,
      openConversations: 0, awaitingReply: 0, needsYou: 0, sentLast7Days: 0, byStatus: {},
    };
  }
  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const sentLast7Days = emails.filter(
    (e) => e.direction === "outbound" && e.sentAt && new Date(e.sentAt).getTime() >= sevenDaysAgo,
  ).length;
  const threadIds = new Set(emails.map((e) => e.threadId).filter(Boolean));
  const byStatus: Record<string, number> = {};
  for (const l of leads) {
    const k = l.outreachStatus ?? "(none)";
    byStatus[k] = (byStatus[k] ?? 0) + 1;
  }
  const awaitingReply = leads.filter((l) => l.outreachStatus === "awaiting_reply").length;
  const positivePending = emails.filter(
    (e) => e.direction === "inbound" && e.sentiment === "positive" && e.status !== "handled",
  ).length;
  const bounces = emails.filter((e) => e.status === "bounced").length;
  return {
    configured: true, error: null,
    openConversations: threadIds.size,
    awaitingReply,
    needsYou: positivePending + bounces + leads.filter((l) => l.outreachStatus === "needs_handoff").length,
    sentLast7Days,
    byStatus,
  };
}
