export interface GmailSendOptions {
  to: string;
  subject: string;
  body: string;
  /** HTML body. If provided, body is the plaintext fallback. */
  htmlBody?: string;
  /** Reply to a specific thread. */
  threadId?: string;
  /** In-Reply-To message ID for threading. */
  inReplyTo?: string;
}

export interface GmailMessage {
  id: string;
  threadId: string;
  from: string;
  to: string;
  subject: string;
  snippet: string;
  body: string;
  date: string;
  labelIds: string[];
}

export interface GmailTokens {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  clientId: string;
  clientSecret: string;
}
