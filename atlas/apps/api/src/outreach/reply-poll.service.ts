import { Inject, Injectable, Logger } from "@nestjs/common";
import { and, eq, isNotNull, ne, inArray } from "drizzle-orm";
import { DRIZZLE } from "../drizzle/drizzle.constants";
import type { Db } from "@atlas/db";
import { schema } from "@atlas/db";
import { GmailClient } from "@atlas/connectors";
import { RuntimeService } from "../runtime/runtime.service";
import { AtlasConfigService } from "../config/config.service";
import { ReplyClassifierService } from "./reply-classifier.service";
import { ReplyRoutingService } from "./reply-routing.service";
import { SendingAccountService } from "../sending/sending-account.service";
import { isBounceMessage } from "./bounce";

@Injectable()
export class ReplyPollService {
  private readonly logger = new Logger(ReplyPollService.name);

  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    private readonly runtime: RuntimeService,
    private readonly config: AtlasConfigService,
    private readonly classifier: ReplyClassifierService,
    private readonly routing: ReplyRoutingService,
    private readonly accounts: SendingAccountService,
  ) {}

  /** Poll every org that has outreach threads awaiting a reply. */
  async pollAll(): Promise<void> {
    const orgs = await this.db
      .selectDistinct({ org: schema.outreachSequenceState.organizationId })
      .from(schema.outreachSequenceState)
      .where(isNotNull(schema.outreachSequenceState.threadId));
    for (const { org } of orgs) {
      try {
        await this.pollOrg(org);
      } catch (err) {
        this.logger.warn(`Reply poll failed for org ${org}: ${err instanceof Error ? err.message : err}`);
      }
    }
  }

  /** Check each tracked thread for this org for new inbound replies, per Gmail mailbox. */
  async pollOrg(orgId: string): Promise<{ checked: number; replies: number }> {
    const gmailAccts = await this.accounts.gmailAccounts(orgId);
    if (gmailAccts.length === 0) return { checked: 0, replies: 0 };

    let checked = 0, replies = 0;
    for (const acct of gmailAccts) {
      let gmail: GmailClient;
      try {
        gmail = new GmailClient(orgId, this.accounts.gmailCreds(acct) as any, this.runtime.getRuntime());
      } catch { continue; }

      // Live threads sent from THIS mailbox that we're still waiting on.
      const states = await this.db
        .select({ leadId: schema.outreachSequenceState.leadId, threadId: schema.outreachSequenceState.threadId })
        .from(schema.outreachSequenceState)
        .where(and(
          eq(schema.outreachSequenceState.organizationId, orgId),
          eq(schema.outreachSequenceState.sendingAccountId, acct.id),
          isNotNull(schema.outreachSequenceState.threadId),
          ne(schema.outreachSequenceState.status, "stopped"),
        ));
      checked += states.length;
      for (const s of states) {
        if (!s.threadId) continue;
        try {
          if (await this.checkThread(orgId, s.leadId, s.threadId, gmail)) replies++;
        } catch (err) {
          this.logger.warn(`Thread check failed (lead ${s.leadId}): ${err instanceof Error ? err.message : err}`);
        }
      }
    }
    return { checked, replies };
  }

  private async checkThread(orgId: string, leadId: string, threadId: string, gmail: GmailClient): Promise<boolean> {
    const messages = await gmail.getThread(threadId);
    // Inbound = in the inbox and not one of our sent messages.
    const inbound = messages.filter((m) => (m.labelIds ?? []).includes("INBOX") && !(m.labelIds ?? []).includes("SENT"));
    if (inbound.length === 0) return false;

    // Skip ones we've already recorded.
    const ids = inbound.map((m) => m.id);
    const seen = await this.db
      .select({ pid: schema.emails.providerMessageId })
      .from(schema.emails)
      .where(and(eq(schema.emails.organizationId, orgId), inArray(schema.emails.providerMessageId, ids)));
    const seenSet = new Set(seen.map((s) => s.pid));
    const fresh = inbound.filter((m) => !seenSet.has(m.id));
    if (fresh.length === 0) return false;

    let realReply = false, bounced = false;
    for (const msg of fresh) {
      const text = msg.body || msg.snippet || "";
      // Delivery-failure notice? Record as a bounce (NOT a reply) so it feeds the breaker.
      if (isBounceMessage({ from: msg.from, subject: msg.subject, body: text })) {
        await this.db.insert(schema.emails).values({
          organizationId: orgId, leadId, direction: "inbound",
          providerMessageId: msg.id, threadId, subject: msg.subject, body: text,
          status: "bounced", sentiment: null, intentSummary: "Delivery failure (bounce)",
          createdAt: new Date() as any,
        });
        bounced = true;
        continue;
      }
      const cls = await this.classifier.classify(orgId, msg.subject ?? "", text);

      await this.db.insert(schema.emails).values({
        organizationId: orgId, leadId, direction: "inbound",
        providerMessageId: msg.id, threadId, subject: msg.subject, body: text,
        status: "replied", sentiment: cls.sentiment, intentSummary: cls.summary,
        createdAt: new Date() as any,
      });

      // Auto-replies (OOO) don't count — keep the sequence running.
      if (cls.sentiment === "auto_reply") continue;
      realReply = true;

      // Mark our latest outbound in this thread as replied.
      await this.db
        .update(schema.emails)
        .set({ repliedAt: new Date(), status: "replied" })
        .where(and(eq(schema.emails.leadId, leadId), eq(schema.emails.direction, "outbound"), eq(schema.emails.threadId, threadId)));

      await this.db.insert(schema.activities).values({
        organizationId: orgId, leadId, actorType: "system", verb: "reply_received",
        meta: { sentiment: cls.sentiment, summary: cls.summary, from: msg.from },
      });
    }

    if (bounced) {
      await this.routing.recordBounce(orgId, leadId);
      return true;
    }
    if (!realReply) return false;

    // A human replied → stop the sequence and route by the LATEST sentiment (shared).
    await this.routing.routeReply(orgId, leadId);
    return true;
  }
}
