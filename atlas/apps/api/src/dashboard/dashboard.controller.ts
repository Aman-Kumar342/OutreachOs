import { Controller, Get } from "@nestjs/common";
import { ApiTags, ApiBearerAuth, ApiOperation } from "@nestjs/swagger";
import { CurrentUser } from "../auth/auth.decorator";
import type { AuthUser } from "../auth/auth.types";
import { DashboardService } from "./dashboard.service";

@ApiTags("dashboard")
@ApiBearerAuth()
@Controller("api/v1")
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get("dashboard")
  @ApiOperation({ summary: "Dashboard widget data" })
  async getWidgets(@CurrentUser() user: AuthUser) {
    const data = await this.dashboard.getWidgets(user.orgId);
    return { data };
  }
}
