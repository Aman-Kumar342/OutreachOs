import { BadRequestException, Body, Controller, Delete, Get, Param, Patch, Post } from "@nestjs/common";
import { ApiTags, ApiBearerAuth, ApiOperation } from "@nestjs/swagger";
import { CurrentUser } from "../auth/auth.decorator";
import type { AuthUser } from "../auth/auth.types";
import { AutoReplyRulesService, type MatchType, type RuleAction } from "./auto-reply-rules.service";

const MATCH_TYPES = ["keyword", "regex", "sentiment", "any"];
const ACTIONS = ["suppress", "stop", "handoff", "reschedule", "draft_reply"];

function validate(body: { matchType?: string; matchValue?: string; action?: string }) {
  if (body.matchType !== undefined && !MATCH_TYPES.includes(body.matchType)) throw new BadRequestException("invalid matchType");
  if (body.action !== undefined && !ACTIONS.includes(body.action)) throw new BadRequestException("invalid action");
  if (typeof body.matchValue === "string" && body.matchValue.length > 200) throw new BadRequestException("matchValue too long (max 200)");
}

interface RuleBody {
  name?: string;
  enabled?: boolean;
  priority?: number;
  matchType?: MatchType;
  matchValue?: string;
  action?: RuleAction;
  actionParam?: string | null;
}

@ApiTags("auto-reply-rules")
@ApiBearerAuth()
@Controller("api/v1/auto-reply-rules")
export class AutoReplyRulesController {
  constructor(private readonly rules: AutoReplyRulesService) {}

  @Get()
  @ApiOperation({ summary: "List auto-reply rules" })
  async list(@CurrentUser() user: AuthUser) {
    return { data: await this.rules.list(user.orgId) };
  }

  @Post()
  @ApiOperation({ summary: "Create an auto-reply rule" })
  async add(@CurrentUser() user: AuthUser, @Body() body: RuleBody) {
    validate(body);
    return { data: await this.rules.add(user.orgId, body) };
  }

  @Patch(":id")
  @ApiOperation({ summary: "Update an auto-reply rule" })
  async update(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: RuleBody) {
    validate(body);
    return { data: await this.rules.update(user.orgId, id, body) };
  }

  @Delete(":id")
  @ApiOperation({ summary: "Delete an auto-reply rule" })
  async remove(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return { data: await this.rules.remove(user.orgId, id) };
  }
}
