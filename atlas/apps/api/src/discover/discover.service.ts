import { Inject, Injectable } from "@nestjs/common";
import { InjectQueue } from "@nestjs/bullmq";
import type { Queue } from "bullmq";
import { eq, desc, and } from "drizzle-orm";
import { DRIZZLE } from "../drizzle/drizzle.constants";
import type { Db } from "@atlas/db";
import { schema } from "@atlas/db";
import { tierPriority } from "@atlas/queue";
import type { DiscoverInput } from "./discover.dto";

@Injectable()
export class DiscoverService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    @InjectQueue("discovery") private readonly discoveryQueue: Queue,
  ) {}

  /**
   * Creates apify_run rows (one per tier) AND enqueues a BullMQ discovery job
   * for each so the DiscoverProcessor actually starts the Apify run.
   */
  async createRuns(orgId: string, input: DiscoverInput) {
    const runIds: string[] = [];

    for (const tier of input.tiers) {
      const [run] = await this.db
        .insert(schema.apifyRuns)
        .values({
          organizationId: orgId,
          tier: tier as any,
          status: "queued" as any,
          input: {
            tiers: [tier],
            countries: input.countries,
            aiGaps: input.aiGaps,
            minScore: input.minScore,
            query: input.query,
            source: input.source,
            filters: input.filters,
          },
        })
        .returning({ id: schema.apifyRuns.id });

      if (run) {
        runIds.push(run.id);
        // Enqueue the discovery job (BullMQ: lower number = higher priority).
        await this.discoveryQueue.add(
          "discover",
          { kind: "discover", organizationId: orgId, tier, runId: run.id },
          { priority: 5000 - tierPriority(tier as any, 50) },
        );
      }
    }

    return { runIds, tiers: input.tiers };
  }

  /** Enqueue a Prospect Research run (pain-based multi-search + AI synthesis). */
  async queueResearch(orgId: string, niche: string) {
    await this.discoveryQueue.add("prospect_research", {
      kind: "prospect_research",
      organizationId: orgId,
      niche,
    });
    return { queued: true };
  }

  /**
   * Retry a failed/canceled discovery run. Research runs re-queue the research agent;
   * standard runs are reset to "queued" and re-enqueued (the processor reprocesses them).
   */
  async retryRun(orgId: string, runId: string) {
    const [run] = await this.db
      .select()
      .from(schema.apifyRuns)
      .where(and(eq(schema.apifyRuns.id, runId), eq(schema.apifyRuns.organizationId, orgId)))
      .limit(1);
    if (!run) return { retried: false, error: "Run not found" };

    const input = (run.input ?? {}) as Record<string, any>;

    // Research run → re-run the prospect research agent with the same niche.
    if (input.mode === "prospect_research" && input.query) {
      await this.queueResearch(orgId, input.query);
      return { retried: true, mode: "research" };
    }

    // Standard discovery → reset this row to queued and re-enqueue.
    await this.db
      .update(schema.apifyRuns)
      .set({
        status: "queued" as any,
        error: null,
        finishedAt: null,
        startedAt: null,
        apifyRunId: null,
        itemCount: 0,
      })
      .where(eq(schema.apifyRuns.id, runId));

    await this.discoveryQueue.add(
      "discover",
      { kind: "discover", organizationId: orgId, tier: run.tier, runId },
      { priority: 5000 - tierPriority((run.tier as any) ?? "B", 50) },
    );
    return { retried: true, mode: "discovery" };
  }

  /** Recent discovery runs for the org, for live status display. */
  async recentRuns(orgId: string, limit = 12) {
    const rows = await this.db
      .select({
        id: schema.apifyRuns.id,
        tier: schema.apifyRuns.tier,
        status: schema.apifyRuns.status,
        itemCount: schema.apifyRuns.itemCount,
        input: schema.apifyRuns.input,
        error: schema.apifyRuns.error,
        createdAt: schema.apifyRuns.createdAt,
        finishedAt: schema.apifyRuns.finishedAt,
      })
      .from(schema.apifyRuns)
      .where(eq(schema.apifyRuns.organizationId, orgId))
      .orderBy(desc(schema.apifyRuns.createdAt))
      .limit(limit);

    return rows.map((r) => ({
      id: r.id,
      tier: r.tier,
      status: r.status,
      itemCount: r.itemCount ?? 0,
      query: (r.input as any)?.query ?? null,
      error: r.error,
      createdAt: r.createdAt?.toISOString(),
      finishedAt: r.finishedAt?.toISOString() ?? null,
    }));
  }
}
