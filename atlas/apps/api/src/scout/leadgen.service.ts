import { Inject, Injectable, Logger } from "@nestjs/common";
import { and, eq } from "drizzle-orm";
import { DRIZZLE } from "../drizzle/drizzle.constants";
import type { Db } from "@atlas/db";
import { schema } from "@atlas/db";
import { ActorRegistry, CredentialStore, buildActorInput, DatasetProcessor, type RawEntity } from "@atlas/connectors";
import { EnrichmentService } from "../enrichment/enrichment.service";
import { AtlasConfigService } from "../config/config.service";
import { RuntimeService } from "../runtime/runtime.service";
import type { ScoutCandidate } from "./scout.types";
import { upsertCandidatePool, candidatePoolSize } from "./candidate-store";

const APIFY_API = "https://api.apify.com/v2";

export interface PromoteInput {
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
  /** Source-specific extras — notably the LinkedIn person handle the L3 outreach executor needs. */
  meta?: Record<string, unknown>;
}

// scout sourceType → companies.primary_source (data_source enum). Unknowns fall back to 'manual'.
const SOURCE_MAP: Record<string, string> = {
  github: "github", hackernews: "hackernews", reddit: "reddit", wellfound: "wellfound",
  ats: "ats", product_hunt: "product_hunt", funding: "crunchbase", yc: "directory",
};
const TIER_MAP: Record<string, "A" | "B" | "C" | "D"> = { A: "A", B: "B", C: "C" };
const BUDGET_SCORE: Record<string, number> = { observed: 70, inferred: 50, none: 30 };

/**
 * Promote a qualified candidate into a real Atlas lead, and deepen (enrich) it.
 * promote() creates the company + lead so it flows into the existing pipeline
 * (sync → app_state.leads → Mail Studio). deepen() runs the enrichment waterfall
 * (Prospeo/Apollo/etc.) to find the decision-maker contact + email — it no-ops
 * gracefully for any provider whose key is absent, so it's build-ready today.
 */
