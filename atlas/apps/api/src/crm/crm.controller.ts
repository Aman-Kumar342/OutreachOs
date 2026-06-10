import { Controller, Get, Patch, Param, Body, Query } from "@nestjs/common";
import { ApiTags, ApiBearerAuth, ApiOperation } from "@nestjs/swagger";
import { CurrentUser } from "../auth/auth.decorator";
import type { AuthUser } from "../auth/auth.types";
import { CrmService } from "./crm.service";

@ApiTags("crm")
@ApiBearerAuth()
@Controller("api/v1")
export class CrmController {
  constructor(private readonly crm: CrmService) {}

  @Get("pipeline")
  @ApiOperation({ summary: "Get pipeline board data grouped by stage" })
  async getPipeline(
    @CurrentUser() user: AuthUser,
    @Query("tier") tier?: string,
  ) {
    const board = await this.crm.getPipeline(user.orgId, tier);
    return { data: board };
  }

  @Get("pipeline/metrics")
  @ApiOperation({ summary: "Per-tier pipeline metrics (count + revenue)" })
  async getMetrics(@CurrentUser() user: AuthUser) {
    const metrics = await this.crm.getMetrics(user.orgId);
    return { data: metrics };
  }

  @Patch("leads/:id/stage")
  @ApiOperation({ summary: "Move a lead to a new pipeline stage" })
  async moveStage(
    @CurrentUser() user: AuthUser,
    @Param("id") id: string,
    @Body() body: { stage: string },
  ) {
    const result = await this.crm.moveStage(user.orgId, id, body.stage);
    return { data: result };
  }
}
