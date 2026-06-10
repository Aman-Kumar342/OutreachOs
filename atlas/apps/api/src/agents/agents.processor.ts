import { Processor, WorkerHost, InjectQueue } from "@nestjs/bullmq";
import { Inject, Logger } from "@nestjs/common";
import type { Job, Queue } from "bullmq";
import { and, eq, ne, sql } from "drizzle-orm";
import { DRIZZLE } from "../drizzle/drizzle.constants";
import type { Db } from "@atlas/db";
import { schema } from "@atlas/db";
import { tierPriority } from "@atlas/queue";
import { AnalysisControlService } from "./analysis-control.service";
import { EnrichmentService } from "../enrichment/enrichment.service";
import { AgentRunnerService } from "./agent-runner.service";
import { ModelResolverService } from "./model-resolver.service";
import { buildWebsiteAnalysisGraph } from "./graphs/website-analysis.graph";
import { buildAIOpportunityGraph } from "./graphs/ai-opportunity.graph";
import { buildOutreachGraph } from "./graphs/outreach.graph";
import { buildCompetitorIntelGraph } from "./graphs/competitor-intel.graph";
import { buildSocialIntelGraph } from "./graphs/social-intel.graph";
import { buildMarketResearchGraph } from "./graphs/market-research.graph";
import { buildNewsletterGraph } from "./graphs/newsletter.graph";
import { buildLeadDiscoveryGraph } from "./graphs/lead-discovery.graph";
import { buildICPGraph } from "./graphs/icp.graph";
import { WORKER_OPTS } from "../queue/queue.constants";

interface AgentJobData {
  kind: string;
  organizationId: string;
  leadId?: string;
  tier?: string;
  payload: Record<string, unknown>;
}

/**
 * Replace any leftover sign-off placeholders ([Your Name], [Agency], {{company}}, …) with the real
 * sender + agency so drafts are ready to send without manual editing. Agency/company patterns run
 * first so "[Company Name]" doesn't get caught by the name rule.
 */
function fillSignature(text: string | null | undefined, senderName: string, agencyName: string): string | null {
  if (!text) return (text ?? null) as string | null;
  return text
    .replace(/\[[^\]]*(agency|company|business|firm)[^\]]*\]/gi, agencyName)
    .replace(/\{\{?\s*(agency|company|business)\s*\}?\}/gi, agencyName)
    .replace(/\[[^\]]*name[^\]]*\]/gi, senderName)
    .replace(/\{\{?\s*(name|sender|your[_\s]?name)\s*\}?\}/gi, senderName)
    .replace(/\[(sender|signature|sign[- ]?off)\]/gi, senderName);
}