@Injectable()
export class LeadgenService {
  private readonly logger = new Logger(LeadgenService.name);

  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    private readonly enrichment: EnrichmentService,
    private readonly config: AtlasConfigService,
    private readonly runtimeSvc: RuntimeService,
  ) {}

  /**
   * PAID lead SOURCING via Apify Apollo company-search — finds ICP-shaped BUYERS
   * (B2B SaaS, 5–60 employees, in-geo) for a niche and MERGES them into the
   * candidate pool the Claude qualifier reads. This is the deliberate paid
   * counterpart to the free scouts: explicitly opt-in, gated on Apify creds being
   * connected AND an 'apollo' actor being registered, and bounded by the atomic
   * budget guard. No-ops (returns added:0, skipped) when anything is missing, so
   * it's build-ready today and "just works" once the Apify key + actor are set.
   */
  async sourceApollo(orgId: string, niche: string, opts?: { maxItems?: number; countries?: string[] }): Promise<{ added: number; total: number; skipped?: string }> {
    const maxItems = Math.min(Math.max(opts?.maxItems ?? 25, 1), 200);
    const countries = opts?.countries ?? ["United States", "United Kingdom", "Canada", "Australia"];

    const creds = await new CredentialStore({ db: this.db, encKey: this.config.encKey }).load(orgId, "apify");
    if (!creds) {
      this.logger.warn(`Apollo sourcing skipped — no Apify credentials connected for org ${orgId}`);
      return { added: 0, total: await candidatePoolSize(this.db), skipped: "apify_not_connected" };
    }
    const actor = await new ActorRegistry(this.db).resolve({ orgId, tier: "B" as any, source: "apollo", country: countries[0] });
    if (!actor) {
      this.logger.warn("Apollo sourcing skipped — no 'apollo' actor registered (add an apify_actors row).");
      return { added: 0, total: await candidatePoolSize(this.db), skipped: "no_apollo_actor" };
    }

    const input = buildActorInput({
      source: "apollo",
      query: niche,
      countries,
      filters: {
        minEmployees: 5,
        maxEmployees: 60,
        intentKeywords: [niche],
        titles: ["Founder", "Co-Founder", "CTO", "Head of Operations", "VP Engineering"],
      },
      defaultInput: actor.defaultInput,
      maxItems,
    });

    const rt = this.runtimeSvc.getRuntime();
    const estimateCents = maxItems; // reserved up-front; SETTLED to actual output below
    try {
      await rt.budget.check(orgId, "apify", estimateCents);
    } catch (e) {
      this.logger.warn(`Apollo sourcing skipped — budget guard: ${(e as Error).message}`);
      // No reservation was made (check threw) → nothing to settle.
      return { added: 0, total: await candidatePoolSize(this.db), skipped: "budget_exceeded" };
    }

    let items: any[] = [];
    try {
      // Token in the Authorization header, NOT the URL query string (keeps it out of logs/traces).
      const url = `${APIFY_API}/acts/${encodeURIComponent(actor.actorId)}/run-sync-get-dataset-items?maxItems=${maxItems}`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${creds.secret}` },
        body: JSON.stringify(input),
        signal: AbortSignal.timeout(240_000), // Apollo runs can take a few minutes
      });
      if (!res.ok) throw new Error(`Apify run-sync ${res.status}`);
      const body: any = await res.json();
      items = Array.isArray(body) ? body : (body?.items ?? []);
    } catch (e) {
      this.logger.warn(`Apollo sourcing failed: ${(e as Error).message}`);
      await rt.budget.record(orgId, "apify", 0); // settle the reservation to ZERO — a failed run isn't charged
      return { added: 0, total: await candidatePoolSize(this.db), skipped: "apify_run_failed" };
    }

    // Settle the reservation to the ACTUAL output volume (~1¢/result), not the up-front estimate.
    await rt.budget.record(orgId, "apify", items.length);

    const entities = new DatasetProcessor().normalize(items, "apollo");
    const nowIso = new Date().toISOString();
    const fresh = entities.map((e) => entityToCandidate(e, nowIso)).filter((c): c is ScoutCandidate => !!c);
    const total = await upsertCandidatePool(this.db, niche, fresh, ["apollo"]);
    this.logger.log(`Apollo sourcing for "${niche}": +${fresh.length} ICP candidates (pool now ${total})`);
    return { added: fresh.length, total };
  }

  async promote(orgId: string, c: PromoteInput): Promise<{ leadId: string; companyId: string; created: boolean }> {
    const tier = TIER_MAP[c.tier ?? "B"] ?? "B";
    const domain = (c.domain ?? "").trim().toLowerCase() || null;
    const primarySource = (SOURCE_MAP[c.sourceType ?? ""] ?? "manual") as any;

    // Find or create the company (dedup by domain, else by candidate dedupKey).
    let companyId: string | null = null;
    if (domain) {
      const [existing] = await this.db
        .select({ id: schema.companies.id })
        .from(schema.companies)
        .where(and(eq(schema.companies.organizationId, orgId), eq(schema.companies.domain, domain)))
        .limit(1);
      companyId = existing?.id ?? null;
    }
    if (!companyId) {
      const [existing] = await this.db
        .select({ id: schema.companies.id })
        .from(schema.companies)
        .where(and(eq(schema.companies.organizationId, orgId), eq(schema.companies.dedupKey, c.candidateId)))
        .limit(1);
      companyId = existing?.id ?? null;
    }
    if (!companyId) {
      // onConflictDoNothing (no target) absorbs BOTH uq_companies_org_domain AND
      // uq_companies_org_dedup, so a concurrent/bulk promote of the same candidate (or two
      // candidates sharing a domain) can't raise a unique_violation — the loser re-reads.
      const [company] = await this.db
        .insert(schema.companies)
        .values({
          organizationId: orgId,
          tier,
          name: c.name.slice(0, 200),
          domain,
          websiteUrl: domain ? `https://${domain}` : null,
          hasWebsite: !!domain,
          primarySource,
          dedupKey: c.candidateId,
          raw: { leadgenCandidate: { ...c } } as any,
        })
        .onConflictDoNothing()
        .returning({ id: schema.companies.id });
      if (company) {
        companyId = company.id;
      } else {
        // A racing tx already committed the row — re-read by dedupKey, then by domain.
        const [byDedup] = await this.db
          .select({ id: schema.companies.id })
          .from(schema.companies)
          .where(and(eq(schema.companies.organizationId, orgId), eq(schema.companies.dedupKey, c.candidateId)))
          .limit(1);
        companyId = byDedup?.id ?? null;
        if (!companyId && domain) {
          const [byDomain] = await this.db
            .select({ id: schema.companies.id })
            .from(schema.companies)
            .where(and(eq(schema.companies.organizationId, orgId), eq(schema.companies.domain, domain)))
            .limit(1);
          companyId = byDomain?.id ?? null;
        }
        if (!companyId) throw new Error(`promote: company resolve failed for ${c.candidateId}`);
      }
    }

    // One lead per company (uq_leads_org_company) — return the existing one if already promoted.
    const [existingLead] = await this.db
      .select({ id: schema.leads.id })
      .from(schema.leads)
      .where(and(eq(schema.leads.organizationId, orgId), eq(schema.leads.companyId, companyId)))
      .limit(1);
    if (existingLead) {
      this.logger.log(`Candidate ${c.candidateId} already a lead (${existingLead.id})`);
      return { leadId: existingLead.id, companyId, created: false };
    }

    const composite = clampScore(numOr(c.composite, 60));
    const gap = c.gapToPromote || `Multi-agent / AI build for ${c.name}`;
    const [lead] = await this.db
      .insert(schema.leads)
      .values({
        organizationId: orgId,
        companyId,
        tier,
        pipelineStage: "qualified",
        status: "active",
        // analysis already done by the Claude qualifier — skip the website-analysis wait.
        analysisStatus: "done",
        analysisCompletedAt: new Date(),
        overallScore: composite.toFixed(2),
        aiOpportunityScore: clampScore(numOr(c.intent, 60)).toFixed(2),
        budgetScore: (BUDGET_SCORE[c.budget ?? "none"] ?? 30).toFixed(2),
        priorityScore: composite.toFixed(2),
        estMonthlyValueCents: 1_000_000n, // $10k+ ICP floor; refined after enrichment/scoping
        discoveryQuery: c.niche ?? null,
        topOpportunities: [{
          title: gap,
          recommendedService: "Multi-agent / AI build",
          painPoint: (c.intentReasons ?? [])[0] ?? "Production/scale pain post-MVP",
          revenueImpact: "high",
          source: "leadgen-qualifier",
        }] as any,
        suggestedAsset: {
          title: gap, description: gap, type: "ai_build", why: (c.fitReasons ?? [])[0] ?? "",
          // Carry the LinkedIn person handle onto the lead so the L3 outreach executor can find it.
          ...(c.meta?.linkedinHandle ? { linkedin: { handle: c.meta.linkedinHandle, url: c.meta.linkedinUrl ?? null, personName: c.meta.personName ?? null } } : {}),
        } as any,
        lastActivityAt: new Date(),
      })
      // Idempotent under the per-company unique index (concurrent/retried promote of the same company).
      .onConflictDoNothing({ target: [schema.leads.organizationId, schema.leads.companyId] })
      .returning({ id: schema.leads.id });
    if (!lead) {
      const [existing] = await this.db
        .select({ id: schema.leads.id })
        .from(schema.leads)
        .where(and(eq(schema.leads.organizationId, orgId), eq(schema.leads.companyId, companyId)))
        .limit(1);
      if (existing) return { leadId: existing.id, companyId, created: false };
      throw new Error(`promote: lead resolve failed for ${c.candidateId}`);
    }

    this.logger.log(`Promoted candidate ${c.candidateId} → lead ${lead.id} (tier ${tier}, niche "${c.niche ?? "?"}")`);
    return { leadId: lead.id, companyId, created: true };
  }

  /** Run the enrichment waterfall on a promoted lead to find the contact + email. */
  async deepen(orgId: string, leadId: string) {
    const outcome = await this.enrichment.enrichLead(orgId, leadId);
    this.logger.log(`Deepened lead ${leadId}: ${outcome.found ? `contact ${outcome.email ?? "(no email)"}` : "no contact found"}`);
    return outcome;
  }
}

