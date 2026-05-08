// Atlas REST API client (server-only).
//
// Lets OutreachOS DRIVE Atlas: trigger a lead search and bulk-approve/send,
// while Atlas (on the always-on laptop) does the actual work. Atlas guards
// every endpoint with a Supabase JWT, so we sign in as the Atlas user with
// supabase-js to get an access token and pass it as a Bearer header.
//
// Config (in .env.local):
//   ATLAS_API_URL        base URL of Atlas's API, e.g. http://192.168.1.x:4000
//   ATLAS_USER_EMAIL     the Atlas account login (same Supabase project)
//   ATLAS_USER_PASSWORD  that account's password
// The network value of ATLAS_API_URL depends on your setup (LAN IP / tunnel) —
// see docs/atlas-integration.md.

import { createClient } from "@supabase/supabase-js";

const API_URL = process.env.ATLAS_API_URL;
const SUPA_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPA_ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const EMAIL = process.env.ATLAS_USER_EMAIL;
const PASSWORD = process.env.ATLAS_USER_PASSWORD;

export function atlasConfigured(): { ok: boolean; missing: string[] } {
  const missing: string[] = [];
  if (!API_URL) missing.push("ATLAS_API_URL");
  if (!SUPA_URL) missing.push("NEXT_PUBLIC_SUPABASE_URL");
  if (!SUPA_ANON) missing.push("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  if (!EMAIL) missing.push("ATLAS_USER_EMAIL");
  if (!PASSWORD) missing.push("ATLAS_USER_PASSWORD");
  return { ok: missing.length === 0, missing };
}

// In-memory token cache (refreshed when within 60s of expiry).
let cached: { token: string; expiresAt: number } | null = null;

async function getAccessToken(force = false): Promise<string> {
  if (!force && cached && cached.expiresAt - Date.now() > 60_000) return cached.token;
  const supa = createClient(SUPA_URL!, SUPA_ANON!, {
    auth: { persistSession: false, autoRefreshToken: false },
    // Force the sign-in request out of Next.js's fetch cache, or it can replay a stale (expired) session.
    global: { fetch: (input: any, init: any) => fetch(input, { ...init, cache: "no-store" }) },
  });
  const { data, error } = await supa.auth.signInWithPassword({ email: EMAIL!, password: PASSWORD! });
  if (error || !data.session) {
    throw new Error(`Atlas auth failed: ${error?.message ?? "no session returned"}`);
  }
  cached = {
    token: data.session.access_token,
    expiresAt: (data.session.expires_at ?? 0) * 1000 || Date.now() + 50 * 60_000,
  };
  return cached.token;
}

async function atlasFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const cfg = atlasConfigured();
  if (!cfg.ok) throw new Error(`Atlas not configured — missing: ${cfg.missing.join(", ")}`);
  // Two attempts: if Atlas rejects a stale/cold token (401), drop the cache and re-mint a fresh one once.
  for (let attempt = 0; attempt < 2; attempt++) {
    const token = await getAccessToken(attempt === 1);
    let res: Response;
    try {
      res = await fetch(`${API_URL}${path}`, {
        ...init,
        // Never let Next.js cache/replay these — short-lived bearer + live state; a cached 401 would stick.
        cache: "no-store",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          ...(init.headers ?? {}),
        },
      });
    } catch (e) {
      // Network-level failure → almost always Atlas unreachable from this machine.
      throw new Error(`Cannot reach Atlas at ${API_URL} — is the laptop on and reachable? (${(e as Error).message})`);
    }
    if (res.status === 401 && attempt === 0) { cached = null; continue; } // stale token → re-mint + retry
    const text = await res.text();
    const json = text ? JSON.parse(text) : {};
    if (!res.ok) {
      throw new Error(`Atlas ${path} → ${res.status}: ${json?.error?.message ?? json?.message ?? text}`);
    }
    return (json.data ?? json) as T;
  }
  throw new Error(`Atlas ${path} → 401 (token rejected even after refresh) — check ATLAS_USER_* creds`);
}

