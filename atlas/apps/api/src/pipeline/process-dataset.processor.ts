import { Processor, WorkerHost, InjectQueue } from "@nestjs/bullmq";
import { Inject, Logger } from "@nestjs/common";
import type { Job, Queue } from "bullmq";
import { eq, and, sql } from "drizzle-orm";
import { DRIZZLE } from "../drizzle/drizzle.constants";
import type { Db } from "@atlas/db";
import { schema } from "@atlas/db";
import {
  ApifyClient,
  DatasetProcessor,
  ApifyValidator,
  ApifyDedup,
  ApifyMonitor,
  CredentialStore,
  type RawEntity,
} from "@atlas/connectors";
import { classifyTier } from "@atlas/core";
import { tierPriority } from "@atlas/queue";
import { RuntimeService } from "../runtime/runtime.service";
import { AtlasConfigService } from "../config/config.service";
import { WORKER_OPTS } from "../queue/queue.constants";

interface ProcessDatasetJobData {
  organizationId: string;
  datasetRowId?: string;
}

@Processor("enrich", WORKER_OPTS)
export class ProcessDatasetProcessor extends WorkerHost {
  private readonly logger = new Logger(ProcessDatasetProcessor.name);

  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    @InjectQueue("scoring") private readonly scoringQueue: Queue,
    @InjectQueue("analysis") private readonly analysisQueue: Queue,
    private readonly runtimeService: RuntimeService,
    private readonly config: AtlasConfigService,
  ) {
    super();
  }

  async process(job: Job<ProcessDatasetJobData>): Promise<void> {
    const orgId = job.data.organizationId;
    const monitor = new ApifyMonitor(this.db);
    const processor = new DatasetProcessor();
    const validator = new ApifyValidator();
    const dedup = new ApifyDedup();

    const conditions = [
      eq(schema.apifyDatasets.organizationId, orgId),
      eq(schema.apifyDatasets.status, "queued" as any),
    ];
    if (job.data.datasetRowId) {
      conditions.push(eq(schema.apifyDatasets.id, job.data.datasetRowId));
    }

    const datasets = await this.db
      .select()
      .from(schema.apifyDatasets)
      .where(and(...conditions))
      .limit(10);

    if (datasets.length === 0) return;

    const credStore = new CredentialStore({ db: this.db, encKey: this.config.encKey });
    const creds = await credStore.load(orgId, "apify");
    if (!creds) return;

    const runtime = this.runtimeService.getRuntime();
    const apify = new ApifyClient(orgId, creds, runtime);

    for (const ds of datasets) {
      try {
        await monitor.updateDataset(ds.id, { status: "running" });

        let apifyDatasetId = ds.apifyDatasetId;
        if (!apifyDatasetId || apifyDatasetId === ds.apifyRunRef) {
          const run = await apify.getRun(ds.apifyDatasetId!);
          apifyDatasetId = run.defaultDatasetId;
        }

        const [runRow] = await this.db
          .select({ actorRef: schema.apifyRuns.actorRef, tier: schema.apifyRuns.tier, input: schema.apifyRuns.input })
          .from(schema.apifyRuns)
          .where(eq(schema.apifyRuns.id, ds.apifyRunRef))
          .limit(1);

        // The original search query that produced this run — used to group leads.
        const discoveryQuery = ((runRow?.input as Record<string, unknown> | null)?.query as string) ?? null;

        let sourceType = "google_maps";
        if (runRow?.actorRef) {
          const [actor] = await this.db
            .select({ source: schema.apifyActors.source })
            .from(schema.apifyActors)
            .where(eq(schema.apifyActors.id, runRow.actorRef))
            .limit(1);
          if (actor) sourceType = actor.source;
        }

        let totalItems = 0, processedCount = 0, invalidCount = 0, dedupMergedCount = 0;

        await apify.fetchDataset(apifyDatasetId!, async (rawItems) => {
          totalItems += rawItems.length;
          const entities = processor.normalize(rawItems, sourceType);
          const { valid, invalid } = validator.validate(entities);
          invalidCount += invalid.length;
          const { entities: deduped, mergedCount } = dedup.dedupBatch(valid);
          dedupMergedCount += mergedCount;

          for (const entity of deduped) {
            try {
              const result = await this.upsertEntity(orgId, entity, sourceType, discoveryQuery);
              processedCount++;
              if (result?.leadId) {
                // Start the enrichment chain: website audit → AI opportunity → score.
                // (Falls back to direct scoring only if no website info at all.)
                await this.enqueueAudit(orgId, result.leadId, runRow?.tier ?? "B", entity);
              }
            } catch (err) {
              this.logger.error(`Upsert error for "${entity.name}":`, err);
            }
          }
        });

        await monitor.updateDataset(ds.id, {
          status: "succeeded", itemCount: totalItems,
          processedCount, invalidCount, dedupMergedCount,
        });
        this.logger.log(`Dataset ${ds.id}: ${totalItems} items → ${processedCount} processed`);
      } catch (err) {
        this.logger.error(`Dataset ${ds.id} failed:`, err);
        await monitor.updateDataset(ds.id, { status: "failed" });
      }
    }
  }

  private async upsertEntity(orgId: string, entity: RawEntity, sourceType: string, discoveryQuery: string | null) {
    const dedupKey = (entity as any).dedupKey as string | undefined;
    const decision = classifyTier({
      hasWebsite: entity.hasWebsite,
      employeeCount: entity.employeeCount,
      employeeRange: entity.employeeRange,
      industry: entity.industry,
    });

    const [company] = await this.db
      .insert(schema.companies)
      .values({
        organizationId: orgId, tier: decision.tier, name: entity.name,
        domain: entity.domain, websiteUrl: entity.websiteUrl,
        hasWebsite: entity.hasWebsite, industry: entity.industry,
        employeeCount: entity.employeeCount, employeeRange: entity.employeeRange,
        country: entity.country, region: entity.region, city: entity.city,
        address: entity.address, phone: entity.phone,
        geo: entity.geo ?? undefined, socials: entity.socials ?? {},
        primarySource: sourceType as any, sourceRefs: [{ sourceType }],
        dedupKey, raw: entity.raw,
      })
      .onConflictDoUpdate({
        target: [schema.companies.organizationId, schema.companies.dedupKey],
        // The dedup unique index is PARTIAL (WHERE dedup_key IS NOT NULL) — the
        // ON CONFLICT arbiter must include the same predicate to match it.
        targetWhere: sql`${schema.companies.dedupKey} is not null`,
        set: {
          industry: sql`COALESCE(EXCLUDED.industry, ${schema.companies.industry})`,
          employeeCount: sql`COALESCE(EXCLUDED.employee_count, ${schema.companies.employeeCount})`,
          phone: sql`COALESCE(EXCLUDED.phone, ${schema.companies.phone})`,
          updatedAt: sql`now()`,
        },
      })
      .returning({ id: schema.companies.id });
    if (!company) return null;

    let contactId: string | undefined;
    if (entity.contact?.email || entity.contact?.fullName) {
      const [contact] = await this.db
        .insert(schema.contacts)
        .values({
          organizationId: orgId, companyId: company.id,
          fullName: entity.contact?.fullName, firstName: entity.contact?.firstName,
          lastName: entity.contact?.lastName, title: entity.contact?.title,
          email: entity.contact?.email,
          isDecisionMaker: entity.contact?.isDecisionMaker ?? false,
          source: sourceType as any, sourceRefs: [{ sourceType }], raw: {},
        })
        .onConflictDoNothing()
        .returning({ id: schema.contacts.id });
      contactId = contact?.id;
    }

    const [lead] = await this.db
      .insert(schema.leads)
      .values({
        organizationId: orgId, companyId: company.id,
        primaryContactId: contactId, tier: decision.tier,
        pipelineStage: "lead_found", status: "active", topOpportunities: [],
        discoveryQuery, analysisStatus: "queued",
      })
      .onConflictDoNothing()
      .returning({ id: schema.leads.id });

    await this.db.insert(schema.activities).values({
      organizationId: orgId, actorType: "system", verb: "lead_discovered",
      meta: { company: entity.name, tier: decision.tier, source: sourceType },
    });

    return { companyId: company.id, leadId: lead?.id };
  }

  /**
   * Start the enrichment chain for a new lead: website audit → AI opportunity → score.
   * The website agent fetches the live site, detects gaps (chatbot/booking/etc.), then the
   * opportunity agent turns gaps into revenue-impact opportunities and triggers scoring.
   */
  private async enqueueAudit(orgId: string, leadId: string, tier: string, entity: RawEntity) {
    await this.analysisQueue.add("website_analysis", {
      kind: "website_analysis",
      organizationId: orgId,
      leadId,
      tier,
      payload: {
        companyName: entity.name,
        websiteUrl: entity.websiteUrl,
        hasWebsite: entity.hasWebsite,
        industry: entity.industry,
      },
    });
  }
}
