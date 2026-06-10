import { Inject, Injectable, Logger } from "@nestjs/common";
import { and, desc, eq, ne, sql } from "drizzle-orm";
import { DRIZZLE } from "../drizzle/drizzle.constants";
import { schema, type Db } from "@atlas/db";
import { LinkedinCliService, type ProfileResult, type VerbResult } from "./linkedin-cli.service";
import { LinkedinPolicyService } from "./linkedin-policy.service";
import { upsertCandidatePool, candidatePoolSize } from "../scout/candidate-store";
import type { ScoutCandidate } from "../scout/scout.types";

export interface LinkedinScoutInput {
  niche: string;
  titles?: string[];
  location?: string;
  network?: "first" | "second" | "third";
  maxPages?: number;
  enrichLimit?: number;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * LinkedIn DISCOVERY scout (L1). Drives the sidecar to find people for the ICP and enriches a
 * bounded slice — and (critically) EVERY read (search page + profile view) is reserved through
 * the L2 guardrail (per-account daily view cap + active-hours window + circuit-breaker), spaced
 * by the read-jitter, and a single-flight lock prevents two runs hammering the one bound session.
 * People are keyed on their LinkedIn handle so distinct contacts at one company aren't collapsed.
 */
@Injectable()
export class LinkedinScoutService {
  private readonly logger = new Logger(LinkedinScoutService.name);
  private readonly inFlight = new Set<string>(); // org-scoped single-flight

  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    private readonly cli: LinkedinCliService,
    private readonly policy: LinkedinPolicyService,
  ) {}

  async scout(orgId: string, input: LinkedinScoutInput): Promise<ScoutOutcome> {
    // No creds pre-gate — the session authenticates off the browser. If it isn't logged in, the verbs
    // below fail with an `authentication` error (handled via onVerbError), not a silent pre-skip.
    if (this.inFlight.has(orgId)) return this.skip(orgId, "scout_in_progress");
    this.inFlight.add(orgId);
    try {
      const query = buildQuery(input);
      if (query.length < 3) return this.skip(orgId, "empty_query");

      // Account must exist + be actionable BEFORE we touch LinkedIn (closes the read ban-vector).
      const acct = await this.policy.pickAccount(orgId);
      if (!acct) return this.skip(orgId, "no_active_account");

      const ready = await this.cli.ensureLoggedIn();
      if (!ready.ready) return this.skip(orgId, ready.reason ?? "session_not_ready");

      const policy = await this.policy.getPolicy(orgId);
      const maxPages = clamp(input.maxPages ?? 2, 1, 5);
      const enrichLimit = clamp(input.enrichLimit ?? 20, 1, 25); // tighter ceiling — each profile is a capped, ban-risky read

      // 1) Paginated People-search for candidate handles — each page is a reserved 'view'.
      const handles = new Map<string, string>(); // public_identifier → url
      for (let page = 1; page <= maxPages; page++) {
        const res = await this.policy.checkAndReserve(orgId, acct.id, "view");
        if (!res.ok) { this.logger.log(`LinkedIn search paused at page ${page}: ${res.reason}`); break; }
        const r = await this.cli.search(query, { network: input.network, page });
        if (!r.ok) {
          await this.onVerbError(orgId, acct.id, r);
          if (handles.size === 0) return this.result(orgId, 0, r.errorType, query);
          break;
        }
        for (const p of r.data.profiles ?? []) if (p.public_identifier) handles.set(p.public_identifier, p.url);
        if ((r.data.profiles ?? []).length === 0) break;
        await sleep(this.policy.nextActionDelayMs(policy, "view"));
      }
      if (handles.size === 0) return this.result(orgId, 0, undefined, query);

      // 2) Enrich a bounded slice — each profile view is a reserved 'view', spaced + capped.
      const fresh: ScoutCandidate[] = [];
      const nowIso = new Date().toISOString();
      let enriched = 0;
      for (const handle of Array.from(handles.keys()).slice(0, enrichLimit)) {
        if (!isValidHandle(handle)) continue; // defense-in-depth (argv-injection / junk slugs)
        const res = await this.policy.checkAndReserve(orgId, acct.id, "view");
        if (!res.ok) { this.logger.log(`LinkedIn enrich stopped: ${res.reason}`); break; }
        const pr = await this.cli.profile(handle);
        if (!pr.ok) {
          await this.onVerbError(orgId, acct.id, pr);
          if (pr.errorType === "checkpoint_challenge" || pr.errorType === "authentication" || pr.errorType === "connection_limit") break;
          continue; // profile_inaccessible / skip_profile → just skip
        }
        const cand = profileToCandidate(pr.data, handles.get(handle)!, input.niche, nowIso);
        if (cand) { fresh.push(cand); enriched++; }
        await sleep(this.policy.nextActionDelayMs(policy, "view"));
      }

      const total = await upsertCandidatePool(this.db, input.niche, fresh, ["linkedin"]);
      await this.persistDiscoveries(orgId, fresh, input.niche);
      this.logger.log(`LinkedIn scout "${input.niche}": ${handles.size} found, +${enriched} enriched → pool ${total}`);
      return { added: enriched, total, query, found: handles.size, people: fresh.map(toScoutPerson) };
    } finally {
      this.inFlight.delete(orgId);
    }
  }

