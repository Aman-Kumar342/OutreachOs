import { Controller, Get, Query } from "@nestjs/common";
import { ApiTags, ApiBearerAuth, ApiOperation } from "@nestjs/swagger";
import { CurrentUser } from "../auth/auth.decorator";
import type { AuthUser } from "../auth/auth.types";
import { LeadsService } from "./leads.service";
import { LeadsFilterSchema } from "./leads.dto";

@ApiTags("leads")
@ApiBearerAuth()
@Controller("api/v1")
export class LeadsController {
  constructor(private readonly leadsService: LeadsService) {}

  @Get("leads")
  @ApiOperation({ summary: "List leads for the authenticated org" })
  async list(@CurrentUser() user: AuthUser, @Query() rawQuery: Record<string, string>) {
    const filter = LeadsFilterSchema.parse(rawQuery);
    return this.leadsService.list(user.orgId, filter);
  }
}
