import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Inject, Logger } from "@nestjs/common";
import type { Job } from "bullmq";
import { eq } from "drizzle-orm";
import { DRIZZLE } from "../drizzle/drizzle.constants";
import type { Db } from "@atlas/db";
import { schema } from "@atlas/db";
import { DiscoverService } from "../discover/discover.service";
import { WORKER_OPTS } from "../queue/queue.constants";

interface RunCampaignJob {
  kind: string;
  organizationId: string;
  savedSearchId: string;
}

/**
 * Consumes the "schedule" queue — both "Run now" (CampaignsService.runNow) and the
 * BullMQ cron job schedulers registered per saved search. Without this, scheduled
 * campaigns silently did nothing (jobs were enqueued but never processed).
 *
 * Routes by the saved search's filters.mode:
 *  - "research" → Prospect Research agent (pain-based search + AI fit synthesis) — best for big companies.
 *  - default    → standard Apify discovery via DiscoverService.createRuns.
 */
@Processor("schedule", WORKER_OPTS)
export class ScheduleProcessor extends WorkerHost {
  private readonly logger = new Logger(ScheduleProcessor.name);

  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    private readonly discover: DiscoverService,
  ) {
    super();
  }

  async process(job: Job<RunCampaignJob>): Promise<void> {
    const { organizationId: orgId, savedSearchId } = job.data;
    if (!savedSearchId) return;

    const [s] = await this.db
      .select()
      .from(schema.savedSearches)
      .where(eq(schema.savedSearches.id, savedSearchId))
      .limit(1);

    if (!s) {
      this.logger.warn(`Saved search ${savedSearchId} not found — skipping`);
      return;
    }
    if (!s.isActive) {
      this.logger.log(`Saved search "${s.name}" is paused — skipping scheduled run`);
      return;
    }

    const filters = (s.filters ?? {}) as Record<string, any>;

    try {
      if (filters.mode === "research" && s.query) {
        await this.discover.queueResearch(orgId, s.query);
        this.logger.log(`Scheduled RESEARCH for "${s.query}" (campaign "${s.name}")`);
      } else {
        const source = ["apollo", "google_maps", "linkedin", "twitter", "facebook", "directory"].includes(filters.source)
          ? filters.source
          : undefined;
        await this.discover.createRuns(orgId, {
          tiers: s.tiers as any,
          countries: s.countries ?? [],
          aiGaps: s.aiGaps ?? [],
          minScore: s.minScore ?? 0,
          query: s.query ?? undefined,
          source,
          filters,
        });
        this.logger.log(`Scheduled DISCOVERY for campaign "${s.name}" (tiers ${s.tiers.join(",")})`);
      }
    } finally {
      // Always advance lastRunAt so the campaigns UI reflects the run.
      await this.db
        .update(schema.savedSearches)
        .set({ lastRunAt: new Date() })
        .where(eq(schema.savedSearches.id, savedSearchId));
    }
  }
}
