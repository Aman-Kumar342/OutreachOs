import { Inject, Injectable, Logger } from "@nestjs/common";
import { InjectQueue } from "@nestjs/bullmq";
import type { Queue } from "bullmq";
import { and, asc, eq, gt } from "drizzle-orm";
import { DRIZZLE } from "../drizzle/drizzle.constants";
import type { Db } from "@atlas/db";
import { schema } from "@atlas/db";
import { RuntimeService } from "../runtime/runtime.service";
import { AtlasConfigService } from "../config/config.service";
import { SendingAccountService } from "../sending/sending-account.service";
import { SendingPolicyService } from "../sending/sending-policy.service";
import { SuppressionService } from "../suppression/suppression.service";

/** Days BEFORE sending step k+1, indexed by how many steps already sent. step1 = 0 (on approve). */
export const STEP_GAP_DAYS = [0, 3, 5, 7, 7];
/** Delay (ms) BEFORE sending step k+1. */
const STEP_DELAYS_MS = STEP_GAP_DAYS.map((d) => d * 86_400_000);

@Injectable()
export class SequenceService {
  private readonly logger = new Logger(SequenceService.name);

  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    @InjectQueue("sequence") private readonly sequenceQueue: Queue,
    private readonly runtime: RuntimeService,
    private readonly config: AtlasConfigService,
    private readonly accounts: SendingAccountService,
    private readonly policy: SendingPolicyService,
    private readonly suppressions: SuppressionService,
  ) {}

  /** Whether this org has at least one active sending mailbox (required to send). */
  async canSend(orgId: string): Promise<boolean> {
    // Self-heal: register a connected-but-unregistered Gmail as a mailbox before checking capacity.
    await this.accounts.ensureGmailFromConnector(orgId);
    return (await this.accounts.capacityToday(orgId)).active > 0;
  }

  /** Begin the email follow-up sequence for a lead (called when the user approves step 1). */
  async start(orgId: string, leadId: string): Promise<{ started: boolean; reason?: string }> {
    const emailDrafts = await this.emailDrafts(orgId, leadId);
    if (emailDrafts.length === 0) return { started: false, reason: "no email drafts" };

    await this.db
      .insert(schema.outreachSequenceState)
      .values({
        organizationId: orgId,
        leadId,
        status: "active",
        channel: "email",
        currentStep: 0,
        totalSteps: emailDrafts.length,
      })
      .onConflictDoUpdate({
        target: schema.outreachSequenceState.leadId,
        set: { status: "active", currentStep: 0, totalSteps: emailDrafts.length, updatedAt: new Date() },
      });

    await this.db.update(schema.leads).set({ outreachStatus: "sequence_active" }).where(eq(schema.leads.id, leadId));
    // Send step 1 immediately.
    await this.sequenceQueue.add("sequence_step", { kind: "sequence_step", organizationId: orgId, leadId });
    return { started: true };
  }

  /** Stop a lead's sequence (reply received, or manual). */
  async stop(orgId: string, leadId: string, reason: string) {
    await this.db
      .update(schema.outreachSequenceState)
      .set({ status: "stopped", updatedAt: new Date() })
      .where(and(eq(schema.outreachSequenceState.organizationId, orgId), eq(schema.outreachSequenceState.leadId, leadId)));
    this.logger.log(`Sequence stopped for lead ${leadId}: ${reason}`);
  }

  /** Pause the sequence and resume it in `days` (e.g. "circle back in Q3"). Keeps it active. */
  async snooze(orgId: string, leadId: string, days: number, reason: string) {
    const delayMs = Math.max(1, days) * 86_400_000;
    const nextSendAt = new Date(Date.now() + delayMs);
    // Watermark NOW so the reply that triggered this snooze won't immediately re-stop the resumed step.
    await this.db
      .update(schema.outreachSequenceState)
      .set({ status: "active", nextSendAt, replyWatermark: new Date(), updatedAt: new Date() })
      .where(and(eq(schema.outreachSequenceState.organizationId, orgId), eq(schema.outreachSequenceState.leadId, leadId)));
    await this.sequenceQueue.add(
      "sequence_step",
      { kind: "sequence_step", organizationId: orgId, leadId },
      { delay: delayMs },
    );
    this.logger.log(`Sequence snoozed ${days}d for lead ${leadId}: ${reason}`);
  }

  /**
   * Send the next un-sent step and schedule the following one. Called by the sequence processor.
   * Stops the sequence if a reply was detected.
   */
  async advance(orgId: string, leadId: string): Promise<void> {
    const [state] = await this.db
      .select()
      .from(schema.outreachSequenceState)
      .where(and(eq(schema.outreachSequenceState.organizationId, orgId), eq(schema.outreachSequenceState.leadId, leadId)))
      .limit(1);
    if (!state || state.status !== "active") return;

    // Stop-on-reply: an inbound email for this lead halts the sequence (handoff handled in O4/O5).
    // Replies at/before replyWatermark are ignored — set when a rule snoozes/reschedules a lead so
    // the reply that triggered the snooze doesn't immediately re-stop the resumed step.
    const replyConds = [eq(schema.emails.leadId, leadId), eq(schema.emails.direction, "inbound")];
    if (state.replyWatermark) replyConds.push(gt(schema.emails.createdAt, state.replyWatermark));
    const [reply] = await this.db
      .select({ id: schema.emails.id })
      .from(schema.emails)
      .where(and(...replyConds))
      .limit(1);
    if (reply) {
      await this.stop(orgId, leadId, "reply received");
      await this.db.update(schema.leads).set({ outreachStatus: "replied" }).where(eq(schema.leads.id, leadId));
      return;
    }

    const drafts = await this.emailDrafts(orgId, leadId);
    const next = drafts[state.currentStep]; // currentStep = number already sent → index of next
    if (!next) {
      await this.db
        .update(schema.outreachSequenceState)
        .set({ status: "completed", updatedAt: new Date() })
        .where(eq(schema.outreachSequenceState.id, state.id));
      await this.db.update(schema.leads).set({ outreachStatus: "awaiting_reply" }).where(eq(schema.leads.id, leadId));
      return;
    }

    const to = await this.recipient(leadId);
    if (!to) {
      await this.stop(orgId, leadId, "no recipient email");
      await this.db.update(schema.leads).set({ outreachStatus: "no_contact" }).where(eq(schema.leads.id, leadId));
      return;
    }

    // Hard compliance gate: never email a suppressed address/domain (unsubscribes, bounces, manual).
    if (await this.suppressions.isSuppressed(orgId, to)) {
      await this.stop(orgId, leadId, "recipient suppressed");
      await this.db.update(schema.leads).set({ outreachStatus: "closed_lost" }).where(eq(schema.leads.id, leadId));
      await this.db.insert(schema.activities).values({
        organizationId: orgId, leadId, actorType: "system", verb: "send_blocked", meta: { reason: "suppressed", to },
      });
      this.logger.warn(`Lead ${leadId}: recipient ${to} is suppressed — sequence stopped`);
      return;
    }

    // Deliverability guardrail #1 — sending window. Outside business hours? Defer to the next open slot.
    const windowDelay = this.policy.nextOpenDelayMs(new Date(), (await this.policy.getPolicy(orgId)).sendingWindow);
    if (windowDelay > 0) {
      await this.db.update(schema.outreachSequenceState)
        .set({ status: "active", nextSendAt: new Date(Date.now() + windowDelay), updatedAt: new Date() })
        .where(eq(schema.outreachSequenceState.id, state.id));
      await this.sequenceQueue.add("sequence_step", { kind: "sequence_step", organizationId: orgId, leadId }, { delay: windowDelay });
      this.logger.log(`Lead ${leadId}: outside sending window — deferring ${Math.round(windowDelay / 60000)}min`);
      return;
    }

    // Deliverability guardrail #2 — bounce circuit-breaker. If the org's bounce rate spiked,
    // mailboxes get paused; back off an hour rather than burning more reputation. Keep the
    // sequence 'active' and ENQUEUE a delayed retry — otherwise the lead is stranded forever
    // (the top-of-advance() guard rejects non-active states, so the breaker would never resume).
    const guard = await this.policy.bounceGuardTripped(orgId);
    if (guard.tripped) {
      await this.db.update(schema.outreachSequenceState)
        .set({ status: "active", nextSendAt: new Date(Date.now() + 3_600_000), updatedAt: new Date() })
        .where(eq(schema.outreachSequenceState.id, state.id));
      await this.sequenceQueue.add("sequence_step", { kind: "sequence_step", organizationId: orgId, leadId }, { delay: 3_600_000 });
      this.logger.warn(`Lead ${leadId}: bounce guard tripped (${(guard.rate * 100).toFixed(1)}%) — deferring 1h`);
      return;
    }

    // Pick the mailbox: the one pinned to this sequence (keeps a thread on one inbox), else
    // rotate to the least-used active mailbox under its daily cap.
    let account = state.sendingAccountId ? await this.accounts.getById(orgId, state.sendingAccountId) : null;
    if (!account || account.status !== "active") account = await this.accounts.pickNext(orgId);
    if (!account) {
      // No mailbox connected, or all are at their daily cap — try again in an hour.
      const anyConnected = await this.canSend(orgId);
      this.logger.warn(`Lead ${leadId}: ${anyConnected ? "all mailboxes at daily cap" : "no sending mailbox"} — retrying later`);
      await this.db.update(schema.outreachSequenceState)
        .set({ status: anyConnected ? "active" : "paused", nextSendAt: new Date(Date.now() + 3_600_000), updatedAt: new Date() })
        .where(eq(schema.outreachSequenceState.id, state.id));
      if (anyConnected) {
        await this.sequenceQueue.add("sequence_step", { kind: "sequence_step", organizationId: orgId, leadId }, { delay: 3_600_000 });
      }
      return;
    }

    // CLAIM this step atomically (CAS on currentStep) BEFORE sending, so a duplicate job delivery
    // (BullMQ is at-least-once — a worker crash redelivers) or two concurrent runs can never
    // double-send to a prospect. The loser of the race sees 0 rows updated and bails.
    const sentStep = state.currentStep + 1;
    const claim = await this.db
      .update(schema.outreachSequenceState)
      .set({ currentStep: sentStep, lastSentAt: new Date(), sendingAccountId: account.id, updatedAt: new Date() })
      .where(and(eq(schema.outreachSequenceState.id, state.id), eq(schema.outreachSequenceState.currentStep, state.currentStep)))
      .returning({ id: schema.outreachSequenceState.id });
    if (claim.length === 0) {
      this.logger.warn(`Lead ${leadId}: step ${sentStep} already claimed by a concurrent run — skipping send`);
      return;
    }

    const sent = await this.accounts.sendVia(orgId, account, {
      to,
      subject: next.subject ?? "Quick idea for you",
      body: next.body ?? "",
      threadId: state.threadId ?? undefined,
    }).catch(async (err) => {
      // Send failed — RELEASE the claim so the job retry re-attempts THIS step (never skips it).
      await this.db.update(schema.outreachSequenceState)
        .set({ currentStep: state.currentStep, updatedAt: new Date() })
        .where(eq(schema.outreachSequenceState.id, state.id));
      throw err;
    });
    const { messageId, threadId } = sent;

    await this.db.insert(schema.emails).values({
      organizationId: orgId, leadId, direction: "outbound",
      providerMessageId: messageId, threadId, subject: next.subject, body: next.body,
      sentAt: new Date(), status: "sent",
    });
    await this.db.update(schema.outreachDrafts).set({ status: "sent", sentAt: new Date() }).where(eq(schema.outreachDrafts.id, next.id));
    // currentStep/lastSentAt/sendingAccountId were set by the claim; just record the thread.
    await this.db
      .update(schema.outreachSequenceState)
      .set({ threadId, updatedAt: new Date() })
      .where(eq(schema.outreachSequenceState.id, state.id));
    await this.db.insert(schema.activities).values({
      organizationId: orgId, leadId, actorType: "agent",
      verb: sentStep === 1 ? "email_sent" : "follow_up_sent",
      meta: { step: sentStep, to, subject: next.subject, messageId },
    });

    // Advance lead's pipeline stage on first touch.
    if (sentStep === 1) {
      await this.db.update(schema.leads).set({ pipelineStage: "contacted" as any, lastActivityAt: new Date() }).where(eq(schema.leads.id, leadId));
    }

    // Schedule the next step (if any) with the cadence delay.
    if (sentStep < state.totalSteps) {
      const delay = STEP_DELAYS_MS[sentStep] ?? STEP_DELAYS_MS[STEP_DELAYS_MS.length - 1];
      const nextDraft = drafts[sentStep];
      if (nextDraft) {
        await this.db.update(schema.outreachDrafts).set({ status: "scheduled", sendAt: new Date(Date.now() + delay) }).where(eq(schema.outreachDrafts.id, nextDraft.id));
      }
      await this.db
        .update(schema.outreachSequenceState)
        .set({ nextSendAt: new Date(Date.now() + delay) })
        .where(eq(schema.outreachSequenceState.id, state.id));
      await this.sequenceQueue.add(
        "sequence_step",
        { kind: "sequence_step", organizationId: orgId, leadId },
        { delay },
      );
      await this.db.update(schema.leads).set({ outreachStatus: "awaiting_reply" }).where(eq(schema.leads.id, leadId));
    } else {
      await this.db
        .update(schema.outreachSequenceState)
        .set({ status: "completed", updatedAt: new Date() })
        .where(eq(schema.outreachSequenceState.id, state.id));
      await this.db.update(schema.leads).set({ outreachStatus: "awaiting_reply" }).where(eq(schema.leads.id, leadId));
    }

    this.logger.log(`Sequence step ${sentStep}/${state.totalSteps} sent to ${to} for lead ${leadId}`);
  }

  /** Email drafts for a lead in send order (step asc). */
  private async emailDrafts(orgId: string, leadId: string) {
    return this.db
      .select({ id: schema.outreachDrafts.id, step: schema.outreachDrafts.step, subject: schema.outreachDrafts.subject, body: schema.outreachDrafts.body })
      .from(schema.outreachDrafts)
      .where(and(
        eq(schema.outreachDrafts.organizationId, orgId),
        eq(schema.outreachDrafts.leadId, leadId),
        eq(schema.outreachDrafts.channel, "email" as any),
      ))
      .orderBy(asc(schema.outreachDrafts.step));
  }

  private async recipient(leadId: string): Promise<string | null> {
    const [lead] = await this.db
      .select({ primaryContactId: schema.leads.primaryContactId })
      .from(schema.leads)
      .where(eq(schema.leads.id, leadId))
      .limit(1);
    if (!lead?.primaryContactId) return null;
    const [c] = await this.db
      .select({ email: schema.contacts.email })
      .from(schema.contacts)
      .where(eq(schema.contacts.id, lead.primaryContactId))
      .limit(1);
    return c?.email ?? null;
  }
}
