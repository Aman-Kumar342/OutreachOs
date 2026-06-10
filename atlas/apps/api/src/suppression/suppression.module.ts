import { Global, Module } from "@nestjs/common";
import { SuppressionService } from "./suppression.service";
import { SuppressionController } from "./suppression.controller";

// Global so the send path (SequenceService, SendEmailProcessor) and reply
// routing can hard-block / auto-add suppressions without import cycles.
@Global()
@Module({
  controllers: [SuppressionController],
  providers: [SuppressionService],
  exports: [SuppressionService],
})
export class SuppressionModule {}