// ---- the three actions OutreachOS drives ------------------------------------

export type DiscoverInput = {
  tiers: ("A" | "B" | "C" | "D")[];
  query?: string;
  countries?: string[];
  aiGaps?: string[];
  minScore?: number;
  source?: "apollo" | "google_maps" | "linkedin" | "twitter" | "facebook" | "directory";
};

/** Start a discovery search. Async on Atlas's side — returns queued run ids. */
export function discover(input: DiscoverInput) {
  const body = {
    tiers: input.tiers,
    countries: input.countries ?? [],
    aiGaps: input.aiGaps ?? [],
    minScore: input.minScore ?? 0,
    ...(input.query ? { query: input.query } : {}),
    ...(input.source ? { source: input.source } : {}),
  };
  return atlasFetch<{ runIds: string[]; message: string }>("/api/v1/discover", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

/** Prepare outreach drafts for every analyzed lead in a search group. */
export function prepareGroup(query: string | null) {
  return atlasFetch<unknown>("/api/v1/outreach/prepare-group", {
    method: "POST",
    body: JSON.stringify({ query }),
  });
}

/** Prepare (or retry) outreach drafts for a single lead. */
export function prepareLead(leadId: string) {
  return atlasFetch<unknown>(`/api/v1/outreach/leads/${leadId}/prepare`, { method: "POST" });
}

/** Approve + start the email sequence for many leads at once. */
export function approveBulk(leadIds: string[]) {
  return atlasFetch<{ approved: number; total: number }>("/api/v1/outreach/approve-bulk", {
    method: "POST",
    body: JSON.stringify({ leadIds }),
  });
}

// ---- outreach review section ------------------------------------------------

export type OutreachDraft = {
  id: string;
  channel: string;
  step: number;
  variant: string | null;
  subject: string | null;
  body: string | null;
  status: string;
  sentAt: string | null;
  sendOffsetDays: number | null;
};

export type PipelineLead = {
  leadId: string;
  tier: string;
  outreachStatus: string | null;
  suggestedAsset: { title?: string; type?: string; description?: string } | null;
  companyName: string;
  domain: string | null;
  contactEmail: string | null;
  emailStatus: string | null;
  contactName: string | null;
  linkedinUrl: string | null;
  drafts: OutreachDraft[];
};

/** Full outreach pipeline: leads with an outreach status + their draft steps. */
export function getPipeline() {
  return atlasFetch<PipelineLead[]>("/api/v1/outreach/pipeline", { method: "GET" });
}

/** Approve a lead's drafts + start the automated email sequence. */
export function approveLead(leadId: string) {
  return atlasFetch<{ started: boolean }>(`/api/v1/outreach/leads/${leadId}/approve`, { method: "POST" });
}

/** Stop a lead's active sequence. */
export function stopLead(leadId: string) {
  return atlasFetch<{ stopped: boolean }>(`/api/v1/outreach/leads/${leadId}/stop`, { method: "POST" });
}

/** Mark a handed-off lead as handled (clears from the handoff queue + Needs-you counter). */
export function markHandled(leadId: string) {
  return atlasFetch<unknown>(`/api/v1/outreach/leads/${leadId}/handled`, { method: "POST" });
}

/** Edit a draft's subject/body before sending. */
export function editDraft(draftId: string, patch: { subject?: string; body?: string }) {
  return atlasFetch<unknown>(`/api/v1/outreach/drafts/${draftId}/edit`, {
    method: "POST",
    body: JSON.stringify(patch),
  });
}

export type SmtpMailbox = {
  fromEmail: string;
  fromName?: string;
  host: string;
  port: number;
  user: string;
  pass: string;
  secure?: boolean;
  dailyCap?: number;
  imapHost?: string;
  imapPort?: number;
  imapSecure?: boolean;
};

/** Register a Smartlead (or any) SMTP mailbox as an Atlas sending account. */
export function addSmtpMailbox(box: SmtpMailbox) {
  return atlasFetch<{ ok: boolean }>("/api/v1/sending-accounts/smtp", {
    method: "POST",
    body: JSON.stringify(box),
  });
}

// ---- suppression list (compliance) ------------------------------------------

export type Suppression = {
  id: string;
  value: string;
  kind: "email" | "domain";
  reason: string | null;
  createdAt: string;
};

/** List every suppressed email/domain — addresses no mailbox will ever contact. */
export function listSuppressions() {
  return atlasFetch<Suppression[]>("/api/v1/suppressions", { method: "GET" });
}

/** Suppress an email or domain. kind auto-detected from "@" if omitted. */
export function addSuppression(value: string, kind?: "email" | "domain", reason?: string) {
  return atlasFetch<{ ok: boolean }>("/api/v1/suppressions", {
    method: "POST",
    body: JSON.stringify({ value, kind, reason }),
  });
}

/** Remove a suppression by id (re-allows contacting that address/domain). */
export function removeSuppression(id: string) {
  return atlasFetch<{ ok: boolean }>(`/api/v1/suppressions/${id}`, { method: "DELETE" });
}

// ---- auto-reply rules -------------------------------------------------------

export type AutoReplyRule = {
  id: string;
  name: string;
  enabled: boolean;
  priority: number;
  matchType: "keyword" | "regex" | "sentiment" | "any";
  matchValue: string;
  action: "suppress" | "stop" | "handoff" | "reschedule" | "draft_reply";
  actionParam: string | null;
  createdAt: string;
};

export type AutoReplyRuleInput = Partial<Omit<AutoReplyRule, "id" | "createdAt">>;

/** List the org's auto-reply rules (evaluated on every inbound reply). */
export function listAutoReplyRules() {
  return atlasFetch<AutoReplyRule[]>("/api/v1/auto-reply-rules", { method: "GET" });
}

export function addAutoReplyRule(rule: AutoReplyRuleInput) {
  return atlasFetch<AutoReplyRule>("/api/v1/auto-reply-rules", {
    method: "POST",
    body: JSON.stringify(rule),
  });
}

export function updateAutoReplyRule(id: string, patch: AutoReplyRuleInput) {
  return atlasFetch<{ ok: boolean }>(`/api/v1/auto-reply-rules/${id}`, {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
}

export function removeAutoReplyRule(id: string) {
  return atlasFetch<{ ok: boolean }>(`/api/v1/auto-reply-rules/${id}`, { method: "DELETE" });
}

// ---- sending policy: windows + bounce guardrails ----------------------------

export type SendingWindow = {
  enabled: boolean;
  days: number[]; // ISO weekdays: 1=Mon … 7=Sun
  startHour: number;
  endHour: number;
  timezone: string;
};

export type BounceGuard = {
  enabled: boolean;
  maxBounceRate: number; // 0–1
  minSample: number;
  windowHours: number;
  pauseOnBreach: boolean;
};

export type OutreachPolicy = { sendingWindow: SendingWindow; bounceGuard: BounceGuard };
export type BounceStats = { sent: number; bounced: number; rate: number };

/** Get the sending window + bounce-guard policy and the current bounce sample. */
export function getSendingPolicy() {
  return atlasFetch<{ policy: OutreachPolicy; bounce: BounceStats }>("/api/v1/sending-policy", { method: "GET" });
}

/** Update part of the sending policy (deep-merged on Atlas's side). */
export function updateSendingPolicy(patch: Partial<OutreachPolicy>) {
  return atlasFetch<OutreachPolicy>("/api/v1/sending-policy", {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
}

// ---- lead-gen scouts (free sourcing; candidates qualified by Claude) --------

export type ScoutSummary = {
  niche: string;
  count: number;
  perSource: Record<string, number>;
  ranSources: string[];
  skippedSources: string[];
};

/** Run free scouts for a niche → Atlas writes raw candidates to app_state['lead-candidates']. */
export function runScouts(niche: string) {
  return atlasFetch<ScoutSummary>("/api/v1/scout", {
    method: "POST",
    body: JSON.stringify({ niche }),
  });
}

export type PromoteCandidate = {
  candidateId: string;
  name: string;
  domain?: string | null;
  sourceType?: string;
  niche?: string | null;
  tier?: "A" | "B" | "C";
  composite?: number;
  fit?: number;
  intent?: number;
  budget?: "observed" | "inferred" | "none";
  gapToPromote?: string;
  fitReasons?: string[];
  intentReasons?: string[];
  sources?: string[];
  meta?: Record<string, unknown>;
};

export type PromoteResult = {
  promoted: number;
  results: Array<{ candidateId: string; leadId?: string; companyId?: string; created?: boolean; error?: string }>;
};

/** Promote qualified candidates into real Atlas leads (flow into the pipeline + Mail Studio). */
export function promoteLeads(candidates: PromoteCandidate[]) {
  return atlasFetch<PromoteResult>("/api/v1/leadgen/promote", {
    method: "POST",
    body: JSON.stringify({ candidates }),
  });
}

/** Enrich a promoted lead — find the decision-maker contact + email (Prospeo/Apollo waterfall). */
export function deepenLead(leadId: string) {
  return atlasFetch<{ found: boolean; email: string | null; emailStatus: string | null }>(
    "/api/v1/leadgen/deepen",
    { method: "POST", body: JSON.stringify({ leadId }) },
  );
}

/** PAID: source ICP-buyer candidates via Apify Apollo into the pool (opt-in, budget-gated). */
export function sourceApolloLeads(niche: string, opts?: { maxItems?: number; countries?: string[] }) {
  return atlasFetch<{ added: number; total: number; skipped?: string }>(
    "/api/v1/leadgen/source-apollo",
    { method: "POST", body: JSON.stringify({ niche, ...opts }) },
  );
}

// ---- LinkedIn (self-hosted via the linkedin-agent-cli sidecar) ---------------

export type LinkedinHealth = {
  ok: boolean;
  cliInstalled: boolean;
  creds: boolean;
  session: string;
  loggedIn: boolean;
  self: { public_identifier: string; full_name: string } | null;
  message: string;
};

export type LinkedinScoutInput = {
  niche: string;
  titles?: string[];
  location?: string;
  network?: "first" | "second" | "third";
  maxPages?: number;
  enrichLimit?: number;
};

/** Sidecar status — installed? creds set? session logged in? */
export function linkedinHealth() {
  return atlasFetch<LinkedinHealth>("/api/v1/linkedin/health", { method: "GET" });
}

export type ScoutPerson = { person: string | null; title: string | null; company: string | null; location: string | null; handle: string | null; url: string | null };
export type ScoutResult = { added: number; total: number; skipped?: string; query?: string; found?: number; people?: ScoutPerson[] };

/** Discover LinkedIn people for a niche → candidates into the shared qualifier pool. */
export function linkedinScout(input: LinkedinScoutInput) {
  return atlasFetch<ScoutResult>(
    "/api/v1/linkedin/scout",
    { method: "POST", body: JSON.stringify(input) },
  );
}

export type LinkedinDiscovery = {
  handle: string; person: string | null; title: string | null; company: string | null;
  location: string | null; url: string | null; niche: string | null;
  status: "new" | "promoted" | "dismissed"; leadId: string | null; discoveredAt: string;
};

/** LinkedIn Studio's persistent list of discovered people (independent of the shared pool). */
export function linkedinDiscoveries() {
  return atlasFetch<LinkedinDiscovery[]>("/api/v1/linkedin/discoveries", { method: "GET" });
}

/** Make a discovered person actionable — creates the lead, ready for outreach. */
export function promoteLinkedinDiscovery(handle: string) {
  return atlasFetch<{ ok: boolean; leadId?: string; error?: string }>(
    "/api/v1/linkedin/discoveries/promote", { method: "POST", body: JSON.stringify({ handle }) },
  );
}

/** Hide a discovered person from the list. */
export function dismissLinkedinDiscovery(handle: string) {
  return atlasFetch<{ ok: boolean }>(
    "/api/v1/linkedin/discoveries/dismiss", { method: "POST", body: JSON.stringify({ handle }) },
  );
}

export type LinkedinPolicy = {
  window: { enabled: boolean; days: number[]; startHour: number; endHour: number; timezone: string };
  warmup: { enabled: boolean; startConnects: number; startMessages: number; startViews: number; rampPerDay: number };
  jitter: { minGapSeconds: number; maxGapSeconds: number; readMinGapSeconds: number; readMaxGapSeconds: number };
  breaker: { pauseOnConnectionLimit: boolean; pauseOnAuthError: boolean; autoResumeRateLimitNextDay: boolean };
};
export type LinkedinAccountStatus = {
  id: string; name: string; profileUrl: string | null; status: string; usable: boolean; lastError: string | null;
  ageDays: number; connectsToday: number; msgsToday: number; viewsToday: number;
  effectiveConnectCap: number; effectiveMsgCap: number; effectiveViewCap: number;
  connectCeiling: number; msgCeiling: number; viewCeiling: number;
};

/** LinkedIn guardrail policy + per-account caps/usage. */
export function linkedinPolicy() {
  return atlasFetch<{ policy: LinkedinPolicy; accounts: LinkedinAccountStatus[] }>(
    "/api/v1/linkedin/policy", { method: "GET" },
  );
}

export function updateLinkedinPolicy(patch: Partial<LinkedinPolicy>) {
  return atlasFetch<LinkedinPolicy>("/api/v1/linkedin/policy", { method: "PATCH", body: JSON.stringify(patch) });
}

/** Register the logged-in LinkedIn identity (via whoami) as the active sending account. Idempotent. */
export function registerLinkedinAccount() {
  return atlasFetch<{ ok: boolean; created?: boolean; account?: { id: string; name: string | null; status: string }; error?: string; message?: string }>(
    "/api/v1/linkedin/accounts", { method: "POST", body: JSON.stringify({}) },
  );
}

export type LinkedinPipelineRow = {
  leadId: string; status: string; currentStep: number; totalSteps: number;
  handle: string | null; profileUrl: string | null; company: string | null;
  invitedAt: string | null; lastSentAt: string | null; nextSendAt: string | null; lastError: string | null;
};

/** Per-lead LinkedIn sequence state (the Studio Dashboard). */
export function linkedinPipeline() {
  return atlasFetch<LinkedinPipelineRow[]>("/api/v1/linkedin/pipeline", { method: "GET" });
}

export type LinkedinEligibleLead = {
  leadId: string; tier: string | null; company: string | null;
  person: string | null; handle: string | null; profileUrl: string | null;
  seqStatus: string | null; draftCount: number;
};

/** Leads with a LinkedIn handle, eligible to start outreach (not in an active sequence). */
export function linkedinEligibleLeads() {
  return atlasFetch<LinkedinEligibleLead[]>("/api/v1/linkedin/leads", { method: "GET" });
}

/** A lead's current LinkedIn drafts (to load into the Outreach editor). */
export function getLinkedinDrafts(leadId: string) {
  return atlasFetch<Array<{ step: number; body: string }>>(
    `/api/v1/linkedin/drafts?leadId=${encodeURIComponent(leadId)}`, { method: "GET" },
  );
}

/** Set a lead's LinkedIn message drafts (opener + follow-ups). */
export function setLinkedinDrafts(leadId: string, messages: Array<{ step?: number; body: string }>) {
  return atlasFetch<{ count: number; reason?: string }>("/api/v1/linkedin/drafts", { method: "POST", body: JSON.stringify({ leadId, messages }) });
}

/** Start LinkedIn outreach for a lead (sends the connection request, then sequences). */
export function approveLinkedin(leadId: string) {
  return atlasFetch<{ started: boolean; reason?: string }>("/api/v1/linkedin/approve", { method: "POST", body: JSON.stringify({ leadId }) });
}

/** Stop a lead's LinkedIn sequence. */
export function stopLinkedin(leadId: string) {
  return atlasFetch<{ stopped: boolean }>("/api/v1/linkedin/stop", { method: "POST", body: JSON.stringify({ leadId }) });
}
