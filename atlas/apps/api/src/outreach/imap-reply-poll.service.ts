import { Inject, Injectable, Logger } from "@nestjs/common";
import { and, eq, isNotNull, ne, inArray } from "drizzle-orm";
import { DRIZZLE } from "../drizzle/drizzle.constants";
import type { Db } from "@atlas/db";
import { schema } from "@atlas/db";
import { ReplyClassifierService } from "./reply-classifier.service";
import { ReplyRoutingService } from "./reply-routing.service";
import { SendingAccountService } from "../sending/sending-account.service";
import { ImapClient, type ImapMessage } from "../sending/imap-client";
import { isBounceMessage } from "./bounce";

const strip = (s: string | null | undefined): string => (s ? s.replace(/[<>]/g, "").trim() : "");

/**
 * Reply polling for SMTP (Smartlead) mailboxes over IMAP.
 *
 * SMTP has no thread API. A prospect's reply automatically carries In-Reply-To /
 * References pointing at the Message-ID of whichever step they replied to, so we
 * match the reply against EVERY Message-ID we've sent that lead (from the emails
 * table), not just the latest. All Message-IDs are compared bracket-stripped so
 * stored "<id@host>" and header "id@host" agree. After matching, the flow is the
 * same as Gmail: dedup, classify, record, route (shared ReplyRoutingService).
 */
