import { Inject, Injectable } from "@nestjs/common";
import { and, eq, gte, isNull, sql, count, desc } from "drizzle-orm";
import { DRIZZLE } from "../drizzle/drizzle.constants";
import type { Db } from "@atlas/db";
import { schema } from "@atlas/db";

@Injectable()
export class DashboardService {
  constructor(@Inject(DRIZZLE) private readonly db: Db) {}

  async getWidgets(orgId: string) {
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    // New leads by tier (last 7 days).
    const newLeadsByTier = await this.db
      .select({
        tier: schema.leads.tier,
        cnt: count(),
      })
      .from(schema.leads)
      .where(and(
        eq(schema.leads.organizationId, orgId),
        isNull(schema.leads.deletedAt),
        gte(schema.leads.createdAt, sevenDaysAgo),
      ))
      .groupBy(schema.leads.tier);

    // High-intent leads (score >= 80).
    const [highIntent] = await this.db
      .select({ cnt: count() })
      .from(schema.leads)
      .where(and(
        eq(schema.leads.organizationId, orgId),
        isNull(schema.leads.deletedAt),
        gte(schema.leads.overallScore, "80"),
      ));

    // Pipeline revenue by tier.
    const pipelineByTier = await this.db
      .select({
        tier: schema.leads.tier,
        cnt: count(),
        revenue: sql<string>`COALESCE(SUM(${schema.leads.estMonthlyValueCents}), 0)`,
      })
      .from(schema.leads)
      .where(and(
        eq(schema.leads.organizationId, orgId),
        isNull(schema.leads.deletedAt),
        eq(schema.leads.status, "active" as any),
      ))
      .groupBy(schema.leads.tier);

    // AI opportunities count (leads with ai_opportunity_score > 0).
    const [aiOpps] = await this.db
      .select({ cnt: count() })
      .from(schema.leads)
      .where(and(
        eq(schema.leads.organizationId, orgId),
        isNull(schema.leads.deletedAt),
        gte(schema.leads.aiOpportunityScore, "1"),
      ));

    // Emails sent + replies (last 7 days).
    const [emailStats] = await this.db
      .select({
        sent: sql<number>`COUNT(*) FILTER (WHERE direction = 'outbound')`,
        replies: sql<number>`COUNT(*) FILTER (WHERE direction = 'inbound')`,
      })
      .from(schema.emails)
      .where(and(
        eq(schema.emails.organizationId, orgId),
        gte(schema.emails.createdAt, sevenDaysAgo),
      ));

    // Meetings booked (last 7 days).
    const [meetingStats] = await this.db
      .select({ cnt: count() })
      .from(schema.meetings)
      .where(and(
        eq(schema.meetings.organizationId, orgId),
        gte(schema.meetings.createdAt, sevenDaysAgo),
      ));

    // Active saved searches.
    const activeCampaigns = await this.db
      .select({
        id: schema.savedSearches.id,
        name: schema.savedSearches.name,
        cadence: schema.savedSearches.cadence,
        nextRunAt: schema.savedSearches.nextRunAt,
      })
      .from(schema.savedSearches)
      .where(and(
        eq(schema.savedSearches.organizationId, orgId),
        eq(schema.savedSearches.isActive, true),
      ))
      .limit(10);

    // Recent activity.
    const recentActivity = await this.db
      .select()
      .from(schema.activities)
      .where(eq(schema.activities.organizationId, orgId))
      .orderBy(desc(schema.activities.createdAt))
      .limit(10);

    return {
      newLeadsByTier: Object.fromEntries(
        newLeadsByTier.map((r) => [r.tier, Number(r.cnt)]),
      ),
      highIntentCount: Number(highIntent?.cnt ?? 0),
      aiOpportunitiesCount: Number(aiOpps?.cnt ?? 0),
      pipelineByTier: Object.fromEntries(
        pipelineByTier.map((r) => [r.tier, {
          count: Number(r.cnt),
          revenueCents: Number(r.revenue),
        }]),
      ),
      emailsSent: Number(emailStats?.sent ?? 0),
      emailReplies: Number(emailStats?.replies ?? 0),
      meetingsBooked: Number(meetingStats?.cnt ?? 0),
      activeCampaigns,
      recentActivity,
    };
  }
}
