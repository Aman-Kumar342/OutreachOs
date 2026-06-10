import { Body, Controller, Get, HttpCode, Param, Post } from "@nestjs/common";
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse } from "@nestjs/swagger";
import { InjectQueue } from "@nestjs/bullmq";
import type { Queue } from "bullmq";
import { CurrentUser } from "../auth/auth.decorator";
import type { AuthUser } from "../auth/auth.types";
import { DiscoverService } from "./discover.service";
import { SearchIntelService } from "./search-intel.service";
import { PlannerService } from "./planner.service";
import { BusinessService } from "../business/business.service";
import { DiscoverInputSchema } from "./discover.dto";

@ApiTags("discover")
@ApiBearerAuth()
@Controller("api/v1")
export class DiscoverController {
  constructor(
    private readonly discoverService: DiscoverService,
    private readonly searchIntel: SearchIntelService,
    private readonly planner: PlannerService,
    private readonly business: BusinessService,
    @InjectQueue("discovery") private readonly discoveryQueue: Queue,
  ) {}

  @Post("discover")
  @HttpCode(202)
  @ApiOperation({ summary: "Start a discovery search across selected tiers" })
  @ApiResponse({ status: 202, description: "Discovery runs queued" })
  async create(@CurrentUser() user: AuthUser, @Body() body: unknown) {
    const input = DiscoverInputSchema.parse(body);
    const result = await this.discoverService.createRuns(user.orgId, input);
    return {
      data: {
        ...result,
        message: `${result.runIds.length} discovery run(s) queued.`,
      },
    };
  }

  @Get("discover/runs")
  @ApiOperation({ summary: "Recent discovery run status (live progress)" })
  async runs(@CurrentUser() user: AuthUser) {
    return { data: await this.discoverService.recentRuns(user.orgId) };
  }

  @Post("discover/runs/:id/retry")
  @HttpCode(202)
  @ApiOperation({ summary: "Retry a failed/canceled discovery run" })
  async retry(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return { data: await this.discoverService.retryRun(user.orgId, id) };
  }

  @Post("discover/analyze")
  @ApiOperation({ summary: "AI intent analysis + keyword enhancement for a search query" })
  async analyze(
    @CurrentUser() _user: AuthUser,
    @Body() body: { query: string; tiers?: string[]; countries?: string[] },
  ) {
    if (!body.query?.trim()) {
      return { error: { code: "validation_failed", message: "query is required" } };
    }
    const businessContext = await this.business.contextString(_user.orgId);
    const data = await this.searchIntel.analyze(body.query.trim(), {
      tiers: body.tiers,
      countries: body.countries,
      businessContext,
      orgId: _user.orgId,
    });
    return { data };
  }

  @Post("discover/plan")
  @ApiOperation({ summary: "Parse a natural-language search into an executable discovery plan" })
  async plan(@CurrentUser() user: AuthUser, @Body() body: { query: string }) {
    if (!body.query?.trim()) {
      return { error: { code: "validation_failed", message: "query is required" } };
    }
    const businessContext = await this.business.contextString(user.orgId);
    const data = await this.planner.plan(body.query.trim(), businessContext, user.orgId);
    return { data };
  }

  @Post("discover/research")
  @HttpCode(202)
  @ApiOperation({ summary: "Run the Prospect Research Agent (pain-based multi-search + synthesis)" })
  async research(@CurrentUser() user: AuthUser, @Body() body: { niche: string }) {
    if (!body.niche?.trim()) {
      return { error: { code: "validation_failed", message: "niche is required" } };
    }
    await this.discoveryQueue.add("prospect_research", {
      kind: "prospect_research",
      organizationId: user.orgId,
      niche: body.niche.trim(),
    });
    return { data: { queued: true, message: "Prospect research started — pain-based search + synthesis running." } };
  }
}
