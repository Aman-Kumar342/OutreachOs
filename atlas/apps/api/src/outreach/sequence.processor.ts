import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Logger } from "@nestjs/common";
import type { Job } from "bullmq";
import { SequenceService } from "./sequence.service";
import { WORKER_OPTS } from "../queue/queue.constants";

interface SequenceJob {
  kind: string;
  organizationId: string;
  leadId: string;
}

/** Drives the email follow-up sequence: sends the next step + schedules the following one. */
@Processor("sequence", WORKER_OPTS)
export class SequenceProcessor extends WorkerHost {
  private readonly logger = new Logger(SequenceProcessor.name);

  constructor(private readonly sequence: SequenceService) {
    super();
  }

  async process(job: Job<SequenceJob>): Promise<void> {
    if (job.data.kind !== "sequence_step") return;
    try {
      await this.sequence.advance(job.data.organizationId, job.data.leadId);
    } catch (err) {
      this.logger.error(`Sequence step failed for lead ${job.data.leadId}: ${err instanceof Error ? err.message : err}`);
      throw err;
    }
  }
}
