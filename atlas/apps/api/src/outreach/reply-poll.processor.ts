import { Processor, WorkerHost, InjectQueue } from "@nestjs/bullmq";
import { Logger, type OnModuleInit } from "@nestjs/common";
import type { Job, Queue } from "bullmq";
import { ReplyPollService } from "./reply-poll.service";
import { ImapReplyPollService } from "./imap-reply-poll.service";
import { WORKER_OPTS } from "../queue/queue.constants";

/**
 * Polls for replies every 10 min. Runs BOTH the Gmail poller (Gmail API) and the
 * IMAP poller (Smartlead SMTP mailboxes). No public webhook needed.
 */
@Processor("reply_poll", WORKER_OPTS)
export class ReplyPollProcessor extends WorkerHost implements OnModuleInit {
  private readonly logger = new Logger(ReplyPollProcessor.name);

  constructor(
    @InjectQueue("reply_poll") private readonly queue: Queue,
    private readonly poller: ReplyPollService,
    private readonly imapPoller: ImapReplyPollService,
  ) {
    super();
  }

  async onModuleInit() {
    await this.queue.upsertJobScheduler("reply-poll-cron", { every: 600_000 }, { name: "poll" });
    this.logger.log("Reply poller scheduled (every 10 min) — Gmail + IMAP");
  }

  async process(_job: Job): Promise<void> {
    // Independent: an IMAP failure must not block Gmail polling and vice-versa.
    await Promise.allSettled([this.poller.pollAll(), this.imapPoller.pollAll()]);
  }
}