  /** Report a verb error to the circuit-breaker (pauses the account on a blocking type). */
  private async onVerbError(orgId: string, accountId: string, r: VerbResult<unknown>): Promise<void> {
    if (r.ok) return;
    if (["checkpoint_challenge", "authentication", "connection_limit", "profile_inaccessible"].includes(r.errorType)) {
      await this.policy.recordError(orgId, accountId, r.errorType);
    }
  }

  private async skip(orgId: string, reason: string): Promise<ScoutOutcome> {
    this.logger.warn(`LinkedIn scout skipped — ${reason}`);
    return { added: 0, total: await candidatePoolSize(this.db), skipped: reason };
  }
  private async result(orgId: string, added: number, skipped: string | undefined, query: string): Promise<ScoutOutcome> {
    return { added, total: await candidatePoolSize(this.db), skipped, query };
  }

  /** Upsert enriched people into LinkedIn Studio's persistent discoveries store (keyed on org+handle). */
  private async persistDiscoveries(orgId: string, fresh: ScoutCandidate[], niche: string): Promise<void> {
    const rows = fresh
      .map((c) => {
        const m = (c.meta ?? {}) as Record<string, unknown>;
        return {
          organizationId: orgId,
          handle: ((m.linkedinHandle as string) ?? "").trim(),
          person: (m.personName as string) ?? null,
          title: (m.title as string) ?? null,
          company: (m.company as string) ?? null,
          location: (m.location as string) ?? null,
          url: (m.linkedinUrl as string) ?? null,
          niche,
        };
      })
      .filter((r) => r.handle);
    if (rows.length === 0) return;
    // Re-discovery refreshes the enriched fields but preserves status/leadId (don't un-promote).
    await this.db.insert(schema.linkedinDiscoveries).values(rows).onConflictDoUpdate({
      target: [schema.linkedinDiscoveries.organizationId, schema.linkedinDiscoveries.handle],
      set: {
        person: sql`excluded.person`, title: sql`excluded.title`, company: sql`excluded.company`,
        location: sql`excluded.location`, url: sql`excluded.url`, niche: sql`excluded.niche`,
        updatedAt: new Date(),
      },
    });
  }

  // ---- the Studio's persistent discoveries surface ----

  /** All discovered people for the Studio list (newest first), excluding dismissed. */
  async listDiscoveries(orgId: string) {
    return this.db
      .select({
        handle: schema.linkedinDiscoveries.handle,
        person: schema.linkedinDiscoveries.person,
        title: schema.linkedinDiscoveries.title,
        company: schema.linkedinDiscoveries.company,
        location: schema.linkedinDiscoveries.location,
        url: schema.linkedinDiscoveries.url,
        niche: schema.linkedinDiscoveries.niche,
        status: schema.linkedinDiscoveries.status,
        leadId: schema.linkedinDiscoveries.leadId,
        discoveredAt: schema.linkedinDiscoveries.discoveredAt,
      })
      .from(schema.linkedinDiscoveries)
      .where(and(eq(schema.linkedinDiscoveries.organizationId, orgId), ne(schema.linkedinDiscoveries.status, "dismissed")))
      .orderBy(desc(schema.linkedinDiscoveries.discoveredAt))
      .limit(500);
  }

  /** Hide a discovery from the list. */
  async dismissDiscovery(orgId: string, handle: string): Promise<{ ok: boolean }> {
    await this.db.update(schema.linkedinDiscoveries)
      .set({ status: "dismissed", updatedAt: new Date() })
      .where(and(eq(schema.linkedinDiscoveries.organizationId, orgId), eq(schema.linkedinDiscoveries.handle, handle)));
    return { ok: true };
  }

