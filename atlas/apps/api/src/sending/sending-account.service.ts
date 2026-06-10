import { BadRequestException, Inject, Injectable, Logger, NotFoundException } from "@nestjs/common";
import { and, eq, asc } from "drizzle-orm";
import { DRIZZLE } from "../drizzle/drizzle.constants";
import type { Db } from "@atlas/db";
import { schema } from "@atlas/db";
import { GmailClient, encrypt, decrypt, CredentialStore } from "@atlas/connectors";
import { RuntimeService } from "../runtime/runtime.service";
import { AtlasConfigService } from "../config/config.service";
import { SmtpClient, type SmtpConfig } from "./smtp-client";

export interface SendResult { messageId: string; threadId: string; accountId: string }

@Injectable()
export class SendingAccountService {
  private readonly logger = new Logger(SendingAccountService.name);
  private readonly credStore: CredentialStore;

  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    private readonly config: AtlasConfigService,
    private readonly runtime: RuntimeService,
    private readonly smtp: SmtpClient,
  ) {
    this.credStore = new CredentialStore({ db, encKey: config.encKey });
  }

  /**
   * Self-heal: if the org connected Gmail (a "gmail" connector credential) but has no Gmail
   * sending mailbox yet — e.g. it was connected before the multi-inbox engine existed — register
   * it as one so outreach can send. Cheap no-op once a Gmail mailbox exists. Returns true if a
   * Gmail mailbox is available afterwards.
   */
  async ensureGmailFromConnector(orgId: string): Promise<boolean> {
    const existing = await this.db.select({ id: schema.sendingAccounts.id })
      .from(schema.sendingAccounts)
      .where(and(eq(schema.sendingAccounts.organizationId, orgId), eq(schema.sendingAccounts.type, "gmail")))
      .limit(1);
    if (existing.length > 0) return true;

    const cred = await this.credStore.load(orgId, "gmail");
    if (!cred?.secret) return false;
    try {
      const gmail = new GmailClient(orgId, { secret: cred.secret, meta: {} } as any, this.runtime.getRuntime());
      const email = await gmail.getEmailAddress();
      if (!email) return false;
      await this.upsertGmail(orgId, email, cred.secret);
      this.logger.log(`Backfilled Gmail sending mailbox for org ${orgId}: ${email}`);
      return true;
    } catch (err) {
      this.logger.warn(`Could not backfill Gmail mailbox for org ${orgId}: ${err instanceof Error ? err.message : err}`);
      return false;
    }
  }

  private today() { return new Date().toISOString().slice(0, 10); }
  private encStr(s: string) { return encrypt(s, this.config.encKey); }
  private decStr(blob: Buffer) { return decrypt(blob, this.config.encKey); }

  /** Public list (no secrets) with today's usage + remaining. */
  async list(orgId: string) {
    const rows = await this.db
      .select({
        id: schema.sendingAccounts.id, type: schema.sendingAccounts.type,
        fromEmail: schema.sendingAccounts.fromEmail, fromName: schema.sendingAccounts.fromName,
        dailyCap: schema.sendingAccounts.dailyCap, sentToday: schema.sendingAccounts.sentToday,
        sentDate: schema.sendingAccounts.sentDate, status: schema.sendingAccounts.status,
        lastSentAt: schema.sendingAccounts.lastSentAt, lastError: schema.sendingAccounts.lastError,
      })
      .from(schema.sendingAccounts)
      .where(eq(schema.sendingAccounts.organizationId, orgId))
      .orderBy(asc(schema.sendingAccounts.createdAt));
    const today = this.today();
    return rows.map((r) => {
      const used = r.sentDate === today ? r.sentToday : 0;
      return { ...r, sentToday: used, dailyRemaining: Math.max(0, r.dailyCap - used) };
    });
  }

  /** Total cold-send capacity left across all active mailboxes today. */
  async capacityToday(orgId: string) {
    const list = await this.list(orgId);
    const active = list.filter((a) => a.status === "active");
    return {
      mailboxes: list.length,
      active: active.length,
      remaining: active.reduce((n, a) => n + a.dailyRemaining, 0),
      dailyCapacity: active.reduce((n, a) => n + a.dailyCap, 0),
    };
  }

  async addSmtp(orgId: string, p: { fromEmail: string; fromName?: string; host: string; port: number; user: string; pass: string; secure?: boolean; dailyCap?: number; imapHost?: string; imapPort?: number; imapSecure?: boolean }) {
    if (!p.fromEmail || !p.host || !p.user || !p.pass) throw new BadRequestException("fromEmail, host, user and pass are required");
    const ok = await this.smtp.verify({ host: p.host, port: p.port, user: p.user, pass: p.pass, secure: p.secure });
    if (!ok) throw new BadRequestException("Could not connect with those SMTP details — check host/port/user/password.");
    const secret = this.encStr(JSON.stringify({
      host: p.host, port: p.port, user: p.user, pass: p.pass, secure: p.secure,
      imapHost: p.imapHost, imapPort: p.imapPort, imapSecure: p.imapSecure,
    } as SmtpConfig));
    await this.db.insert(schema.sendingAccounts).values({
      organizationId: orgId, type: "smtp", fromEmail: p.fromEmail.toLowerCase(), fromName: p.fromName ?? null,
      encryptedSecret: secret, dailyCap: p.dailyCap ?? 35, status: "active", // provider mailboxes are pre-warmed
    }).onConflictDoUpdate({
      target: [schema.sendingAccounts.organizationId, schema.sendingAccounts.fromEmail],
      set: { type: "smtp", fromName: p.fromName ?? null, encryptedSecret: secret, dailyCap: p.dailyCap ?? 35, status: "active", lastError: null, updatedAt: new Date() },
    });
    return { ok: true };
  }

  /** Create/update a Gmail mailbox from an OAuth token bundle (called by the OAuth callback). */
  async upsertGmail(orgId: string, fromEmail: string, tokenJson: string, fromName?: string) {
    const secret = this.encStr(tokenJson);
    await this.db.insert(schema.sendingAccounts).values({
      organizationId: orgId, type: "gmail", fromEmail: fromEmail.toLowerCase(), fromName: fromName ?? null,
      encryptedSecret: secret, dailyCap: 35, status: "active",
    }).onConflictDoUpdate({
      target: [schema.sendingAccounts.organizationId, schema.sendingAccounts.fromEmail],
      set: { type: "gmail", encryptedSecret: secret, status: "active", lastError: null, updatedAt: new Date() },
    });
  }

  async setStatus(orgId: string, id: string, status: string) {
    await this.db.update(schema.sendingAccounts).set({ status, updatedAt: new Date() })
      .where(and(eq(schema.sendingAccounts.organizationId, orgId), eq(schema.sendingAccounts.id, id)));
    return { ok: true };
  }
  async setCap(orgId: string, id: string, dailyCap: number) {
    await this.db.update(schema.sendingAccounts).set({ dailyCap, updatedAt: new Date() })
      .where(and(eq(schema.sendingAccounts.organizationId, orgId), eq(schema.sendingAccounts.id, id)));
    return { ok: true };
  }
  async remove(orgId: string, id: string) {
    await this.db.delete(schema.sendingAccounts)
      .where(and(eq(schema.sendingAccounts.organizationId, orgId), eq(schema.sendingAccounts.id, id)));
    return { ok: true };
  }

  /** Pick the least-used active mailbox still under its daily cap (rotation). */
  async pickNext(orgId: string) {
    const today = this.today();
    const rows = await this.db.select().from(schema.sendingAccounts)
      .where(and(eq(schema.sendingAccounts.organizationId, orgId), eq(schema.sendingAccounts.status, "active")));
    const eligible = rows
      .map((r) => ({ row: r, used: r.sentDate === today ? r.sentToday : 0 }))
      .filter((e) => e.used < e.row.dailyCap)
      .sort((a, b) => a.used - b.used || (a.row.lastSentAt?.getTime() ?? 0) - (b.row.lastSentAt?.getTime() ?? 0));
    return eligible[0]?.row ?? null;
  }

  async getById(orgId: string, id: string) {
    const [r] = await this.db.select().from(schema.sendingAccounts)
      .where(and(eq(schema.sendingAccounts.organizationId, orgId), eq(schema.sendingAccounts.id, id))).limit(1);
    return r ?? null;
  }

  /** All Gmail-type accounts (for reply polling). Includes decryptable secret. */
  async gmailAccounts(orgId: string) {
    return this.db.select().from(schema.sendingAccounts)
      .where(and(eq(schema.sendingAccounts.organizationId, orgId), eq(schema.sendingAccounts.type, "gmail")));
  }

  /** All SMTP-type accounts (for IMAP reply polling). */
  async smtpAccounts(orgId: string) {
    return this.db.select().from(schema.sendingAccounts)
      .where(and(eq(schema.sendingAccounts.organizationId, orgId), eq(schema.sendingAccounts.type, "smtp")));
  }

  /** Decrypt an SMTP account's config (host/port/user/pass + imap). */
  smtpConfig(account: any): SmtpConfig {
    return JSON.parse(this.decStr(account.encryptedSecret)) as SmtpConfig;
  }

  /** Send via a specific account row, increment its daily counter. */
  async sendVia(orgId: string, account: any, opts: { to: string; subject: string; body: string; threadId?: string; inReplyTo?: string }): Promise<SendResult> {
    let result: { messageId: string; threadId: string };
    try {
      if (account.type === "gmail") {
        const gmail = new GmailClient(orgId, { secret: this.decStr(account.encryptedSecret), meta: {} } as any, this.runtime.getRuntime());
        result = await gmail.send({ to: opts.to, subject: opts.subject, body: opts.body, threadId: opts.threadId, inReplyTo: opts.inReplyTo });
      } else {
        const cfg = JSON.parse(this.decStr(account.encryptedSecret)) as SmtpConfig;
        result = await this.smtp.send(cfg, account.fromName, account.fromEmail, { to: opts.to, subject: opts.subject, body: opts.body, inReplyTo: opts.inReplyTo });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      await this.db.update(schema.sendingAccounts).set({ lastError: msg.slice(0, 300) }).where(eq(schema.sendingAccounts.id, account.id));
      throw err;
    }
    await this.recordSend(account.id);
    return { ...result, accountId: account.id };
  }

  private async recordSend(id: string) {
    const today = this.today();
    const [r] = await this.db.select({ sentToday: schema.sendingAccounts.sentToday, sentDate: schema.sendingAccounts.sentDate })
      .from(schema.sendingAccounts).where(eq(schema.sendingAccounts.id, id)).limit(1);
    const sent = r?.sentDate === today ? (r.sentToday ?? 0) + 1 : 1;
    await this.db.update(schema.sendingAccounts)
      .set({ sentToday: sent, sentDate: today, lastSentAt: new Date(), lastError: null })
      .where(eq(schema.sendingAccounts.id, id));
  }

  /** Decrypt the Gmail token JSON for an account (used by the reply poller). */
  gmailCreds(account: any) {
    return { secret: this.decStr(account.encryptedSecret), meta: {} };
  }
}
