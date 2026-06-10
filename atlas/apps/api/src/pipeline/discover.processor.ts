import { Processor, WorkerHost, InjectQueue } from "@nestjs/bullmq";
import { Inject, Logger } from "@nestjs/common";
import type { Job, Queue } from "bullmq";
import { eq, and } from "drizzle-orm";
import { DRIZZLE } from "../drizzle/drizzle.constants";
import type { Db } from "@atlas/db";
import { schema } from "@atlas/db";
import { ApifyClient, ActorRegistry, CredentialStore, buildActorInput } from "@atlas/connectors";
import { sql } from "drizzle-orm";
import { RuntimeService } from "../runtime/runtime.service";
import { AtlasConfigService } from "../config/config.service";
import { ResearchService } from "../discover/research.service";
import { BusinessService } from "../business/business.service";
import { WORKER_OPTS } from "../queue/queue.constants";

interface DiscoverJobData {
  kind?: string;
  organizationId: string;
  tier?: string;
  runId?: string;
  niche?: string;
}

@Processor("discovery", WORKER_OPTS)
export class DiscoverProcessor extends WorkerHost {
  private readonly logger = new Logger(DiscoverProcessor.name);

  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    @InjectQueue("enrich") private readonly enrichQueue: Queue,
    @InjectQueue("analysis") private readonly analysisQueue: Queue,
    private readonly runtimeService: RuntimeService,
    private readonly config: AtlasConfigService,
    private readonly research: ResearchService,
    private readonly business: BusinessService,
  ) {
    super();
  }

  async process(job: Job<DiscoverJobData>): Promise<void> {
    const { organizationId: orgId } = job.data;

    const credStore = new CredentialStore({ db: this.db, encKey: this.config.encKey });
    const creds = await credStore.load(orgId, "apify");
    if (!creds) {
      this.logger.warn(`Org ${orgId}: no Apify credentials connected — cannot discover`);
      return;
    }
    const runtime = this.runtimeService.getRuntime();
    const apify = new ApifyClient(orgId, creds, runtime);

    // Prospect Research mode: pain-based multi-search + AI synthesis.
    if (job.data.kind === "prospect_research") {
      await this.runResearch(orgId, job.data.niche ?? "", apify);
      return;
    }

    this.logger.log(`Discover job ${job.id} for org ${orgId}`);
    const registry = new ActorRegistry(this.db);

    // Pick up this org's queued runs (this job + any siblings).
    const queuedRuns = await this.db
      .select()
      .from(schema.apifyRuns)
      .where(
        and(
          eq(schema.apifyRuns.organizationId, orgId),
          eq(schema.apifyRuns.status, "queued" as any),
        ),
      )
      .limit(20);

    if (queuedRuns.length === 0) {
      this.logger.log(`Org ${orgId}: no queued runs`);
      return;
    }

    for (const run of queuedRuns) {
      await this.runOne(orgId, run, apify, registry);
    }
  }

  private async runOne(orgId: string, run: any, apify: ApifyClient, registry: ActorRegistry) {
    const tier = run.tier ?? "B";
    const input = (run.input ?? {}) as Record<string, unknown>;
    const countries = (input.countries as string[]) ?? [];
    const query = (input.query as string) ?? "";
    const filters = (input.filters as Record<string, any>) ?? {};
    const searchString = query || `businesses in ${countries[0] ?? "United States"}`;
    // Use the planner-chosen source if provided, else default per tier.
    let sourceType = (input.source as string) ?? (tier === "C" ? "twitter" : "google_maps");

    // Resolve actor + start the run, with automatic fallback to web_search when a
    // paid/un-rented actor (e.g. Apollo 403 "actor-is-not-rented") blocks us.
    const startRun = async (src: string) => {
      const actor = await registry.resolve({ orgId, tier, source: src, country: countries[0] });
      if (!actor) throw new Error(`No actor for tier ${tier} / ${src}`);
      // maxItems caps results per run. Apify reserves the run's MAX estimated cost up-front;
      // with 4 tiers running concurrently, a high cap (100) over-reserves and the free tier
      // rejects later runs as "not-enough-usage". 25 keeps all 4 reservations within free credit.
      // Raise this once a paid Apify plan / payment method is added.
      const actorInput = buildActorInput({ source: src, query: searchString, countries, filters, defaultInput: actor.defaultInput, maxItems: 25 });
      await this.db.update(schema.apifyRuns)
        .set({ status: "running" as any, actorRef: actor.id, startedAt: new Date() })
        .where(eq(schema.apifyRuns.id, run.id));
      this.logger.log(`Starting Apify actor "${actor.label}" (source ${src}) for "${searchString}"…`);
      return apify.runActor(actor.actorId, actorInput);
    };

    try {
      let apifyRun;
      try {
        apifyRun = await startRun(sourceType);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        // Apify credit exhausted: EVERY actor (incl. web_search) needs credit, so
        // fallback is pointless — fail fast with an actionable message.
        if (/not-enough-usage|exceed your remaining usage|402/i.test(msg)) {
          throw new Error(
            "Apify credit exhausted — upgrade your Apify plan or wait for the monthly free-credit reset. No source can run without credit.",
          );
        }
        const blocked = /not-rented|403|payment|paid[ -]actor/i.test(msg);
        if (blocked && sourceType !== "web_search") {
          this.logger.warn(`Source "${sourceType}" unavailable (paid actor) — falling back to web_search`);
          sourceType = "web_search";
          apifyRun = await startRun("web_search");
        } else {
          throw err;
        }
      }
      await this.db.update(schema.apifyRuns)
        .set({ apifyRunId: apifyRun.id })
        .where(eq(schema.apifyRuns.id, run.id));

      // Poll until the run finishes (no public webhook in local/dev).
      this.logger.log(`Apify run ${apifyRun.id} started — polling for completion…`);
      const finished = await apify.waitForRun(apifyRun.id, 5000, 300_000);

      if (finished.status !== "SUCCEEDED") {
        await this.db.update(schema.apifyRuns)
          .set({ status: "failed" as any, error: `Apify run ${finished.status}`, finishedAt: new Date() })
          .where(eq(schema.apifyRuns.id, run.id));
        this.logger.warn(`Apify run ${apifyRun.id} ended: ${finished.status}`);
        return;
      }

      await this.db.update(schema.apifyRuns)
        .set({ status: "succeeded" as any, finishedAt: new Date(), itemCount: finished.stats?.itemCount ?? 0 })
        .where(eq(schema.apifyRuns.id, run.id));

      // Create the dataset row + enqueue processing.
      const [ds] = await this.db.insert(schema.apifyDatasets).values({
        organizationId: orgId,
        apifyRunRef: run.id,
        apifyDatasetId: finished.defaultDatasetId,
        status: "queued" as any,
      }).returning({ id: schema.apifyDatasets.id });

      await this.enrichQueue.add("process_dataset", {
        kind: "process_dataset",
        organizationId: orgId,
        datasetRowId: ds.id,
      });

      this.logger.log(`Apify run ${apifyRun.id} SUCCEEDED → dataset ${ds.id} queued for processing`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error(`Run ${run.id} error: ${msg}`);
      await this.db.update(schema.apifyRuns)
        .set({ status: "failed" as any, error: msg, finishedAt: new Date() })
        .where(eq(schema.apifyRuns.id, run.id));
    }
  }

  /**
   * Prospect Research: generate pain-based queries → run multiple web searches →
   * AI-synthesize named prospects with urgency + buying signal → write leads.
   */
  private async runResearch(orgId: string, niche: string, apify: ApifyClient) {
    this.logger.log(`Prospect research for org ${orgId}: "${niche}"`);
    const ctx = await this.business.contextString(orgId);

    // Track this as an apify_run row so the discover-status UI shows it.
    const [run] = await this.db.insert(schema.apifyRuns).values({
      organizationId: orgId, tier: "A" as any, status: "running" as any,
      input: { query: niche, source: "web_search", mode: "prospect_research" },
      startedAt: new Date(),
    }).returning({ id: schema.apifyRuns.id });

    try {
      const queries = await this.research.planQueries(orgId, niche, ctx);
      this.logger.log(`Research queries: ${queries.join(" | ")}`);

      // Run each query through the web-search actor, collecting organic results.
      const actor = await new ActorRegistry(this.db).resolve({ orgId, tier: "A", source: "web_search" });
      if (!actor) throw new Error("No web_search actor configured");

      const collected: { title: string; url: string; snippet: string }[] = [];
      const seenUrls = new Set<string>();
      for (const q of queries.slice(0, 12)) {
        try {
          const apifyRun = await apify.runActor(actor.actorId, {
            ...actor.defaultInput, queries: q, maxPagesPerQuery: 2, resultsPerPage: 20,
          });
          const finished = await apify.waitForRun(apifyRun.id, 4000, 120_000);
          if (finished.status !== "SUCCEEDED") continue;
          await apify.fetchDataset(finished.defaultDatasetId, async (items) => {
            for (const item of items) {
              const organic = ((item as any).organicResults ?? []) as any[];
              for (const r of organic) {
                if (r.title && r.url && !seenUrls.has(r.url)) {
                  seenUrls.add(r.url);
                  collected.push({ title: r.title, url: r.url, snippet: r.description ?? r.snippet ?? "" });
                }
              }
            }
          }, { limit: 60 });
        } catch (e) {
          this.logger.warn(`Research query "${q}" failed: ${e instanceof Error ? e.message : e}`);
        }
      }

      this.logger.log(`Collected ${collected.length} unique SERP results — synthesizing prospects…`);
      const prospects = await this.research.synthesizeAllProspects(orgId, collected, niche, ctx);
      this.logger.log(`Synthesized ${prospects.length} named prospects`);

      let written = 0;
      for (const p of prospects) {
        try {
          await this.writeProspect(orgId, p, niche);
          written++;
        } catch (e) {
          this.logger.warn(`Write prospect "${p.company}" failed: ${e instanceof Error ? e.message : e}`);
        }
      }

      await this.db.update(schema.apifyRuns)
        .set({ status: "succeeded" as any, finishedAt: new Date(), itemCount: written })
        .where(eq(schema.apifyRuns.id, run.id));
      this.logger.log(`Prospect research complete: ${written} leads written`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error(`Research failed: ${msg}`);
      await this.db.update(schema.apifyRuns)
        .set({ status: "failed" as any, error: msg, finishedAt: new Date() })
        .where(eq(schema.apifyRuns.id, run.id));
    }
  }

  private async writeProspect(orgId: string, p: { company: string; domain: string | null; urgency: string; painPoint: string; buyingSignal: string; fitScore: number; gaps: string[]; howWeHelp: string; sizeBand?: string; sourceUrl: string | null }, discoveryQuery: string) {
    // Research leads have no employee data, so map OUR estimated size band → tier
    // (enterprise→A, mid→B, smb→C). This is what makes big companies surface as Tier A.
    const tierFromSize = p.sizeBand === "enterprise" ? "A" : p.sizeBand === "smb" ? "C" : "B";
    const decision = { tier: tierFromSize as "A" | "B" | "C" | "D" };
    const dedupKey = p.domain ? `domain:${p.domain.toLowerCase()}` : `name:${p.company.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()}`;

    const [company] = await this.db.insert(schema.companies).values({
      organizationId: orgId, tier: decision.tier, name: p.company,
      domain: p.domain, websiteUrl: p.domain ? `https://${p.domain}` : null,
      hasWebsite: Boolean(p.domain), primarySource: "web_search" as any,
      sourceRefs: [{ sourceType: "prospect_research", sourceUrl: p.sourceUrl }],
      dedupKey, raw: { painPoint: p.painPoint, buyingSignal: p.buyingSignal, urgency: p.urgency, fitScore: p.fitScore, gaps: p.gaps, howWeHelp: p.howWeHelp },
    }).onConflictDoUpdate({
      target: [schema.companies.organizationId, schema.companies.dedupKey],
      targetWhere: sql`${schema.companies.dedupKey} is not null`,
      set: { updatedAt: sql`now()` },
    }).returning({ id: schema.companies.id });
    if (!company) return;

    // Build opportunity cards from the gaps WE identified + how we'd help.
    const opportunities = [
      ...(p.howWeHelp ? [{ title: "Recommended: " + p.howWeHelp, description: p.painPoint, urgency: p.urgency }] : []),
      ...p.gaps.map((g) => ({ title: g, description: "Gap we can close with AI/automation", urgency: p.urgency })),
    ];

    const [lead] = await this.db.insert(schema.leads).values({
      organizationId: orgId, companyId: company.id, tier: decision.tier,
      pipelineStage: "lead_found", status: "active",
      discoveryQuery, analysisStatus: "queued",
      // Fit score (OUR assessment) becomes the lead's headline score.
      overallScore: String(p.fitScore),
      aiOpportunityScore: String(p.fitScore),
      topOpportunities: opportunities,
    }).onConflictDoNothing().returning({ id: schema.leads.id });

    await this.db.insert(schema.activities).values({
      organizationId: orgId, leadId: lead?.id, actorType: "agent", verb: "prospect_researched",
      meta: { company: p.company, urgency: p.urgency, fitScore: p.fitScore, painPoint: p.painPoint, gaps: p.gaps, howWeHelp: p.howWeHelp, sourceUrl: p.sourceUrl },
    });

    // Start the real website audit chain so research leads get live-site gaps + a score too.
    if (lead?.id && p.domain) {
      await this.analysisQueue.add("website_analysis", {
        kind: "website_analysis",
        organizationId: orgId,
        leadId: lead.id,
        tier: decision.tier,
        payload: {
          companyName: p.company,
          websiteUrl: `https://${p.domain}`,
          hasWebsite: true,
          industry: null,
        },
      });
    }
  }
}
