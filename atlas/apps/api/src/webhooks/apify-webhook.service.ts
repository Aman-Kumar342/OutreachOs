import { Inject, Injectable, Logger } from "@nestjs/common";
import { eq } from "drizzle-orm";
import { DRIZZLE } from "../drizzle/drizzle.constants";
import type { Db } from "@atlas/db";
import { schema } from "@atlas/db";

@Injectable()
export class ApifyWebhookService {
  private readonly logger = new Logger(ApifyWebhookService.name);

  constructor(@Inject(DRIZZLE) private readonly db: Db) {}

  async handleRunFinished(payload: {
    eventType?: string;
    actorRunId: string;
  }) {
    const { eventType, actorRunId } = payload;

    const [run] = await this.db
      .select({
        id: schema.apifyRuns.id,
        organizationId: schema.apifyRuns.organizationId,
        tier: schema.apifyRuns.tier,
      })
      .from(schema.apifyRuns)
      .where(eq(schema.apifyRuns.apifyRunId, actorRunId))
      .limit(1);

    if (!run) {
      this.logger.warn(`Unknown Apify run: ${actorRunId}`);
      return { ok: true, ignored: true };
    }

    const failed = eventType?.includes("FAILED") || eventType?.includes("ABORTED");
    const newStatus = failed ? "failed" : "succeeded";

    await this.db
      .update(schema.apifyRuns)
      .set({
        status: newStatus as any,
        finishedAt: new Date(),
        error: failed ? (eventType ?? "unknown failure") : null,
      })
      .where(eq(schema.apifyRuns.id, run.id));

    if (failed) {
      this.logger.warn(`Apify run ${actorRunId} ${eventType}`);
      return { ok: true, status: newStatus };
    }

    const [dataset] = await this.db
      .insert(schema.apifyDatasets)
      .values({
        organizationId: run.organizationId,
        apifyRunRef: run.id,
        apifyDatasetId: actorRunId,
        status: "queued" as any,
      })
      .returning({ id: schema.apifyDatasets.id });

    // Phase C: enqueue process_dataset BullMQ job here

    this.logger.log(`Apify run ${actorRunId} succeeded → dataset ${dataset?.id} queued`);
    return { ok: true, status: newStatus, datasetId: dataset?.id };
  }
}
