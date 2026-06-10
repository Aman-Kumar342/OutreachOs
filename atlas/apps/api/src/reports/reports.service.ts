import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import { and, eq, desc } from "drizzle-orm";
import { InjectQueue } from "@nestjs/bullmq";
import type { Queue } from "bullmq";
import { DRIZZLE } from "../drizzle/drizzle.constants";
import type { Db } from "@atlas/db";
import { schema } from "@atlas/db";

@Injectable()
export class ReportsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    @InjectQueue("reports") private readonly reportsQueue: Queue,
  ) {}

  async list(orgId: string, kind?: string) {
    const conditions = [eq(schema.researchReports.organizationId, orgId)];
    if (kind) conditions.push(eq(schema.researchReports.kind, kind as any));

    return this.db
      .select()
      .from(schema.researchReports)
      .where(and(...conditions))
      .orderBy(desc(schema.researchReports.createdAt))
      .limit(50);
  }

  async getById(orgId: string, id: string) {
    const [report] = await this.db
      .select()
      .from(schema.researchReports)
      .where(and(
        eq(schema.researchReports.id, id),
        eq(schema.researchReports.organizationId, orgId),
      ))
      .limit(1);
    if (!report) throw new NotFoundException("Report not found");
    return report;
  }

  async getTrends(orgId: string) {
    return this.db
      .select()
      .from(schema.trendReports)
      .where(eq(schema.trendReports.organizationId, orgId))
      .orderBy(desc(schema.trendReports.createdAt))
      .limit(20);
  }

  async triggerMarketResearch(orgId: string, industries: string[]) {
    await this.reportsQueue.add("market_research", {
      kind: "market_research",
      organizationId: orgId,
      payload: { industries, reportKind: "daily" },
    });
    return { queued: true };
  }

  async triggerNewsletter(orgId: string, kind: "daily" | "weekly" = "weekly") {
    await this.reportsQueue.add("newsletter", {
      kind: "newsletter",
      organizationId: orgId,
      payload: { kind, trendSignals: [], industryInsights: [] },
    });
    return { queued: true };
  }
}