/** Processes analysis, opportunity, outreach, and reports queue agent jobs. */
@Processor("analysis", WORKER_OPTS)
export class AnalysisAgentProcessor extends WorkerHost {
  private readonly logger = new Logger(AnalysisAgentProcessor.name);

  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    private readonly runner: AgentRunnerService,
    private readonly models: ModelResolverService,
    private readonly control: AnalysisControlService,
    @InjectQueue("opportunity") private readonly opportunityQueue: Queue,
  ) {
    super();
  }

  async process(job: Job<AgentJobData>): Promise<void> {
    const { kind, organizationId, leadId, tier, payload } = job.data;

    const graph = await this.resolveGraph(kind, organizationId);
    if (!graph) {
      this.logger.warn(`Unknown agent kind for analysis queue: ${kind}`);
      return;
    }

    // Stop All: skip jobs that were queued before a stop request.
    if (kind === "website_analysis" && leadId && this.control.isStopped(organizationId, job.timestamp)) {
      await this.db.update(schema.leads).set({ analysisStatus: null }).where(eq(schema.leads.id, leadId));
      return;
    }

    if (kind === "website_analysis" && leadId) {
      await this.db.update(schema.leads).set({ analysisStatus: "analyzing" }).where(eq(schema.leads.id, leadId));
    }

    try {
      const result = await this.runner.run(graph, {
        orgId: organizationId,
        agentKind: kind,
        leadId,
        tier,
        payload,
      });

      // If Stop All fired while this job was running, abort the chain (don't persist/score).
      if (kind === "website_analysis" && leadId && this.control.isStopped(organizationId, job.timestamp)) {
        await this.db.update(schema.leads).set({ analysisStatus: null }).where(eq(schema.leads.id, leadId));
        return;
      }

      // Persist results based on agent type, then chain to AI-opportunity detection.
      if (kind === "website_analysis" && leadId) {
        await this.persistWebsiteAudit(organizationId, leadId, result.data as any, result.agentRunId);
        await this.chainOpportunity(organizationId, leadId, tier, result.data as any);
      }

      this.logger.log(`Agent ${kind} completed for lead ${leadId ?? "n/a"} (${result.latencyMs}ms)`);
    } catch (err) {
      if (kind === "website_analysis" && leadId) {
        await this.db.update(schema.leads).set({ analysisStatus: "failed" }).where(eq(schema.leads.id, leadId));
      }
      throw err;
    }
  }

  /** After a website audit, enqueue AI-opportunity detection using the real audit evidence. */
  private async chainOpportunity(orgId: string, leadId: string, tier: string | undefined, audit: any) {
    const [row] = await this.db
      .select({
        name: schema.companies.name,
        industry: schema.companies.industry,
        hasWebsite: schema.companies.hasWebsite,
      })
      .from(schema.leads)
      .innerJoin(schema.companies, eq(schema.leads.companyId, schema.companies.id))
      .where(eq(schema.leads.id, leadId))
      .limit(1);
    if (!row) return;

    await this.opportunityQueue.add("ai_opportunity", {
      kind: "ai_opportunity",
      organizationId: orgId,
      leadId,
      tier,
      payload: {
        companyName: row.name,
        industry: row.industry,
        hasWebsite: row.hasWebsite,
        detectedSystems: audit?.detectedSystems ?? {},
        websiteFindings: audit?.findings ?? {},
        buyingSignals: [],
      },
    });
  }

  private async resolveGraph(kind: string, orgId: string) {
    if (!["website_analysis", "social_intel", "competitor_intel"].includes(kind)) return null;
    const model = await this.models.resolve(kind, orgId);
    switch (kind) {
      case "website_analysis": return buildWebsiteAnalysisGraph(model);
      case "social_intel": return buildSocialIntelGraph(model);
      case "competitor_intel": return buildCompetitorIntelGraph(model);
      default: return null;
    }
  }

  private async persistWebsiteAudit(orgId: string, leadId: string, data: any, agentRunId: string) {
    const [lead] = await this.db
      .select({ companyId: schema.leads.companyId, tier: schema.leads.tier })
      .from(schema.leads)
      .where(eq(schema.leads.id, leadId))
      .limit(1);
    if (!lead) return;

    const [company] = await this.db
      .select({ hasWebsite: schema.companies.hasWebsite })
      .from(schema.companies)
      .where(eq(schema.companies.id, lead.companyId))
      .limit(1);

    await this.db.insert(schema.websiteAudits).values({
      organizationId: orgId,
      companyId: lead.companyId,
      leadId,
      hasWebsite: company?.hasWebsite ?? true,
      healthScore: String(data.healthScore ?? 0),
      seoScore: String(data.seoScore ?? 0),
      conversionScore: String(data.conversionScore ?? 0),
      aiOpportunityScore: String(data.aiOpportunityScore ?? 0),
      mobileScore: String(data.mobileScore ?? 0),
      findings: data.findings ?? {},
      detectedSystems: data.detectedSystems ?? {},
      opportunities: data.opportunities ?? [],
      agentRunId,
    });
  }
}

@Processor("opportunity", WORKER_OPTS)
export class OpportunityAgentProcessor extends WorkerHost {
  private readonly logger = new Logger(OpportunityAgentProcessor.name);

  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    private readonly runner: AgentRunnerService,
    private readonly models: ModelResolverService,
    private readonly control: AnalysisControlService,
    @InjectQueue("scoring") private readonly scoringQueue: Queue,
    @InjectQueue("outreach") private readonly outreachQueue: Queue,
  ) {
    super();
  }

  async process(job: Job<AgentJobData>): Promise<void> {
    const { organizationId, leadId, tier, payload } = job.data;

    // Stop All: abort if a stop was requested before this job.
    if (leadId && this.control.isStopped(organizationId, job.timestamp)) {
      await this.db.update(schema.leads).set({ analysisStatus: null }).where(eq(schema.leads.id, leadId));
      return;
    }

    const model = await this.models.resolve("ai_opportunity", organizationId);
    const graph = buildAIOpportunityGraph(model);
    const result = await this.runner.run(graph, {
      orgId: organizationId,
      agentKind: "ai_opportunity",
      leadId,
      tier,
      payload,
    });

    if (leadId) {
      const data = result.data as any;
      const aiOpp = Number(data.aiOpportunityScore ?? 0);
      await this.db
        .update(schema.leads)
        .set({
          aiOpportunityScore: String(aiOpp),
          topOpportunities: (data.opportunities ?? []).slice(0, 5),
          estMonthlyValueCents: BigInt(data.totalRevenueImpactCents ?? 0),
        })
        .where(eq(schema.leads.id, leadId));

      // Chain to scoring with REAL dimensions derived from the opportunity assessment,
      // so the lead finally gets a meaningful overall score (not all-zeros).
      const tb = tier === "A" ? 90 : tier === "B" ? 70 : tier === "C" ? 50 : 40;
      await this.scoringQueue.add(
        "score",
        {
          kind: "score",
          organizationId,
          leadId,
          dimensions: {
            icp: tb,
            opportunity: aiOpp,
            budget: tb,
            aiReadiness: Math.max(20, 100 - aiOpp),
            automationPotential: aiOpp,
          },
        },
        { priority: 5000 - tierPriority((tier as any) ?? "B", 50) },
      );

      // Mark the lead's enrichment complete so the UI can show "Analyzed".
      await this.db
        .update(schema.leads)
        .set({ analysisStatus: "done", analysisCompletedAt: new Date() })
        .where(eq(schema.leads.id, leadId));

      // Auto-prepare outreach for well-qualified leads (review-first: drafts only, no send).
      if (aiOpp >= 55) {
        await this.db.update(schema.leads).set({ outreachStatus: "preparing" }).where(eq(schema.leads.id, leadId));
        await this.outreachQueue.add("outreach", { kind: "outreach", organizationId, leadId });
      }
    }

    this.logger.log(`AI Opportunity agent completed for lead ${leadId ?? "n/a"}`);
  }
}

