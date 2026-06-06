/**
 * Sub-layer 7 — Monitoring Layer.
 * Tracks apify_runs and apify_datasets status, item counts, cost, error rates.
 * Provides alerting hooks (Sentry / dashboard notifications on failures).
 */
import { eq } from "drizzle-orm";

export interface RunUpdate {
  status: "queued" | "running" | "succeeded" | "failed" | "partial" | "canceled";
  itemCount?: number;
  costCents?: number;
  error?: string;
  startedAt?: Date;
  finishedAt?: Date;
}

export interface DatasetUpdate {
  status: "queued" | "running" | "succeeded" | "failed";
  itemCount?: number;
  processedCount?: number;
  invalidCount?: number;
  dedupMergedCount?: number;
}

export class ApifyMonitor {
  private db: any;

  constructor(db: any) {
    this.db = db;
  }

  async updateRun(runRowId: string, update: RunUpdate): Promise<void> {
    const { schema } = await import("@atlas/db");
    await this.db
      .update(schema.apifyRuns)
      .set({
        status: update.status as any,
        itemCount: update.itemCount,
        costCents: update.costCents != null ? BigInt(update.costCents) : undefined,
        error: update.error,
        startedAt: update.startedAt,
        finishedAt: update.finishedAt,
      })
      .where(eq(schema.apifyRuns.id, runRowId));
  }

  async updateDataset(datasetRowId: string, update: DatasetUpdate): Promise<void> {
    const { schema } = await import("@atlas/db");
    await this.db
      .update(schema.apifyDatasets)
      .set({
        status: update.status as any,
        itemCount: update.itemCount,
        processedCount: update.processedCount,
        invalidCount: update.invalidCount,
        dedupMergedCount: update.dedupMergedCount,
      })
      .where(eq(schema.apifyDatasets.id, datasetRowId));
  }

  /** Check for actor runs that started > maxAge ago and are still "running" — likely stuck. */
  async findStaleRuns(orgId: string, maxAgeMs = 3_600_000): Promise<string[]> {
    const { schema } = await import("@atlas/db");
    const { and, eq, lt } = await import("drizzle-orm");
    const cutoff = new Date(Date.now() - maxAgeMs);
    const rows = await this.db
      .select({ id: schema.apifyRuns.id })
      .from(schema.apifyRuns)
      .where(
        and(
          eq(schema.apifyRuns.organizationId, orgId),
          eq(schema.apifyRuns.status, "running" as any),
          lt(schema.apifyRuns.startedAt, cutoff),
        ),
      );
    return rows.map((r: any) => r.id as string);
  }
}
