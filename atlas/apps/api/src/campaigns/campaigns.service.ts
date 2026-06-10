import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import { and, eq, desc } from "drizzle-orm";
import { InjectQueue } from "@nestjs/bullmq";
import type { Queue } from "bullmq";
import { DRIZZLE } from "../drizzle/drizzle.constants";
import type { Db } from "@atlas/db";
import { schema } from "@atlas/db";
import { z } from "zod";

export const CreateCampaignSchema = z.object({
  name: z.string().min(1),
  tiers: z.array(z.enum(["A", "B", "C", "D"])).min(1),
  countries: z.array(z.string()).default([]),
  aiGaps: z.array(z.string()).default([]),
  minScore: z.number().int().min(0).max(100).default(0),
  query: z.string().optional(),
  cadence: z.enum(["manual", "daily", "weekly"]).default("manual"),
  cron: z.string().optional(),
  timezone: z.string().default("UTC"),
});

export const UpdateCampaignSchema = CreateCampaignSchema.partial().extend({
  isActive: z.boolean().optional(),
});

@Injectable()
export class CampaignsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    @InjectQueue("schedule") private readonly scheduleQueue: Queue,
  ) {}

  async list(orgId: string) {
    return this.db
      .select()
      .from(schema.savedSearches)
      .where(eq(schema.savedSearches.organizationId, orgId))
      .orderBy(desc(schema.savedSearches.createdAt));
  }

  async getById(orgId: string, id: string) {
    const [row] = await this.db
      .select()
      .from(schema.savedSearches)
      .where(and(eq(schema.savedSearches.id, id), eq(schema.savedSearches.organizationId, orgId)))
      .limit(1);
    if (!row) throw new NotFoundException("Campaign not found");
    return row;
  }

  async create(orgId: string, userId: string, data: z.infer<typeof CreateCampaignSchema>) {
    const [row] = await this.db
      .insert(schema.savedSearches)
      .values({
        organizationId: orgId,
        name: data.name,
        tiers: data.tiers as any,
        countries: data.countries,
        aiGaps: data.aiGaps,
        minScore: data.minScore,
        query: data.query,
        cadence: data.cadence as any,
        cron: data.cron,
        timezone: data.timezone,
        isActive: true,
        createdBy: userId,
      })
      .returning();

    if (data.cadence !== "manual") {
      await this.registerSchedule(row);
    }
    return row;
  }

  /** Default cron when the user picks a cadence but doesn't type a cron expression. */
  private defaultCron(cadence: string): string | null {
    if (cadence === "daily") return "0 8 * * *"; // 08:00 every day
    if (cadence === "weekly") return "0 8 * * 1"; // 08:00 every Monday
    return null;
  }

  async update(orgId: string, id: string, data: z.infer<typeof UpdateCampaignSchema>) {
    const existing = await this.getById(orgId, id);
    const [updated] = await this.db
      .update(schema.savedSearches)
      .set({
        ...(data.name !== undefined && { name: data.name }),
        ...(data.tiers !== undefined && { tiers: data.tiers as any }),
        ...(data.countries !== undefined && { countries: data.countries }),
        ...(data.aiGaps !== undefined && { aiGaps: data.aiGaps }),
        ...(data.minScore !== undefined && { minScore: data.minScore }),
        ...(data.query !== undefined && { query: data.query }),
        ...(data.cadence !== undefined && { cadence: data.cadence as any }),
        ...(data.cron !== undefined && { cron: data.cron }),
        ...(data.timezone !== undefined && { timezone: data.timezone }),
        ...(data.isActive !== undefined && { isActive: data.isActive }),
      })
      .where(and(eq(schema.savedSearches.id, id), eq(schema.savedSearches.organizationId, orgId)))
      .returning();

    // Re-register (or tear down) the cron schedule to match the new state.
    if (updated.cadence !== "manual" && updated.isActive) {
      await this.registerSchedule(updated);
    } else {
      await this.unregisterSchedule(id);
    }
    return updated;
  }

  async runNow(orgId: string, id: string) {
    const campaign = await this.getById(orgId, id);
    await this.scheduleQueue.add("run_campaign", {
      kind: "discover",
      organizationId: orgId,
      savedSearchId: id,
      tiers: campaign.tiers,
      countries: campaign.countries,
      query: campaign.query,
    });
    await this.db
      .update(schema.savedSearches)
      .set({ lastRunAt: new Date() })
      .where(eq(schema.savedSearches.id, id));
    return { queued: true };
  }

  async remove(orgId: string, id: string) {
    await this.unregisterSchedule(id);
    await this.db
      .delete(schema.savedSearches)
      .where(and(eq(schema.savedSearches.id, id), eq(schema.savedSearches.organizationId, orgId)));
  }

  private async unregisterSchedule(id: string) {
    try {
      await this.scheduleQueue.removeJobScheduler(`campaign:${id}`);
    } catch {
      /* no scheduler registered — ignore */
    }
  }

  private async registerSchedule(campaign: any) {
    const pattern = campaign.cron || this.defaultCron(campaign.cadence);
    if (!pattern) return;
    await this.scheduleQueue.upsertJobScheduler(
      `campaign:${campaign.id}`,
      { pattern, tz: campaign.timezone ?? "UTC" },
      {
        name: "run_campaign",
        data: {
          kind: "discover",
          organizationId: campaign.organizationId,
          savedSearchId: campaign.id,
          tiers: campaign.tiers,
          countries: campaign.countries,
          query: campaign.query,
        },
      },
    );
  }
}