@Injectable()
export class ImapReplyPollService {
  private readonly logger = new Logger(ImapReplyPollService.name);

  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    private readonly classifier: ReplyClassifierService,
    private readonly routing: ReplyRoutingService,
    private readonly accounts: SendingAccountService,
    private readonly imap: ImapClient,
  ) {}

  /** Poll every org that has SMTP threads awaiting a reply. */
  async pollAll(): Promise<void> {
    const orgs = await this.db
      .selectDistinct({ org: schema.outreachSequenceState.organizationId })
      .from(schema.outreachSequenceState)
      .where(isNotNull(schema.outreachSequenceState.threadId));
    for (const { org } of orgs) {
      try {
        await this.pollOrg(org);
      } catch (err) {
        this.logger.warn(`IMAP reply poll failed for org ${org}: ${err instanceof Error ? err.message : err}`);
      }
    }
  }

  async pollOrg(orgId: string): Promise<{ checked: number; replies: number }> {
    const smtpAccts = await this.accounts.smtpAccounts(orgId);
    if (smtpAccts.length === 0) return { checked: 0, replies: 0 };

    let checked = 0, replies = 0;
    for (const acct of smtpAccts) {
      // Leads with a live (non-stopped) sequence sent from THIS mailbox.
      const states = await this.db
        .select({ leadId: schema.outreachSequenceState.leadId, threadId: schema.outreachSequenceState.threadId })
        .from(schema.outreachSequenceState)
        .where(and(
          eq(schema.outreachSequenceState.organizationId, orgId),
          eq(schema.outreachSequenceState.sendingAccountId, acct.id),
          isNotNull(schema.outreachSequenceState.threadId),
          ne(schema.outreachSequenceState.status, "stopped"),
        ));
      if (states.length === 0) continue;
      checked += states.length;
      const leadIds = Array.from(new Set(states.map((s) => s.leadId)));

      // Map EVERY Message-ID we've sent these leads → { leadId, threadId-for-grouping }.
      const outbound = await this.db
        .select({ pid: schema.emails.providerMessageId, leadId: schema.emails.leadId, threadId: schema.emails.threadId })
        .from(schema.emails)
        .where(and(
          eq(schema.emails.organizationId, orgId),
          eq(schema.emails.direction, "outbound"),
          inArray(schema.emails.leadId, leadIds),
          isNotNull(schema.emails.providerMessageId),
        ));
      const sentByMsgId = new Map<string, { leadId: string; threadId: string | null }>();
      for (const o of outbound) {
        const key = strip(o.pid);
        if (key && !sentByMsgId.has(key)) sentByMsgId.set(key, { leadId: o.leadId!, threadId: o.threadId });
      }
      if (sentByMsgId.size === 0) continue;

      let inbox: ImapMessage[];
      try {
        inbox = await this.imap.recentInbox(this.accounts.smtpConfig(acct));
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        this.logger.warn(`IMAP read failed for ${acct.fromEmail}: ${msg}`);
        // Generic message only — never persist host/credential details to the UI.
        await this.db.update(schema.sendingAccounts)
          .set({ lastError: "IMAP connection or read failed — check the mailbox's IMAP settings." })
          .where(eq(schema.sendingAccounts.id, acct.id));
        continue;
      }

      // Match each inbox message to a sent Message-ID via In-Reply-To / References.
      const matched = new Map<string, { leadId: string; threadId: string | null; messages: ImapMessage[] }>();
      for (const m of inbox) {
        const refs = [m.inReplyTo, ...m.references].map(strip).filter(Boolean);
        const hit = refs.find((r) => sentByMsgId.has(r));
        if (!hit) continue;
        const { leadId, threadId } = sentByMsgId.get(hit)!;
        if (!matched.has(leadId)) matched.set(leadId, { leadId, threadId, messages: [] });
        matched.get(leadId)!.messages.push(m);
      }
      if (matched.size === 0) continue;

      for (const { leadId, threadId, messages } of Array.from(matched.values())) {
        // Mailbox-unique provider id so 'imap-<uid>' fallbacks can't collide across mailboxes.
        const withPid = messages.map((m) => ({
          m,
          pid: m.messageId.startsWith("imap-") ? `imap-${acct.id}-${m.messageId.slice(5)}` : m.messageId,
        }));
        const ids = withPid.map((x) => x.pid);
        const seen = await this.db
          .select({ pid: schema.emails.providerMessageId })
          .from(schema.emails)
          .where(and(eq(schema.emails.organizationId, orgId), inArray(schema.emails.providerMessageId, ids)));
        const seenSet = new Set(seen.map((s) => s.pid));
        const fresh = withPid.filter((x) => !seenSet.has(x.pid));
        if (fresh.length === 0) continue;

        let realReply = false, bounced = false;
        for (const { m, pid } of fresh) {
          // Delivery-failure notice? Record as a bounce (NOT a reply) so it feeds the breaker.
          if (isBounceMessage({ from: m.from, subject: m.subject, body: m.text })) {
            await this.db.insert(schema.emails).values({
              organizationId: orgId, leadId, direction: "inbound",
              providerMessageId: pid, threadId, subject: m.subject, body: m.text || "",
              status: "bounced", sentiment: null, intentSummary: "Delivery failure (bounce)",
              createdAt: new Date() as any,
            }).onConflictDoNothing();
            bounced = true;
            continue;
          }
          let sentiment = "neutral", summary: string | null = null;
          try {
            const cls = await this.classifier.classify(orgId, m.subject ?? "", m.text || "");
            sentiment = cls.sentiment; summary = cls.summary;
          } catch (err) {
            // Classify failure must NOT drop the reply — record it neutral so a human still sees it.
            this.logger.warn(`Classify failed (lead ${leadId}): ${err instanceof Error ? err.message : err}`);
          }
          // Unique (org, providerMessageId) index makes this idempotent across concurrent polls.
          await this.db.insert(schema.emails).values({
            organizationId: orgId, leadId, direction: "inbound",
            providerMessageId: pid, threadId, subject: m.subject, body: m.text || "",
            status: "replied", sentiment, intentSummary: summary,
            createdAt: new Date() as any,
          }).onConflictDoNothing();

          if (sentiment === "auto_reply") continue; // OOO → keep sending
          realReply = true;
          // Mark this lead's outbound as replied (by lead, not threadId — SMTP thread ids vary per step).
          await this.db.update(schema.emails)
            .set({ repliedAt: new Date(), status: "replied" })
            .where(and(eq(schema.emails.leadId, leadId), eq(schema.emails.direction, "outbound")));
          await this.db.insert(schema.activities).values({
            organizationId: orgId, leadId, actorType: "system", verb: "reply_received",
            meta: { sentiment, summary, from: m.from, via: "imap" },
          });
        }

        if (bounced) {
          await this.routing.recordBounce(orgId, leadId);
        } else if (realReply) {
          await this.routing.routeReply(orgId, leadId);
          replies++;
        }
      }
    }
    return { checked, replies };
  }
}