function numOr(n: unknown, fallback: number): number {
  const v = Number(n);
  return Number.isFinite(v) ? v : fallback;
}

/** Clamp a score to the numeric(5,2) range the lead columns accept. */
function clampScore(n: number): number {
  return n < 0 ? 0 : n > 100 ? 100 : n;
}

function normName(name: string): string {
  return name.toLowerCase().replace(/\b(inc|llc|ltd|co|corp|gmbh|labs|technologies|software)\b/g, "").replace(/[^a-z0-9]/g, "").trim();
}

/** Apollo-normalized company → a scout candidate. Returns null when there's no usable identity
 * (no domain AND no real name AND no source id) — so unnamed orgs don't all collapse into one
 * 'unknown' dedupKey and silently merge away. */
function entityToCandidate(e: RawEntity, nowIso: string): ScoutCandidate | null {
  const domain = e.domain ?? null;
  const named = !!e.name && e.name.toLowerCase() !== "unknown";
  const sourceId = (e as any).sourceId ? String((e as any).sourceId) : null;
  const dedupKey = domain ?? (named ? normName(e.name) : (sourceId ? `apollo-${sourceId}` : null));
  if (!dedupKey) return null;
  const displayName = named ? e.name.slice(0, 200) : (domain ?? "Apollo company");
  return {
    candidateId: `c:${dedupKey}`,
    name: displayName,
    domain,
    sourceType: "apollo",
    rawSignals: [{
      class: "firmographic",
      signalText: `Apollo ICP match: ${displayName}${domain ? ` (${domain})` : ""}`,
      source: "apollo",
      matchedAt: nowIso,
    }],
    newestSignalAt: nowIso,
    dedupKey,
  };
}
