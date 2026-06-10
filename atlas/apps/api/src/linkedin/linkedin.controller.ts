import { Body, Controller, Get, HttpCode, Patch, Post, Query } from "@nestjs/common";
import { ApiTags, ApiBearerAuth, ApiOperation } from "@nestjs/swagger";
import { CurrentUser } from "../auth/auth.decorator";
import type { AuthUser } from "../auth/auth.types";
import { LinkedinCliService } from "./linkedin-cli.service";
import { LinkedinScoutService, type LinkedinScoutInput } from "./linkedin-scout.service";
import { LinkedinPolicyService, type LinkedinPolicy } from "./linkedin-policy.service";
import { LinkedinSequenceService } from "./linkedin-sequence.service";

@ApiTags("linkedin")
@ApiBearerAuth()
@Controller("api/v1/linkedin")
export class LinkedinController {
  constructor(
    private readonly cli: LinkedinCliService,
    private readonly scout: LinkedinScoutService,
    private readonly policy: LinkedinPolicyService,
    private readonly sequence: LinkedinSequenceService,
  ) {}

  @Get("health")
  @ApiOperation({ summary: "LinkedIn sidecar status — installed? creds? session ready?" })
  async health(@CurrentUser() _user: AuthUser) {
    const doctor = await this.cli.doctor();
    // Only probe the session when the prerequisites are met (avoid spawning verbs blindly).
    const session = doctor.ok ? await this.cli.whoami() : null;
    return {
      data: {
        ...doctor,
        loggedIn: session?.ok ?? false,
        self: session && session.ok ? session.data.self : null,
      },
    };
  }

  @Post("scout")
  @HttpCode(200)
  @ApiOperation({ summary: "Discover LinkedIn people for a niche → candidates into the qualifier pool" })
  async runScout(@CurrentUser() user: AuthUser, @Body() body: LinkedinScoutInput) {
    const niche = (body?.niche ?? "").trim();
    if (!niche) return { data: { error: "niche required" } };
    return { data: await this.scout.scout(user.orgId, { ...body, niche }) };
  }

  @Get("discoveries")
  @ApiOperation({ summary: "LinkedIn Studio's persistent list of discovered people" })
  async discoveries(@CurrentUser() user: AuthUser) {
    return { data: await this.scout.listDiscoveries(user.orgId) };
  }

  @Post("discoveries/promote")
  @HttpCode(200)
  @ApiOperation({ summary: "Make a discovered person actionable — create the lead, ready for outreach" })
  async promoteDiscovery(@CurrentUser() user: AuthUser, @Body() body: { handle?: string }) {
    if (!body?.handle) return { data: { ok: false, error: "handle required" } };
    return { data: await this.scout.promoteDiscovery(user.orgId, body.handle) };
  }

  @Post("discoveries/dismiss")
  @HttpCode(200)
  @ApiOperation({ summary: "Hide a discovered person from the list" })
  async dismissDiscovery(@CurrentUser() user: AuthUser, @Body() body: { handle?: string }) {
    if (!body?.handle) return { data: { ok: false, error: "handle required" } };
    return { data: await this.scout.dismissDiscovery(user.orgId, body.handle) };
  }

  @Get("policy")
  @ApiOperation({ summary: "LinkedIn guardrail policy + per-account caps/usage" })
  async getPolicy(@CurrentUser() user: AuthUser) {
    const [policy, accounts] = await Promise.all([
      this.policy.getPolicy(user.orgId),
      this.policy.accountsStatus(user.orgId),
    ]);
    return { data: { policy, accounts } };
  }

  @Patch("policy")
  @ApiOperation({ summary: "Update the LinkedIn guardrail policy (caps, warm-up, window, breaker)" })
  async updatePolicy(@CurrentUser() user: AuthUser, @Body() body: Partial<LinkedinPolicy>) {
    return { data: await this.policy.updatePolicy(user.orgId, body) };
  }

  @Post("accounts")
  @HttpCode(200)
  @ApiOperation({ summary: "Register the logged-in LinkedIn identity as the active sending account (via whoami)" })
  async registerAccount(@CurrentUser() user: AuthUser, @Body() body?: { providerAccountId?: string; name?: string; profileUrl?: string }) {
    // Derive the account from the live session so we only ever register a genuinely logged-in identity.
    const who = await this.cli.whoami();
    if (!who.ok) {
      return { data: { ok: false, error: "not_logged_in", message: "Open the session owner + log in first (linkedin-cli login), then register." } };
    }
    return { data: await this.policy.registerAccount(user.orgId, who.data.self, body) };
  }

  // ---- L3 outreach ----

  @Get("leads")
  @ApiOperation({ summary: "Leads with a LinkedIn handle, eligible to start outreach (not in an active sequence)" })
  async eligibleLeads(@CurrentUser() user: AuthUser) {
    return { data: await this.sequence.eligibleLeads(user.orgId) };
  }

  @Get("drafts")
  @ApiOperation({ summary: "A lead's current LinkedIn message drafts (for the Outreach editor to load)" })
  async getDrafts(@CurrentUser() user: AuthUser, @Query("leadId") leadId?: string) {
    if (!leadId) return { data: { error: "leadId required" } };
    return { data: await this.sequence.getDrafts(user.orgId, leadId) };
  }

  @Post("drafts")
  @HttpCode(200)
  @ApiOperation({ summary: "Set a lead's LinkedIn message drafts (opener + follow-ups), approved + ready" })
  async setDrafts(@CurrentUser() user: AuthUser, @Body() body: { leadId?: string; messages?: Array<{ step?: number; body: string }> }) {
    if (!body?.leadId || !Array.isArray(body.messages)) return { data: { error: "leadId + messages[] required" } };
    return { data: await this.sequence.setDrafts(user.orgId, body.leadId, body.messages) };
  }

  @Post("approve")
  @HttpCode(200)
  @ApiOperation({ summary: "Start LinkedIn outreach for a lead (send the connection request, then sequence)" })
  async approve(@CurrentUser() user: AuthUser, @Body() body: { leadId?: string }) {
    if (!body?.leadId) return { data: { error: "leadId required" } };
    return { data: await this.sequence.start(user.orgId, body.leadId) };
  }

  @Post("stop")
  @HttpCode(200)
  @ApiOperation({ summary: "Stop a lead's LinkedIn sequence" })
  async stop(@CurrentUser() user: AuthUser, @Body() body: { leadId?: string }) {
    if (!body?.leadId) return { data: { error: "leadId required" } };
    return { data: await this.sequence.stop(user.orgId, body.leadId, "stopped by user") };
  }

  @Get("pipeline")
  @ApiOperation({ summary: "LinkedIn outreach pipeline (per-lead sequence state)" })
  async pipeline(@CurrentUser() user: AuthUser) {
    return { data: await this.sequence.pipeline(user.orgId) };
  }
}
