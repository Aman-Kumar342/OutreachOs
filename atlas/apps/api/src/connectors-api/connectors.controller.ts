import { Controller, Get, Post, Delete, Param, Body, Query, Res } from "@nestjs/common";
import type { Response } from "express";
import { ApiTags, ApiBearerAuth, ApiOperation } from "@nestjs/swagger";
import { CurrentUser, Public } from "../auth/auth.decorator";
import type { AuthUser } from "../auth/auth.types";
import { ConnectorsApiService } from "./connectors.service";
import { AtlasConfigService } from "../config/config.service";

@ApiTags("connectors")
@ApiBearerAuth()
@Controller("api/v1/connectors")
export class ConnectorsController {
  constructor(
    private readonly connectors: ConnectorsApiService,
    private readonly config: AtlasConfigService,
  ) {}

  @Get()
  @ApiOperation({ summary: "List all connectors with status" })
  async list(@CurrentUser() user: AuthUser) {
    const data = await this.connectors.list(user.orgId);
    return { data };
  }

  // --- Gmail OAuth ---

  @Get("gmail/oauth/start")
  @ApiOperation({ summary: "Get the Google consent URL to connect a Gmail account" })
  async gmailStart(@CurrentUser() user: AuthUser) {
    return { data: { url: this.connectors.gmailAuthUrl(user.orgId) } };
  }

  @Public()
  @Get("gmail/oauth/callback")
  @ApiOperation({ summary: "Google OAuth redirect target (public) — saves the Gmail token" })
  async gmailCallback(@Query("code") code: string, @Query("state") state: string, @Res() res: Response) {
    const web = this.config.corsOrigin || "http://localhost:3000";
    if (!code) return res.redirect(`${web}/settings?gmail=error`);
    const result = await this.connectors.gmailOAuthCallback(code, state);
    const q = result.ok ? "gmail=connected" : `gmail=error&reason=${encodeURIComponent(result.error ?? "failed")}`;
    return res.redirect(`${web}/settings?${q}`);
  }

  @Post(":connector")
  @ApiOperation({ summary: "Save connector credentials (encrypted)" })
  async save(
    @CurrentUser() user: AuthUser,
    @Param("connector") connector: string,
    @Body() body: { secret: string; meta?: Record<string, unknown> },
  ) {
    await this.connectors.save(user.orgId, connector, body.secret, body.meta);
    return { ok: true };
  }

  @Post(":connector/test")
  @ApiOperation({ summary: "Test connector connectivity" })
  async test(
    @CurrentUser() user: AuthUser,
    @Param("connector") connector: string,
  ) {
    return this.connectors.test(user.orgId, connector);
  }

  @Delete(":connector")
  @ApiOperation({ summary: "Disconnect a connector" })
  async disconnect(
    @CurrentUser() user: AuthUser,
    @Param("connector") connector: string,
  ) {
    await this.connectors.disconnect(user.orgId, connector);
    return { ok: true };
  }
}
