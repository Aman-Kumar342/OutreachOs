import { Body, Controller, HttpCode, Post } from "@nestjs/common";
import { ApiTags, ApiBearerAuth, ApiOperation } from "@nestjs/swagger";
import { CurrentUser } from "../auth/auth.decorator";
import type { AuthUser } from "../auth/auth.types";
import { ScoutService } from "./scout.service";

@ApiTags("scout")
@ApiBearerAuth()
@Controller("api/v1/scout")
export class ScoutController {
  constructor(private readonly scout: ScoutService) {}

  @Post()
  @HttpCode(200)
  @ApiOperation({ summary: "Run free lead-gen scouts for a niche → write raw candidates to app_state['lead-candidates']" })
  async run(@CurrentUser() _user: AuthUser, @Body() body: { niche?: string }) {
    const niche = (body?.niche ?? "").trim();
    if (!niche) return { data: { error: "niche required" } };
    const result = await this.scout.runScouts(niche);
    // Return the SUMMARY only; the full candidate list is read back from app_state by the qualifier.
    return {
      data: {
        niche: result.niche,
        count: result.candidates.length,
        perSource: result.perSource,
        ranSources: result.ranSources,
        skippedSources: result.skippedSources,
      },
    };
  }
}
