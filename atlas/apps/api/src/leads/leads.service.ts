import { Inject, Injectable } from "@nestjs/common";
import { and, desc, asc, eq, lt, isNull } from "drizzle-orm";
import { DRIZZLE } from "../drizzle/drizzle.constants";
import type { Db } from "@atlas/db";
import { schema } from "@atlas/db";
import type { LeadsFilter } from "./leads.dto";

@Injectable()
export class LeadsService {
  constructor(@Inject(DRIZZLE) private readonly db: Db) {}

  async list(orgId: string, filter: LeadsFilter) {
    const conditions = [
      eq(schema.leads.organizationId, orgId),
      isNull(schema.leads.deletedAt),
    ];
    if (filter.tier) {
      conditions.push(eq(schema.leads.tier, filter.tier));
    }
    if (filter.stage) {
      conditions.push(eq(schema.leads.pipelineStage, filter.stage as any));
    }
    if (filter.cursor) {
      conditions.push(lt(schema.leads.createdAt, new Date(filter.cursor)));
    }

    const sortCol = {
      overall_score: schema.leads.overallScore,
      ai_opportunity_score: schema.leads.aiOpportunityScore,
      budget_score: schema.leads.budgetScore,
      created_at: schema.leads.createdAt,
    }[filter.sort] ?? schema.leads.overallScore;

    const orderFn = filter.order === "asc" ? asc : desc;

    const rows = await this.db
      .select({
        id: schema.leads.id,
        tier: schema.leads.tier,
        pipelineStage: schema.leads.pipelineStage,
        status: schema.leads.status,
        overallScore: schema.leads.overallScore,
        aiOpportunityScore: schema.leads.aiOpportunityScore,
        budgetScore: schema.leads.budgetScore,
        priorityScore: schema.leads.priorityScore,
        estMonthlyValueCents: schema.leads.estMonthlyValueCents,
        topOpportunities: schema.leads.topOpportunities,
        createdAt: schema.leads.createdAt,
        companyName: schema.companies.name,
        companyDomain: schema.companies.domain,
        companyIndustry: schema.companies.industry,
        companyCountry: schema.companies.country,
        companyCity: schema.companies.city,
        companyEmployeeCount: schema.companies.employeeCount,
        companyHasWebsite: schema.companies.hasWebsite,
      })
      .from(schema.leads)
      .innerJoin(schema.companies, eq(schema.leads.companyId, schema.companies.id))
      .where(and(...conditions))
      .orderBy(orderFn(sortCol))
      .limit(filter.limit);

    const nextCursor =
      rows.length === filter.limit
        ? rows[rows.length - 1]?.createdAt?.toISOString() ?? null
        : null;

    return {
      data: rows.map((r) => ({
        id: r.id,
        tier: r.tier,
        pipeline_stage: r.pipelineStage,
        status: r.status,
        overall_score: r.overallScore,
        ai_opportunity_score: r.aiOpportunityScore,
        budget_score: r.budgetScore,
        priority_score: r.priorityScore,
        est_monthly_value_cents: r.estMonthlyValueCents?.toString() ?? null,
        top_opportunities: r.topOpportunities,
        created_at: r.createdAt?.toISOString(),
        companies: {
          name: r.companyName,
          domain: r.companyDomain,
          industry: r.companyIndustry,
          country: r.companyCountry,
          city: r.companyCity,
          employee_count: r.companyEmployeeCount,
          has_website: r.companyHasWebsite,
        },
      })),
      meta: { nextCursor, count: rows.length },
    };
  }
}
