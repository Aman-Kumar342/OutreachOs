import { Injectable } from "@nestjs/common";
import nodemailer from "nodemailer";

export interface SmtpConfig {
  host: string;
  port: number;
  user: string;
  pass: string;
  secure?: boolean; // true for 465, false for 587/STARTTLS
  // IMAP for reply polling (Smartlead provides both). Defaults: imap.<host base>, 993, TLS.
  imapHost?: string;
  imapPort?: number;
  imapSecure?: boolean;
}

@Injectable()
export class SmtpClient {
  /** Send an email over SMTP. Returns a message id (used as the "thread" key for SMTP). */
  async send(
    cfg: SmtpConfig,
    fromName: string | null,
    fromEmail: string,
    opts: { to: string; subject: string; body: string; inReplyTo?: string },
  ): Promise<{ messageId: string; threadId: string }> {
    const transport = nodemailer.createTransport({
      host: cfg.host,
      port: Number(cfg.port),
      secure: cfg.secure ?? Number(cfg.port) === 465,
      auth: { user: cfg.user, pass: cfg.pass },
    });
    const info = await transport.sendMail({
      from: fromName ? `${fromName} <${fromEmail}>` : fromEmail,
      to: opts.to,
      subject: opts.subject,
      text: opts.body,
      ...(opts.inReplyTo ? { inReplyTo: opts.inReplyTo, references: opts.inReplyTo } : {}),
    });
    const messageId = info.messageId || `${Date.now()}@${cfg.host}`;
    return { messageId, threadId: messageId };
  }

  /** Verify SMTP credentials by opening a connection. */
  async verify(cfg: SmtpConfig): Promise<boolean> {
    const transport = nodemailer.createTransport({
      host: cfg.host,
      port: Number(cfg.port),
      secure: cfg.secure ?? Number(cfg.port) === 465,
      auth: { user: cfg.user, pass: cfg.pass },
    });
    try {
      await transport.verify();
      return true;
    } catch {
      return false;
    }
  }
}