  /**
   * Make a discovery actionable: create a synthetic per-person company (dedupKey `li:<handle>`) + a lead
   * carrying the LinkedIn handle, so the existing Outreach/sequence works. Idempotent — a re-promote
   * reuses the same company + lead. Returns the leadId (which then appears in the Outreach tab).
   */
  async promoteDiscovery(orgId: string, handle: string): Promise<{ ok: boolean; leadId?: string; error?: string }> {
    const [d] = await this.db
      .select()
      .from(schema.linkedinDiscoveries)
      .where(and(eq(schema.linkedinDiscoveries.organizationId, orgId), eq(schema.linkedinDiscoveries.handle, handle)))
      .limit(1);
    if (!d) return { ok: false, error: "not_found" };
    if (d.leadId) return { ok: true, leadId: d.leadId };

    const asset = { linkedin: { handle, url: d.url, personName: d.person } };
    const dedupKey = `li:${handle}`;

    // 1) synthetic per-person company. The dedupKey uq is PARTIAL (where dedup_key is not null), which a
    // plain ON CONFLICT can't target — so check-then-insert (promotes are user-initiated, no real race).
    let companyId: string | undefined;
    const [exCo] = await this.db.select({ id: schema.companies.id }).from(schema.companies)
      .where(and(eq(schema.companies.organizationId, orgId), eq(schema.companies.dedupKey, dedupKey))).limit(1);
    if (exCo) {
      companyId = exCo.id;
    } else {
      const [insCo] = await this.db.insert(schema.companies).values({
        organizationId: orgId, tier: "C", name: (d.company || d.person || handle).slice(0, 200),
        domain: null, hasWebsite: false, primarySource: "linkedin", dedupKey,
        socials: d.url ? { linkedin: d.url } : {},
      }).returning({ id: schema.companies.id });
      companyId = insCo?.id;
    }
    if (!companyId) return { ok: false, error: "company_create_failed" };

    // 2) lead for that company, carrying the LinkedIn handle (idempotent on org + company)
    const insLead = await this.db.insert(schema.leads).values({
      organizationId: orgId, companyId, tier: "C",
      suggestedAsset: asset, discoveryQuery: d.niche, linkedinStatus: "li_drafts_ready",
    }).onConflictDoNothing({ target: [schema.leads.organizationId, schema.leads.companyId] })
      .returning({ id: schema.leads.id });
    let leadId = insLead[0]?.id;
    if (!leadId) {
      const [ex] = await this.db.select({ id: schema.leads.id }).from(schema.leads)
        .where(and(eq(schema.leads.organizationId, orgId), eq(schema.leads.companyId, companyId))).limit(1);
      leadId = ex?.id;
      if (leadId) await this.db.update(schema.leads).set({ suggestedAsset: asset, linkedinStatus: "li_drafts_ready" }).where(eq(schema.leads.id, leadId));
    }
    if (!leadId) return { ok: false, error: "lead_create_failed" };

    // 3) mark the discovery promoted
    await this.db.update(schema.linkedinDiscoveries)
      .set({ status: "promoted", leadId, updatedAt: new Date() })
      .where(eq(schema.linkedinDiscoveries.id, d.id));
    return { ok: true, leadId };
  }
}

export type ScoutPerson = { person: string | null; title: string | null; company: string | null; location: string | null; handle: string | null; url: string | null };
export type ScoutOutcome = { added: number; total: number; skipped?: string; query?: string; found?: number; people?: ScoutPerson[] };

/** Map an enriched candidate to the person row the Discover panel shows. */
function toScoutPerson(c: ScoutCandidate): ScoutPerson {
  const m = (c.meta ?? {}) as Record<string, unknown>;
  return {
    person: (m.personName as string) ?? null,
    title: (m.title as string) ?? null,
    company: (m.company as string) ?? null,
    location: (m.location as string) ?? null,
    handle: (m.linkedinHandle as string) ?? null,
    url: (m.linkedinUrl as string) ?? null,
  };
}

/** Compile ICP facets into a LinkedIn People-search query (leading dashes stripped per token). */
function buildQuery(input: LinkedinScoutInput): string {
  const parts = [...(input.titles ?? []), input.niche, input.location]
    .filter(Boolean)
    .map((t) => String(t).replace(/^-+/, "").trim())
    .filter(Boolean);
  return parts.join(" ").slice(0, 200).trim();
}

/** LinkedIn vanity-slug shape — guards against argv-injection / junk handles. */
function isValidHandle(h: string): boolean {
  return /^[A-Za-z0-9](?:[A-Za-z0-9-]{1,98}[A-Za-z0-9])?$/.test(h);
}

/** A LinkedIn person → a candidate keyed on the PERSON (so distinct contacts at one company are
 * NOT collapsed). name = company (the qualifier judges companies); handle + role in meta for L3. */
function profileToCandidate(p: ProfileResult, url: string, niche: string, nowIso: string): ScoutCandidate | null {
  const person = (p.full_name || "").trim();
  const title = (p.headline || "").trim();
  const company = (p.positions ?? []).map((x) => (x.company_name || "").trim()).find(Boolean) || null;
  const handle = (p.public_identifier || "").trim();
  if (!person && !company) return null;
  // Key on the stable LinkedIn handle so two people at the same company don't overwrite each other.
  const dedupKey = `li:${normName(handle || person)}`;
  return {
    candidateId: `c:${dedupKey}`,
    name: (company || person).slice(0, 200),
    domain: null, // LinkedIn doesn't expose a domain; enrichment resolves it from the person/company later
    sourceType: "linkedin",
    rawSignals: [{
      class: "linkedin_person",
      // Richer signal so the qualifier can judge the company via the person's role (not auto-C).
      signalText: [person, title, company ? `at ${company}` : "", p.location_name].filter(Boolean).join(" · ").slice(0, 300),
      source: "linkedin",
      matchedAt: nowIso,
    }],
    newestSignalAt: nowIso,
    dedupKey,
    meta: {
      linkedinHandle: handle || null,
      linkedinUrl: url,
      personName: person || null,
      title: title || null,
      location: p.location_name || null,
      company,
      connectionDegree: p.connection_degree || null,
      niche,
    },
  };
}

function normName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, "").trim();
}
function clamp(n: number, lo: number, hi: number): number {
  return n < lo ? lo : n > hi ? hi : n;
}
