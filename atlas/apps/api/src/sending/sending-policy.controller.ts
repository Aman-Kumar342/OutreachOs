import { Body, Controller, Get, Patch } from "@nestjs/common";
import { ApiTags, ApiBearerAuth, ApiOperation } from "@nestjs/swagger";
import { CurrentUser } from "../auth/auth.decorator";
import type { AuthUser } from "../auth/auth.types";
import { SendingPolicyService, type OutreachPolicy } from "./sending-policy.service";

@ApiTags("sending-policy")
@ApiBearerAuth()
@Controller("api/v1/sending-policy")
export class SendingPolicyController {
  constructor(private readonly policy: SendingPolicyService) {}

  @Get()
  @ApiOperation({ summary: "Get sending window + bounce-guard policy and the current bounce rate" })
  async get(@CurrentUser() user: AuthUser) {
    const policy = await this.policy.getPolicy(user.orgId);
    const bounce = await this.policy.bounceStats(user.orgId, policy.bounceGuard.windowHours);
    return { data: { policy, bounce } };
  }

  @Patch()
  @ApiOperation({ summary: "Update sending window + bounce-guard policy" })
  async update(@CurrentUser() user: AuthUser, @Body() body: Partial<OutreachPolicy>) {
    return { data: await this.policy.updatePolicy(user.orgId, body) };
  }
}
