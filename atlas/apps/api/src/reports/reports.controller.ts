import { Controller, Get, Post, Param, Query, Body, HttpCode } from "@nestjs/common";
import { ApiTags, ApiBearerAuth, ApiOperation } from "@nestjs/swagger";
import { CurrentUser } from "../auth/auth.decorator";
import type { AuthUser } from "../auth/auth.types";
import { ReportsService } from "./reports.service";

@ApiTags("reports")
@ApiBearerAuth()
@Controller("api/v1")
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get("reports")
  @ApiOperation({ summary: "List reports, optionally filtered by kind" })
  async list(@CurrentUser() user: AuthUser, @Query("kind") kind?: string) {
    const data = await this.reports.list(user.orgId, kind);
    return { data };
  }

  @Get("reports/:id")
  @ApiOperation({ summary: "Get a report by ID" })
  async get(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    const data = await this.reports.getById(user.orgId, id);
    return { data };
  }

  @Get("trends")
  @ApiOperation({ summary: "Get trend reports" })
  async getTrends(@CurrentUser() user: AuthUser) {
    const data = await this.reports.getTrends(user.orgId);
    return { data };
  }

  @Post("reports/market-research")
  @HttpCode(202)
  @ApiOperation({ summary: "Trigger market research agent" })
  async triggerResearch(
    @CurrentUser() user: AuthUser,
    @Body() body: { industries?: string[] },
  ) {
    const result = await this.reports.triggerMarketResearch(
      user.orgId,
      body.industries ?? ["AI", "SaaS", "automation"],
    );
    return { data: result };
  }

  @Post("reports/newsletter")
  @HttpCode(202)
  @ApiOperation({ summary: "Trigger newsletter generation agent" })
  async triggerNewsletter(
    @CurrentUser() user: AuthUser,
    @Body() body: { kind?: "daily" | "weekly" },
  ) {
    const result = await this.reports.triggerNewsletter(user.orgId, body.kind);
    return { data: result };
  }
}
