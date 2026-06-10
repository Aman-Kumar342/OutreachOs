import { Controller, Get, Post, Patch, Delete, Param, Body, HttpCode } from "@nestjs/common";
import { ApiTags, ApiBearerAuth, ApiOperation } from "@nestjs/swagger";
import { CurrentUser } from "../auth/auth.decorator";
import type { AuthUser } from "../auth/auth.types";
import { CampaignsService, CreateCampaignSchema, UpdateCampaignSchema } from "./campaigns.service";

@ApiTags("campaigns")
@ApiBearerAuth()
@Controller("api/v1/campaigns")
export class CampaignsController {
  constructor(private readonly campaigns: CampaignsService) {}

  @Get()
  @ApiOperation({ summary: "List all saved searches / campaigns" })
  async list(@CurrentUser() user: AuthUser) {
    const data = await this.campaigns.list(user.orgId);
    return { data };
  }

  @Get(":id")
  @ApiOperation({ summary: "Get a campaign by ID" })
  async get(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    const data = await this.campaigns.getById(user.orgId, id);
    return { data };
  }

  @Post()
  @ApiOperation({ summary: "Create a new campaign (saved search)" })
  async create(@CurrentUser() user: AuthUser, @Body() body: unknown) {
    const input = CreateCampaignSchema.parse(body);
    const data = await this.campaigns.create(user.orgId, user.userId, input);
    return { data };
  }

  @Patch(":id")
  @ApiOperation({ summary: "Update a campaign" })
  async update(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: unknown) {
    const input = UpdateCampaignSchema.parse(body);
    const data = await this.campaigns.update(user.orgId, id, input);
    return { data };
  }

  @Post(":id/run")
  @HttpCode(202)
  @ApiOperation({ summary: "Run a campaign immediately" })
  async run(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    const result = await this.campaigns.runNow(user.orgId, id);
    return { data: result };
  }

  @Delete(":id")
  @ApiOperation({ summary: "Delete a campaign" })
  async remove(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    await this.campaigns.remove(user.orgId, id);
    return { ok: true };
  }
}
