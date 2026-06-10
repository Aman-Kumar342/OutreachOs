import { Inject, Injectable, BadRequestException } from "@nestjs/common";
import { and, eq, isNull, sql, count } from "drizzle-orm";
import { DRIZZLE } from "../drizzle/drizzle.constants";
import type { Db } from "@atlas/db";
import { schema } from "@atlas/db";
import { canTransition, PIPELINE_STAGES, type PipelineStage } from "@atlas/core";

@Injectable()
export class CrmService {
  constructor(@Inject(DRIZZLE) private readonly db: Db) {}

  /** Get pipeline board data: leads grouped by stage, optionally filtered by tier. */
  async getPipeline(orgId: string, tierFilter?: string) {
    const conditions = [
      eq(schema.leads.organizationId, orgId),
      isNull(schema.leads.deletedAt),
      eq(schema.leads.status, "active" as any),
    ];
    if (tierFilter) {
      conditions.push(eq(schema.leads.tier, tierFilter as any));
    }

    const rows = await this.db
      .select({
        id: schema.leads.id,
        tier: schema.leads.tier,
        pipelineStage: schema.leads.pipelineStage,
        overallScore: schema.leads.overallScore,
        priorityScore: schema.leads.priorityScore,
        estMonthlyValueCents: schema.leads.estMonthlyValueCents,
        companyName: schema.companies.name,
        companyDomain: schema.companies.domain,
        companyIndustry: schema.companies.industry,
      })
      .from(schema.leads)
      .innerJoin(schema.companies, eq(schema.leads.companyId, schema.companies.id))
      .where(and(...conditions))
      .orderBy(schema.leads.priorityScore);

    // Group by stage.
    const board: Record<string, typeof rows> = {};
    for (const stage of PIPELINE_STAGES) {
      board[stage] = [];
    }
    for (const row of rows) {
      const stage = row.pipelineStage as string;
      if (board[stage]) board[stage].push(row);
    }
    return board;
  }

  /** Per-tier pipeline metrics: count + total revenue potential per stage. */
  async getMetrics(orgId: string) {
    const rows = await this.db
      .select({
        tier: schema.leads.tier,
        stage: schema.leads.pipelineStage,
        cnt: count(),
        revenue: sql<string>`COALESCE(SUM(${schema.leads.estMonthlyValueCents}), 0)`,
      })
      .from(schema.leads)
      .where(
        and(
          eq(schema.leads.organizationId, orgId),
          isNull(schema.leads.deletedAt),
          eq(schema.leads.status, "active" as any),
        ),
      )
      .groupBy(schema.leads.tier, schema.leads.pipelineStage);

    return rows.map((r) => ({
      tier: r.tier,
      stage: r.stage,
      count: Number(r.cnt),
      revenueCents: Number(r.revenue),
    }));
  }

  /** Move a lead to a new pipeline stage. Validates the transition. */
  async moveStage(orgId: string, leadId: string, newStage: string) {
    const [lead] = await this.db
      .select({ id: schema.leads.id, stage: schema.leads.pipelineStage })
      .from(schema.leads)
      .where(and(eq(schema.leads.id, leadId), eq(schema.leads.organizationId, orgId)))
      .limit(1);

    if (!lead) throw new BadRequestException("Lead not found");

    if (!canTransition(lead.stage as PipelineStage, newStage as PipelineStage)) {
      throw new BadRequestException(
        `Cannot move from "${lead.stage}" to "${newStage}"`,
      );
    }

    await this.db.transaction(async (tx) => {
      await tx
        .update(schema.leads)
        .set({ pipelineStage: newStage as any, lastActivityAt: new Date() })
        .where(eq(schema.leads.id, leadId));

      await tx.insert(schema.activities).values({
        organizationId: orgId,
        leadId,
        actorType: "user",
        verb: "stage_changed",
        meta: { from: lead.stage, to: newStage },
      });
    });

    return { id: leadId, previousStage: lead.stage, newStage };
  }
}
