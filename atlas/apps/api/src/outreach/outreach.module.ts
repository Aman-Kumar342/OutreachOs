import { Module } from "@nestjs/common";
import { OutreachController } from "./outreach.controller";
import { OutreachService } from "./outreach.service";
import { SendEmailProcessor } from "./send-email.processor";
import { SequenceService } from "./sequence.service";
import { SequenceProcessor } from "./sequence.processor";
import { ReplyClassifierService } from "./reply-classifier.service";
import { ReplyRoutingService } from "./reply-routing.service";
import { ReplyPollService } from "./reply-poll.service";
import { ImapReplyPollService } from "./imap-reply-poll.service";
import { ReplyPollProcessor } from "./reply-poll.processor";
import { AutoReplyRulesService } from "./auto-reply-rules.service";
import { AutoReplyRulesController } from "./auto-reply-rules.controller";

@Module({
  controllers: [OutreachController, AutoReplyRulesController],
  providers: [
    OutreachService,
    SendEmailProcessor,
    SequenceService,
    SequenceProcessor,
    ReplyClassifierService,
    ReplyRoutingService,
    ReplyPollService,
    ImapReplyPollService,
    ReplyPollProcessor,
    AutoReplyRulesService,
  ],
  exports: [OutreachService, SequenceService, ReplyClassifierService, AutoReplyRulesService],
})
export class OutreachModule {}
