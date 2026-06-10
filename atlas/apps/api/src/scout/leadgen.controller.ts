import { Body, Controller, HttpCode, Post } from "@nestjs/common";
import { ApiTags, ApiBearerAuth, ApiOperation } from "@nestjs/swagger";
import { CurrentUser } from "../auth/auth.decorator";
import type { AuthUser } from "../auth/auth.types";
import { LeadgenService, type PromoteInput } from "./leadgen.service";

@ApiTags("leadgen")
@ApiBearerAuth()
@Controller("api/v1/leadgen")
export class LeadgenController {
  constructor(private readonly leadgen: LeadgenService) {}

  @Post("promote")
  @HttpCode(200)
  @ApiOperation({ summary: "Promote one or more qualified candidates into real Atlas leads" })
  async promote(@CurrentUser() user: AuthUser, @Body() body: { candidates?: PromoteInput[]; candidate?: PromoteInput }) {
    const list = body.candidates ?? (body.candidate ? [body.candidate] : []);
    const results = [];
    for (const c of list) {
      if (!c?.candidateId || !c?.name) continue;
      try {
        results.push({ candidateId: c.candidateId, ...(await this.leadgen.promote(user.orgId, c)) });
      } catch (e) {
        results.push({ candidateId: c.candidateId, error: (e as Error).message });
      }
    }
    return { data: { promoted: results.filter((r) => "leadId" in r).length, results } };
  }

  @Post("deepen")
  @HttpCode(200)
  @ApiOperation({ summary: "Enrich a promoted lead (find decision-maker contact + email)" })
  async deepen(@CurrentUser() user: AuthUser, @Body() body: { leadId?: string }) {
    if (!body?.leadId) return { data: { error: "leadId required" } };
    return { data: await this.leadgen.deepen(user.orgId, body.leadId) };
  }

  @Post("source-apollo")
  @HttpCode(200)
  @ApiOperation({ summary: "PAID: source ICP buyers via Apify Apollo into the candidate pool (opt-in, budget-gated)" })
  async sourceApollo(@CurrentUser() user: AuthUser, @Body() body: { niche?: string; maxItems?: number; countries?: string[] }) {
    const niche = (body?.niche ?? "").trim();
    if (!niche) return { data: { error: "niche required" } };
    return { data: await this.leadgen.sourceApollo(user.orgId, niche, { maxItems: body.maxItems, countries: body.countries }) };
  }
}
