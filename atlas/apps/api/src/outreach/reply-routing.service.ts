import { Inject, Injectable, Logger } from "@nestjs/common";
import { and, eq, desc } from "drizzle-orm";
import { DRIZZLE } from "../drizzle/drizzle.constants";
import type { Db } from "@atlas/db";
import { schema } from "@atlas/db";
import { SequenceService } from "./sequence.service";
import { SuppressionService } from "../suppression/suppression.service";
import { AutoReplyRulesService } from "./auto-reply-rules.service";

/**
 * Shared reply routing — used by BOTH the Gmail reply poller and the IMAP
 * (Smartlead SMTP) reply poller so the handoff/close behaviour can't drift.
 *
 * Call AFTER a real (non-auto-reply) inbound message has been recorded for the
 * lead. First runs the user's auto-reply RULES (a match fully handles the lead);
 * if nothing matches, falls back to default sentiment routing:
 *   positive → needs_handoff + a high-priority task (O5 handoff)
 *   negative → closed_lost (+ auto-suppress)
 *   neutral  → replied
 */
@Injectable()
export class ReplyRoutingService {
  private readonly logger = new Logger(ReplyRoutingService.name);

  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    private readonly sequence: SequenceService,
    private readonly suppressions: SuppressionService,
    private readonly rules: AutoReplyRulesService,
  ) {}

  async routeReply(orgId: string, leadId: string): Promise<void> {
    const [latest] = await this.db
      .select({ sentiment: schema.emails.sentiment, summary: schema.emails.intentSummary, subject: schema.emails.subject, body: schema.emails.body })
      .from(schema.emails)
      .where(and(eq(schema.emails.leadId, leadId), eq(schema.emails.direction, "inbound")))
      .orderBy(desc(schema.emails.createdAt))
      .limit(1);
    const sentiment = latest?.sentiment ?? "neutral";
    const email = await this.contactEmail(leadId);
    const company = await this.companyName(leadId);

    // Auto-reply rules run FIRST. A matched rule fully handles the lead (and may
    // keep the sequence alive, e.g. "reschedule"), so we stop here on a match.
    const ruled = await this.rules.evaluate(orgId, {
      leadId,
      subject: latest?.subject ?? "",
      body: latest?.body ?? "",
      sentiment,
      contactEmail: email,
      companyName: company,
    });
    if (ruled) {
      this.logger.log(`Reply for lead ${leadId} handled by rule "${ruled.rule}" → ${ruled.action}`);
      return;
    }

    // No rule matched → default sentiment routing.
    await this.sequence.stop(orgId, leadId, "reply received");

    if (sentiment === "positive") {
      await this.db.update(schema.leads)
        .set({ outreachStatus: "needs_handoff", pipelineStage: "interested" as any, lastActivityAt: new Date() })
        .where(eq(schema.leads.id, leadId));
      await this.db.insert(schema.tasks).values({
        organizationId: orgId, leadId,
        title: `${company ?? "A lead"} replied — take over`,
        description: latest?.summary ?? "Positive reply to outreach. Switch to manual handling.",
        status: "open", priority: "high",
      });
      await this.db.insert(schema.activities).values({
        organizationId: orgId, leadId, actorType: "system", verb: "handed_off", meta: { reason: "positive reply" },
      });
    } else if (sentiment === "negative") {
      await this.db.update(schema.leads).set({ outreachStatus: "closed_lost" }).where(eq(schema.leads.id, leadId));
      // A negative reply is an opt-out signal — suppress the address so no mailbox re-contacts it.
      if (email) await this.suppressions.add(orgId, email, "email", "unsubscribe");
    } else {
      await this.db.update(schema.leads).set({ outreachStatus: "replied" }).where(eq(schema.leads.id, leadId));
    }

    this.logger.log(`Reply routed for lead ${leadId}: ${sentiment}`);
  }

  /**
   * A delivery-failure notice (DSN) was matched to this lead. Marks the most-recent outbound
   * as bounced (the one signal the bounce circuit-breaker reads), stops the sequence, suppresses
   * the dead address so nothing re-contacts it, and flags the lead as no_contact.
   */
  async recordBounce(orgId: string, leadId: string): Promise<void> {
    await this.sequence.stop(orgId, leadId, "bounced");
    // Mark only the most-recent outbound row as bounced (precise bounce-rate numerator).
    const [latestOut] = await this.db
      .select({ id: schema.emails.id })
      .from(schema.emails)
      .where(and(eq(schema.emails.leadId, leadId), eq(schema.emails.direction, "outbound")))
      .orderBy(desc(schema.emails.createdAt))
      .limit(1);
    if (latestOut) {
      await this.db.update(schema.emails).set({ status: "bounced" }).where(eq(schema.emails.id, latestOut.id));
    }
    await this.db.update(schema.leads)
      .set({ outreachStatus: "no_contact", lastActivityAt: new Date() })
      .where(eq(schema.leads.id, leadId));
    const email = await this.contactEmail(leadId);
    if (email) await this.suppressions.add(orgId, email, "email", "bounce");
    await this.db.insert(schema.activities).values({
      organizationId: orgId, leadId, actorType: "system", verb: "bounced", meta: { email },
    });
    this.logger.warn(`Lead ${leadId}: hard bounce — sequence stopped, ${email ?? "address"} suppressed`);
  }

  /** Company name for a lead (for task titles). */
  private async companyName(leadId: string): Promise<string | null> {
    const [row] = await this.db
      .select({ name: schema.companies.name })
      .from(schema.leads)
      .innerJoin(schema.companies, eq(schema.leads.companyId, schema.companies.id))
      .where(eq(schema.leads.id, leadId))
      .limit(1);
    return row?.name ?? null;
  }

  /** Primary contact email for a lead, used to auto-suppress on opt-out. */
  private async contactEmail(leadId: string): Promise<string | null> {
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
