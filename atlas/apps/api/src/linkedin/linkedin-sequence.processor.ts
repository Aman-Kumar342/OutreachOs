import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Logger } from "@nestjs/common";
import type { Job } from "bullmq";
import { LinkedinSequenceService } from "./linkedin-sequence.service";
import { WORKER_OPTS, QUEUE_CONCURRENCY } from "../queue/queue.constants";

interface LiStepJob {
  kind: "li_step";
  organizationId: string;
  leadId: string;
}

/** Advances LinkedIn sequences. Jobs are self-scheduling (the service enqueues the next step
 * with the right delay); every action inside advance() is gated by the L2 guardrail. */
// Low concurrency: all CLI verbs serialize onto ONE bound browser anyway, so extra workers just queue.
@Processor("linkedin_sequence", { ...WORKER_OPTS, concurrency: QUEUE_CONCURRENCY.linkedin_sequence })
export class LinkedinSequenceProcessor extends WorkerHost {
  private readonly logger = new Logger(LinkedinSequenceProcessor.name);

  constructor(private readonly sequence: LinkedinSequenceService) {
    super();
  }

  async process(job: Job<LiStepJob>): Promise<void> {
    if (job.data?.kind !== "li_step") return;
    try {
      await this.sequence.advance(job.data.organizationId, job.data.leadId);
    } catch (e) {
      this.logger.warn(`LinkedIn sequence step failed (lead ${job.data.leadId}): ${e instanceof Error ? e.message : e}`);
      throw e;
    }
  }
}