@Processor("outreach", WORKER_OPTS)
export class OutreachAgentProcessor extends WorkerHost {
  private readonly logger = new Logger(OutreachAgentProcessor.name);

  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    private readonly runner: AgentRunnerService,
    private readonly models: ModelResolverService,
    private readonly enrichment: EnrichmentService,
  ) {
    super();
  }

  /**
   * Prepare outreach for a lead: enrich contacts → pick the asset to build → generate gap-aware
   * drafts. Job needs only { organizationId, leadId }; everything else is loaded from the DB.
   * Drafts are saved 'pending' (review-first); nothing is sent here.
   */
  async process(job: Job<AgentJobData>): Promise<void> {
    const { organizationId, leadId } = job.data;
    if (!leadId) return;

    // Enrich-only: find contact details, no drafting (triggered from the lead's Contacts panel).
    if (job.data.kind === "enrich_only") {
      await this.enrichment.enrichLead(organizationId, leadId);
      this.logger.log(`Contact details refreshed for lead ${leadId}`);
      return;
    }

    try {
      await this.prepare(organizationId, leadId);
    } catch (err) {
      // On the FINAL attempt, surface a status instead of leaving the lead stuck "enriching".
      if (job.attemptsMade + 1 >= (job.opts.attempts ?? 1)) {
        await this.db.update(schema.leads).set({ outreachStatus: "prep_failed" }).where(eq(schema.leads.id, leadId));
        this.logger.warn(`Outreach prep gave up for lead ${leadId}: ${err instanceof Error ? err.message : err}`);
      }
      throw err;
    }
  }

  private async prepare(organizationId: string, leadId: string): Promise<void> {
    await this.db.update(schema.leads).set({ outreachStatus: "enriching" }).where(eq(schema.leads.id, leadId));

    // 1) Enrich contact channels (email/phone/socials).
    const enriched = await this.enrichment.enrichLead(organizationId, leadId);

    // 2) Load the lead + company + audit + contact to build the agent payload.
    const [lead] = await this.db
      .select({
        tier: schema.leads.tier,
        companyId: schema.leads.companyId,
        primaryContactId: schema.leads.primaryContactId,
        topOpportunities: schema.leads.topOpportunities,
      })
      .from(schema.leads)
      .where(eq(schema.leads.id, leadId))
      .limit(1);
    if (!lead) return;

    const [company] = await this.db
      .select({
        name: schema.companies.name,
        industry: schema.companies.industry,
        city: schema.companies.city,
        country: schema.companies.country,
        hasWebsite: schema.companies.hasWebsite,
        websiteUrl: schema.companies.websiteUrl,
      })
      .from(schema.companies)
      .where(eq(schema.companies.id, lead.companyId))
      .limit(1);

    const [audit] = await this.db
      .select({ detectedSystems: schema.websiteAudits.detectedSystems, findings: schema.websiteAudits.findings })
      .from(schema.websiteAudits)
      .where(eq(schema.websiteAudits.leadId, leadId))
      .orderBy(sql`${schema.websiteAudits.createdAt} desc`)
      .limit(1);

    let contact: { fullName: string | null; title: string | null } | null = null;
    if (lead.primaryContactId) {
      const [c] = await this.db
        .select({ fullName: schema.contacts.fullName, title: schema.contacts.title })
        .from(schema.contacts)
        .where(eq(schema.contacts.id, lead.primaryContactId))
        .limit(1);
      contact = c ?? null;
    }

    const opps = (lead.topOpportunities as any[]) ?? [];
    const tier = lead.tier;

    // Sender identity for the sign-off (so drafts are ready to send without editing).
    const [org] = await this.db
      .select({ settings: schema.organizations.settings })
      .from(schema.organizations)
      .where(eq(schema.organizations.id, organizationId))
      .limit(1);
    const bp = ((org?.settings as any)?.businessProfile ?? {}) as { senderName?: string; agencyName?: string };
    const senderName = (bp.senderName || "Adarsh Kumar").trim();
    const agencyName = (bp.agencyName || "Epic Stone Media").trim();

    const model = await this.models.resolve("outreach", organizationId);
    const graph = buildOutreachGraph(model);
    const result = await this.runner.run(graph, {
      orgId: organizationId,
      agentKind: "outreach",
      leadId,
      tier,
      payload: {
        senderName,
        agencyName,
        companyName: company?.name ?? "the company",
        contactName: contact?.fullName ?? null,
        contactTitle: contact?.title ?? null,
        industry: company?.industry ?? null,
        city: company?.city ?? null,
        country: company?.country ?? null,
        hasWebsite: company?.hasWebsite ?? true,
        websiteUrl: company?.websiteUrl ?? null,
        opportunities: opps,
        gaps: opps.map((o) => o.title).filter(Boolean),
        detectedSystems: (audit?.detectedSystems as Record<string, boolean>) ?? {},
        auditSummary: audit ? JSON.stringify(audit.findings).slice(0, 500) : null,
        competitorInsight: null,
      },
    });

    const data = result.data as any;
    const drafts = data.drafts ?? [];
    // Re-prepare = a fresh plan: clear the lead's previous un-sent drafts so we don't duplicate them.
    // (Only when we actually generated new drafts, so a failed run never wipes the existing plan.)
    if (drafts.length > 0) {
      await this.db.delete(schema.outreachDrafts).where(and(
        eq(schema.outreachDrafts.organizationId, organizationId),
        eq(schema.outreachDrafts.leadId, leadId),
        ne(schema.outreachDrafts.status, "sent"),
      ));
    }
    for (const draft of drafts) {
      await this.db.insert(schema.outreachDrafts).values({
        organizationId,
        leadId,
        tier: (tier as any) ?? "B",
        channel: (draft.channel ?? "email") as any,
        step: draft.step ?? 1,
        subject: fillSignature(draft.subject, senderName, agencyName),
        body: fillSignature(draft.body, senderName, agencyName),
        variant: draft.variant,
        sendOffsetDays: typeof draft.dayOffset === "number" ? draft.dayOffset : null,
        evidence: draft.personalization_evidence ?? null,
        status: "pending",
        agentRunId: result.agentRunId,
      });
    }

    // Store the asset suggestion + advance outreach status.
    const hasEmail = Boolean(enriched.email);
    await this.db
      .update(schema.leads)
      .set({
        suggestedAsset: data.assetSuggestion ?? null,
        outreachStatus: drafts.length === 0 ? "no_contact" : hasEmail ? "drafts_ready" : "no_contact",
      })
      .where(eq(schema.leads.id, leadId));

    await this.db.insert(schema.activities).values({
      organizationId, leadId, actorType: "agent", verb: "outreach_prepared",
      meta: { drafts: drafts.length, asset: data.assetSuggestion?.type ?? null, email: enriched.email, emailStatus: enriched.emailStatus },
    });

    this.logger.log(`Outreach prepared for lead ${leadId}: ${drafts.length} drafts, asset=${data.assetSuggestion?.type ?? "none"}, email=${enriched.email ?? "none"}`);
  }
}

