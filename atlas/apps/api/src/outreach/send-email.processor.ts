import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Inject, Logger } from "@nestjs/common";
import type { Job } from "bullmq";
import { eq } from "drizzle-orm";
import { DRIZZLE } from "../drizzle/drizzle.constants";
import type { Db } from "@atlas/db";
import { schema } from "@atlas/db";
import { GmailClient, CredentialStore } from "@atlas/connectors";
import { RuntimeService } from "../runtime/runtime.service";
import { AtlasConfigService } from "../config/config.service";
import { SuppressionService } from "../suppression/suppression.service";
import { WORKER_OPTS } from "../queue/queue.constants";

interface SendEmailJobData {
  kind: "send_email";
  organizationId: string;
  draftId: string;
  leadId: string;
  to: string;
  subject: string;
  body: string;
}

// On "maintenance" queue, not "outreach" — the outreach queue is owned by the
// OutreachAgentProcessor (draft generation). One WorkerHost per queue.
@Processor("maintenance", WORKER_OPTS)
export class SendEmailProcessor extends WorkerHost {
  private readonly logger = new Logger(SendEmailProcessor.name);

  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    private readonly runtime: RuntimeService,
    private readonly config: AtlasConfigService,
    private readonly suppressions: SuppressionService,
  ) {
    super();
  }

  async process(job: Job<SendEmailJobData>): Promise<void> {
    if (job.data.kind !== "send_email") return;

    const { organizationId: orgId, draftId, leadId, to, subject, body } = job.data;

    // Hard compliance gate: never email a suppressed address/domain.
    if (await this.suppressions.isSuppressed(orgId, to)) {
      this.logger.warn(`Skipping send to ${to} for lead ${leadId} — suppressed`);
      await this.db.insert(schema.activities).values({
        organizationId: orgId, leadId, actorType: "system", verb: "send_blocked", meta: { reason: "suppressed", to },
      });
      return;
    }

    const credStore = new CredentialStore({ db: this.db, encKey: this.config.encKey });
    const creds = await credStore.load(orgId, "gmail");
    if (!creds) {
      this.logger.warn(`Org ${orgId}: no Gmail credentials — cannot send`);
      return;
    }

    const gmail = new GmailClient(orgId, creds, this.runtime.getRuntime());

    try {
      const { messageId, threadId } = await gmail.send({ to, subject, body });

      // Record the sent email.
      await this.db.insert(schema.emails).values({
        organizationId: orgId,
        leadId,
        direction: "outbound",
        providerMessageId: messageId,
        threadId,
        subject,
        body,
        sentAt: new Date(),
        status: "sent",
      });

      // Advance pipeline stage from lead_found → contacted (if applicable).
      const [lead] = await this.db
        .select({ stage: schema.leads.pipelineStage })
        .from(schema.leads)
        .where(eq(schema.leads.id, leadId))
        .limit(1);

      if (lead && (lead.stage === "lead_found" || lead.stage === "qualified")) {
        await this.db
          .update(schema.leads)
          .set({ pipelineStage: "contacted" as any, lastActivityAt: new Date() })
          .where(eq(schema.leads.id, leadId));
      }

      // Activity log.
      await this.db.insert(schema.activities).values({
        organizationId: orgId,
        leadId,
        actorType: "system",
        verb: "email_sent",
        meta: { to, subject, messageId, threadId },
      });

      this.logger.log(`Email sent to ${to} for lead ${leadId} (msg: ${messageId})`);
    } catch (err) {
      this.logger.error(`Failed to send email to ${to}:`, err);

      // Record failed attempt. Use 'failed' (transport error) — NOT 'bounced' — so it never
      // feeds the bounce circuit-breaker, which must only react to genuine async bounce signals.
      await this.db.insert(schema.emails).values({
        organizationId: orgId,
        leadId,
        direction: "outbound",
        subject,
        body,
        status: "failed",
      });

      throw err;
    }
  }
}
