import { Body, Controller, Get, Post, Param, Query, HttpCode } from "@nestjs/common";
import { ApiTags, ApiBearerAuth, ApiOperation } from "@nestjs/swagger";
import { CurrentUser } from "../auth/auth.decorator";
import type { AuthUser } from "../auth/auth.types";
import { OutreachService } from "./outreach.service";

@ApiTags("outreach")
@ApiBearerAuth()
@Controller("api/v1")
export class OutreachController {
  constructor(private readonly outreach: OutreachService) {}

  @Get("outreach/drafts")
  @ApiOperation({ summary: "List outreach drafts" })
  async listDrafts(
    @CurrentUser() user: AuthUser,
    @Query("leadId") leadId?: string,
    @Query("tier") tier?: string,
  ) {
    const data = await this.outreach.listDrafts(user.orgId, { leadId, tier });
    return { data };
  }

  @Get("outreach/sent")
  @ApiOperation({ summary: "List sent emails" })
  async listSent(@CurrentUser() user: AuthUser) {
    const data = await this.outreach.listSent(user.orgId);
    return { data };
  }

  @Get("outreach/replies")
  @ApiOperation({ summary: "List reply emails" })
  async listReplies(@CurrentUser() user: AuthUser) {
    const data = await this.outreach.listReplies(user.orgId);
    return { data };
  }

  @Post("outreach/drafts/:id/edit")
  @ApiOperation({ summary: "Edit a draft's subject/body before sending" })
  async editDraft(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: { subject?: string; body?: string }) {
    return { data: await this.outreach.editDraft(user.orgId, id, body) };
  }

  @Post("outreach/drafts/:id/send")
  @HttpCode(202)
  @ApiOperation({ summary: "Send a single draft via Gmail (one-off)" })
  async sendDraft(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    const result = await this.outreach.sendDraft(user.orgId, id);
    return { data: result };
  }

  // --- Outreach pipeline (review-first + sequence) ---

  @Get("outreach/pipeline")
  @ApiOperation({ summary: "Outreach pipeline: leads with status, drafts, asset, recipient" })
  async pipeline(@CurrentUser() user: AuthUser) {
    return { data: await this.outreach.pipeline(user.orgId) };
  }

  @Post("outreach/prepare-group")
  @HttpCode(202)
  @ApiOperation({ summary: "Prepare outreach for all analyzed leads in one search (null = ungrouped)" })
  async prepareGroup(@CurrentUser() user: AuthUser, @Body() body: { query?: string | null }) {
    return { data: await this.outreach.prepareByQuery(user.orgId, body?.query ?? null) };
  }

  @Get("outreach/search-leads")
  @ApiOperation({ summary: "Search leads by name to prepare outreach for them" })
  async searchLeads(@CurrentUser() user: AuthUser, @Query("q") q: string) {
    return { data: await this.outreach.searchLeads(user.orgId, q ?? "") };
  }

  @Post("outreach/leads/:leadId/prepare")
  @HttpCode(202)
  @ApiOperation({ summary: "Prepare (or retry) outreach for a single lead" })
  async prepareLead(@CurrentUser() user: AuthUser, @Param("leadId") leadId: string) {
    return { data: await this.outreach.prepareLeads(user.orgId, [leadId]) };
  }

  @Post("outreach/leads/:leadId/approve")
  @HttpCode(202)
  @ApiOperation({ summary: "Approve drafts + start the automated email sequence for a lead" })
  async approve(@CurrentUser() user: AuthUser, @Param("leadId") leadId: string) {
    return { data: await this.outreach.approveAndSend(user.orgId, leadId) };
  }

  @Post("outreach/approve-bulk")
  @HttpCode(202)
  @ApiOperation({ summary: "Approve + start sequences for many leads" })
  async approveBulk(@CurrentUser() user: AuthUser, @Body() body: { leadIds: string[] }) {
    const ids = body?.leadIds ?? [];
    const results = await Promise.allSettled(ids.map((id) => this.outreach.approveAndSend(user.orgId, id)));
    return { data: { approved: results.filter((r) => r.status === "fulfilled").length, total: ids.length } };
  }

  @Post("outreach/leads/:leadId/linkedin/mark-sent")
  @HttpCode(202)
  @ApiOperation({ summary: "Record a manually-sent LinkedIn DM/connection for a lead" })
  async markLinkedinSent(@CurrentUser() user: AuthUser, @Param("leadId") leadId: string, @Body() body: { draftId: string }) {
    return { data: await this.outreach.markLinkedinSent(user.orgId, leadId, body.draftId) };
  }

  @Post("outreach/leads/:leadId/stop")
  @HttpCode(202)
  @ApiOperation({ summary: "Stop a lead's active sequence" })
  async stop(@CurrentUser() user: AuthUser, @Param("leadId") leadId: string) {
    return { data: await this.outreach.stopSequence(user.orgId, leadId) };
  }

  // --- O5 handoff + O4 reply polling ---

  @Get("outreach/handoff")
  @ApiOperation({ summary: "Leads that replied positively and need a human (handoff queue)" })
  async handoff(@CurrentUser() user: AuthUser) {
    return { data: await this.outreach.handoffQueue(user.orgId) };
  }

  @Post("outreach/leads/:leadId/handled")
  @HttpCode(202)
  @ApiOperation({ summary: "Mark a handed-off lead as handled (remove from handoff queue)" })
  async handled(@CurrentUser() user: AuthUser, @Param("leadId") leadId: string) {
    return { data: await this.outreach.markHandled(user.orgId, leadId) };
  }

  @Post("outreach/poll-replies")
  @HttpCode(202)
  @ApiOperation({ summary: "Manually poll Gmail for replies now (otherwise every 10 min)" })
  async pollReplies(@CurrentUser() user: AuthUser) {
    return { data: await this.outreach.pollReplies(user.orgId) };
  }
}
