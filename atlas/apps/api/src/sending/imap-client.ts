import { Injectable, Logger } from "@nestjs/common";
import { ImapFlow } from "imapflow";
import { simpleParser } from "mailparser";
import type { SmtpConfig } from "./smtp-client";

export interface ImapMessage {
  /** Message-ID header (normalized, no angle brackets). */
  messageId: string;
  /** In-Reply-To header (normalized). */
  inReplyTo: string | null;
  /** All References (normalized). */
  references: string[];
  from: string | null;
  subject: string | null;
  text: string;
  date: Date | null;
}

const strip = (s: string | null | undefined): string | null =>
  s ? s.replace(/[<>]/g, "").trim() : null;

/**
 * Minimal IMAP reader for reply polling on SMTP (Smartlead) mailboxes.
 * Reads recent INBOX messages and parses headers + text so the poller can match
 * replies to our sent threads by In-Reply-To / References.
 */
@Injectable()
export class ImapClient {
  private readonly logger = new Logger(ImapClient.name);

  /** Derive IMAP connection params from an SMTP config (Smartlead-style defaults). */
  private params(cfg: SmtpConfig) {
    const host = cfg.imapHost || cfg.host.replace(/^smtp\./i, "imap.");
    const port = cfg.imapPort || 993;
    const secure = cfg.imapSecure ?? port === 993;
    return { host, port, secure, auth: { user: cfg.user, pass: cfg.pass } };
  }

  /** Fetch INBOX messages newer than `sinceDays`. Returns parsed messages, newest first. */
  async recentInbox(cfg: SmtpConfig, sinceDays = 14, max = 100): Promise<ImapMessage[]> {
    const client = new ImapFlow({ ...this.params(cfg), logger: false });
    const out: ImapMessage[] = [];
    try {
      await client.connect();
      const lock = await client.getMailboxLock("INBOX");
      try {
        const since = new Date(Date.now() - sinceDays * 86400_000);
        // Search by date, then fetch sources (newest uids last → take the tail).
        const uids = await client.search({ since }, { uid: true });
        if (!uids || uids.length === 0) return [];
        const take = uids.slice(-max);
        for await (const msg of client.fetch(take, { uid: true, source: true }, { uid: true })) {
          if (!msg.source) continue;
          try {
            const parsed = await simpleParser(msg.source);
            out.push({
              messageId: strip(parsed.messageId) ?? `imap-${msg.uid}`,
              inReplyTo: strip(Array.isArray(parsed.inReplyTo) ? parsed.inReplyTo[0] : parsed.inReplyTo),
              references: (Array.isArray(parsed.references) ? parsed.references : parsed.references ? [parsed.references] : [])
                .map((r) => strip(r))
                .filter((r): r is string => !!r),
              from: parsed.from?.text ?? null,
              subject: parsed.subject ?? null,
              text: parsed.text ?? parsed.html?.toString() ?? "",
              date: parsed.date ?? null,
            });
          } catch (e) {
            this.logger.warn(`IMAP parse failed (uid ${msg.uid}): ${e instanceof Error ? e.message : e}`);
          }
        }
      } finally {
        lock.release();
      }
    } finally {
      try { await client.logout(); } catch { /* ignore */ }
    }
    return out.reverse(); // newest first
  }

  /** Verify IMAP credentials by opening a connection. */
  async verify(cfg: SmtpConfig): Promise<boolean> {
    const client = new ImapFlow({ ...this.params(cfg), logger: false });
    try {
      await client.connect();
      await client.logout();
      return true;
    } catch {
      return false;
    }
  }
}