@Processor("reports", WORKER_OPTS)
export class ReportsAgentProcessor extends WorkerHost {
  private readonly logger = new Logger(ReportsAgentProcessor.name);

  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    private readonly runner: AgentRunnerService,
    private readonly models: ModelResolverService,
  ) {
    super();
  }

  async process(job: Job<AgentJobData>): Promise<void> {
    const { kind, organizationId, payload } = job.data;
    let graph;
    if (kind === "market_research") {
      graph = buildMarketResearchGraph(await this.models.resolve("market_research", organizationId));
    } else if (kind === "newsletter") {
      graph = buildNewsletterGraph(await this.models.resolve("newsletter", organizationId));
    } else if (kind === "icp") {
      graph = buildICPGraph(await this.models.resolve("icp", organizationId));
    } else {
      this.logger.warn(`Unknown report agent: ${kind}`);
      return;
    }

    const result = await this.runner.run(graph, {
      orgId: organizationId,
      agentKind: kind,
      payload,
    });

    await this.db.insert(schema.researchReports).values({
      organizationId,
      kind: (kind === "market_research" ? "daily" : kind === "newsletter" ? "weekly" : "industry") as any,
      title: (result.data as any).subject ?? `${kind} report`,
      summary: (result.data as any).summary ?? "",
      body: result.data as any,
      agentRunId: result.agentRunId,
    });

    this.logger.log(`Report agent ${kind} completed`);
  }
}
