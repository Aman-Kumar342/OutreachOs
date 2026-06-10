import { Body, Controller, Get, Put } from "@nestjs/common";
import { ApiTags, ApiBearerAuth, ApiOperation } from "@nestjs/swagger";
import { CurrentUser } from "../auth/auth.decorator";
import type { AuthUser } from "../auth/auth.types";
import { BusinessService, type BusinessProfile } from "./business.service";

@ApiTags("business")
@ApiBearerAuth()
@Controller("api/v1/business-profile")
export class BusinessController {
  constructor(private readonly business: BusinessService) {}

  @Get()
  @ApiOperation({ summary: "Get the agency's business profile" })
  async get(@CurrentUser() user: AuthUser) {
    return { data: await this.business.get(user.orgId) };
  }

  @Put()
  @ApiOperation({ summary: "Save the agency's business profile" })
  async save(@CurrentUser() user: AuthUser, @Body() body: Partial<BusinessProfile>) {
    return { data: await this.business.save(user.orgId, body) };
  }
}
