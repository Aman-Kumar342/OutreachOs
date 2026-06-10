import { Body, Controller, Delete, Get, Param, Post } from "@nestjs/common";
import { ApiTags, ApiBearerAuth, ApiOperation } from "@nestjs/swagger";
import { CurrentUser } from "../auth/auth.decorator";
import type { AuthUser } from "../auth/auth.types";
import { SuppressionService } from "./suppression.service";

@ApiTags("suppressions")
@ApiBearerAuth()
@Controller("api/v1/suppressions")
export class SuppressionController {
  constructor(private readonly suppressions: SuppressionService) {}

  @Get()
  @ApiOperation({ summary: "List suppressed emails/domains" })
  async list(@CurrentUser() user: AuthUser) {
    return { data: await this.suppressions.list(user.orgId) };
  }

  @Post()
  @ApiOperation({ summary: "Suppress an email or domain (never email it)" })
  async add(
    @CurrentUser() user: AuthUser,
    @Body() body: { value: string; kind?: "email" | "domain"; reason?: string },
  ) {
    const value = (body.value ?? "").trim();
    const kind = body.kind ?? (value.includes("@") ? "email" : "domain");
    return { data: await this.suppressions.add(user.orgId, value, kind, body.reason) };
  }

  @Delete(":id")
  @ApiOperation({ summary: "Remove a suppression" })
  async remove(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return { data: await this.suppressions.remove(user.orgId, id) };
  }
}
