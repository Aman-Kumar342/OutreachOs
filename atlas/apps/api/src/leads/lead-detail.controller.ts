import { Body, Controller, Get, Param, Post, HttpCode } from "@nestjs/common";
import { ApiTags, ApiBearerAuth, ApiOperation } from "@nestjs/swagger";
import { InjectQueue } from "@nestjs/bullmq";
import type { Queue } from "bullmq";
import { CurrentUser } from "../auth/auth.decorator";
import type { AuthUser } from "../auth/auth.types";
import { LeadDetailService } from "./lead-detail.service";
import { AnalysisControlService } from "../agents/analysis-control.service";

@ApiTags("leads")
@ApiBearerAuth()
@Controller("api/v1/leads")
export class LeadDetailController {
  constructor(
    private readonly detail: LeadDetailService,
    private readonly control: AnalysisControlService,
    @InjectQueue("analysis") private readonly analysisQueue: Queue,
    @InjectQueue("opportunity") private readonly opportunityQueue: Queue,
    @InjectQueue("outreach") private readonly outreachQueue: Queue,
  ) {}

  @Get(":id")
  @ApiOperation({ summary: "Get full lead detail (company, contact, scores)" })
  async getLead(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.detail.getById(user.orgId, id);
  }

  @Get(":id/contact")
  @ApiOperation({ summary: "Full contact dossier (emails, people, socials, phone) for a lead" })
  async getContact(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return { data: await this.detail.getContactDossier(user.orgId, id) };
  }

  @Post(":id/enrich")
  @HttpCode(202)
  @ApiOperation({ summary: "Search the web + sources for this lead's contact details" })
  async enrich(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    await this.outreachQueue.add("enrich_only", { kind: "enrich_only", organizationId: user.orgId, leadId: id });
    return { data: { queued: true, message: "Searching for contact details — emails, phone, LinkedIn, socials…" } };
  }

  @Get(":id/audit")
  @ApiOperation({ summary: "Get latest website audit for a lead" })
  async getAudit(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return { data: await this.detail.getAudit(user.orgId, id) };
  }

  @Get(":id/outreach")
  @ApiOperation({ summary: "Get outreach drafts for a lead" })
  async getOutreach(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return { data: await this.detail.getOutreachDrafts(user.orgId, id) };
  }

  @Get(":id/activities")
  @ApiOperation({ summary: "Get activity timeline for a lead" })
  async getActivities(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return { data: await this.detail.getActivities(user.orgId, id) };
  }

  @Get(":id/competitors")
  @ApiOperation({ summary: "Get competitor intel for the lead's company" })
  async getCompetitors(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    const { company } = await this.detail.getById(user.orgId, id);
    return { data: await this.detail.getCompetitors(user.orgId, company.id) };
  }

  @Get(":id/social")
  @ApiOperation({ summary: "Get social profiles for the lead's company" })
  async getSocial(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    const { company } = await this.detail.getById(user.orgId, id);
    return { data: await this.detail.getSocialProfiles(user.orgId, company.id) };
  }

  @Post("analyze-all")
  @HttpCode(202)
  @ApiOperation({ summary: "Run website audit + opportunity + scoring on all active leads" })
  async analyzeAll(@CurrentUser() user: AuthUser) {
    const leads = await this.detail.listForAudit(user.orgId, 500);
    return this.enqueueAudits(user.orgId, leads);
  }

  @Post("analyze-stop")
  @HttpCode(202)
  @ApiOperation({ summary: "Stop all pending website analysis (drains the queues)" })
  async analyzeStop(@CurrentUser() user: AuthUser) {
    // 1) Set the cancellation flag so in-flight jobs abort their chain mid-run.
    this.control.stop(user.orgId);
    // 2) Drain queued + delayed jobs so nothing new starts.
    await this.analysisQueue.drain(true);
    await this.opportunityQueue.drain(true);
    // 3) Reset both queued AND in-progress leads so the UI clears immediately.
    const reset = await this.detail.resetInFlight(user.orgId);
    return { data: { stopped: true, reset, message: `Stopped all website analysis. Cleared ${reset} lead(s).` } };
  }

  @Post("analyze-group")
  @HttpCode(202)
  @ApiOperation({ summary: "Run website audit on all leads from one search query (null = ungrouped)" })
  async analyzeGroup(@CurrentUser() user: AuthUser, @Body() body: { query?: string | null }) {
    const leads = await this.detail.listForAuditByQuery(user.orgId, body?.query ?? null, 500);
    return this.enqueueAudits(user.orgId, leads);
  }

  /** Shared: mark a batch queued + enqueue website_analysis (which chains to opportunity + score). */
  private async enqueueAudits(
    orgId: string,
    leads: Array<{ leadId: string; tier: string; companyName: string; websiteUrl: string | null; hasWebsite: boolean; industry: string | null }>,
  ) {
    await this.detail.markQueued(orgId, leads.map((l) => l.leadId));
    for (const l of leads) {
      await this.analysisQueue.add("website_analysis", {
        kind: "website_analysis",
        organizationId: orgId,
        leadId: l.leadId,
        tier: l.tier,
        payload: { companyName: l.companyName, websiteUrl: l.websiteUrl, hasWebsite: l.hasWebsite, industry: l.industry },
      });
    }
    return { data: { queued: leads.length, message: `Analyzing ${leads.length} lead(s) — websites, gaps, and scores will populate live.` } };
  }

  @Post(":id/audit")
  @HttpCode(202)
  @ApiOperation({ summary: "Trigger website analysis agent for this lead" })
  async triggerAudit(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    const { lead, company } = await this.detail.getById(user.orgId, id);
    await this.detail.markQueued(user.orgId, [lead.id]);
    await this.analysisQueue.add("website_analysis", {
      kind: "website_analysis",
      organizationId: user.orgId,
      leadId: lead.id,
      tier: lead.tier,
      payload: {
        companyName: company.name,
        websiteUrl: company.websiteUrl,
        hasWebsite: company.hasWebsite,
        industry: company.industry,
      },
    });
    return { message: "Website analysis queued" };
  }

  @Post(":id/opportunities")
  @HttpCode(202)
  @ApiOperation({ summary: "Trigger AI opportunity detection for this lead" })
  async triggerOpportunities(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    const { lead, company } = await this.detail.getById(user.orgId, id);
    const audit = await this.detail.getAudit(user.orgId, id);
    await this.opportunityQueue.add("ai_opportunity", {
      kind: "ai_opportunity",
      organizationId: user.orgId,
      leadId: lead.id,
      tier: lead.tier,
      payload: {
        companyName: company.name,
        industry: company.industry,
        hasWebsite: company.hasWebsite,
        detectedSystems: audit?.detectedSystems ?? {},
        websiteFindings: audit?.findings ?? {},
        buyingSignals: [],
      },
    });
    return { message: "AI opportunity detection queued" };
  }

  @Post(":id/outreach")
  @HttpCode(202)
  @ApiOperation({ summary: "Prepare outreach (enrich + asset suggestion + drafts) for this lead" })
  async triggerOutreach(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    await this.detail.setOutreachStatus(user.orgId, [id], "preparing");
    await this.outreachQueue.add("outreach", { kind: "outreach", organizationId: user.orgId, leadId: id });
    return { data: { queued: true, message: "Outreach prep started — enriching contacts, picking an asset, and drafting." } };
  }
}
