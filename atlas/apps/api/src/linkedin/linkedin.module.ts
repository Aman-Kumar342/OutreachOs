import { Module } from "@nestjs/common";
import { LinkedinCliService } from "./linkedin-cli.service";
import { LinkedinScoutService } from "./linkedin-scout.service";
import { LinkedinPolicyService } from "./linkedin-policy.service";
import { LinkedinSequenceService } from "./linkedin-sequence.service";
import { LinkedinSequenceProcessor } from "./linkedin-sequence.processor";
import { LinkedinController } from "./linkedin.controller";

/**
 * LinkedIn channel (self-hosted via the MIT linkedin-agent-cli sidecar).
 * L0: the CLI bridge. L1: the discovery scout (feeds the shared pool). L2: the
 * guardrail (caps/warm-up/window/breaker). L3: the outreach executor (connect →
 * status poll → message → follow-ups), every action gated by L2.
 */
@Module({
  controllers: [LinkedinController],
  providers: [LinkedinCliService, LinkedinScoutService, LinkedinPolicyService, LinkedinSequenceService, LinkedinSequenceProcessor],
  exports: [LinkedinCliService, LinkedinScoutService, LinkedinPolicyService, LinkedinSequenceService],
})
export class LinkedinModule {}
