/**
 * Gmail Connector â€” OAuth2-based email send + reply tracking.
 *
 * Uses the Gmail REST API directly (no googleapis SDK â€” lighter, fewer deps).
 * OAuth refresh tokens are stored encrypted in connector_credentials.
 * Access tokens are auto-refreshed before expiry.
 */
import { BaseConnector } from "../base/connector";
import { AuthError, RateLimitedError } from "../base/errors";
import type { ConnectorCreds, ConnectorRuntime } from "../base/types";
import type { GmailSendOptions, GmailMessage, GmailTokens } from "./types";

const API = "https://gmail.googleapis.com/gmail/v1/users/me";

export class GmailClient extends BaseConnector {
  protected readonly name = "gmail";
  private tokens: GmailTokens;

  constructor(orgId: string, creds: ConnectorCreds, runtime: ConnectorRuntime) {
    super(orgId, creds, runtime);
    this.tokens = JSON.parse(creds.secret) as GmailTokens;
  }

  async healthcheck(): Promise<boolean> {
    try {
      await this.authedFetch(`${API}/profile`);
      return true;
    } catch {
      return false;
    }
  }

  /** The connected mailbox's email address (from the Gmail profile). */
  async getEmailAddress(): Promise<string | null> {
    try {
      const res = await this.authedFetch(`${API}/profile`);
      const data: any = await res.json();
      return data?.emailAddress ?? null;
    } catch {
      return null;
    }
  }

  /** Send an email via Gmail API. Returns the message ID + thread ID. */
  async send(opts: GmailSendOptions): Promise<{ messageId: string; threadId: string }> {
    return this.call("send", async () => {
      const raw = this.buildRawMessage(opts);
      const res = await this.authedFetch(`${API}/messages/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          raw,
          ...(opts.threadId ? { threadId: opts.threadId } : {}),
        }),
      });
      const data = await res.json();
      return { messageId: data.id, threadId: data.threadId };
    }, { retries: 2, estimateCostCents: 0 });
  }

  /** Get a specific message by ID. */
  async getMessage(messageId: string): Promise<GmailMessage> {
    return this.call("getMessage", async () => {
      const res = await this.authedFetch(
        `${API}/messages/${messageId}?format=full`,
      );
      const data = await res.json();
      return this.parseMessage(data);
    }, { retries: 2 });
  }

  /** List messages in a thread (for reply tracking). */
  async getThread(threadId: string): Promise<GmailMessage[]> {
    return this.call("getThread", async () => {
      const res = await this.authedFetch(
        `${API}/threads/${threadId}?format=full`,
      );
      const data = await res.json();
      return (data.messages ?? []).map((m: any) => this.parseMessage(m));
    }, { retries: 2 });
  }

  /** List recent messages matching a query (e.g. 'is:unread'). */
  async listMessages(query: string, maxResults = 20): Promise<GmailMessage[]> {
    return this.call("listMessages", async () => {
      const q = encodeURIComponent(query);
      const res = await this.authedFetch(
        `${API}/messages?q=${q}&maxResults=${maxResults}`,
      );
      const data = await res.json();
      const ids = (data.messages ?? []).map((m: any) => m.id);

      const messages: GmailMessage[] = [];
      for (const id of ids.slice(0, maxResults)) {
        const msgRes = await this.authedFetch(
          `${API}/messages/${id}?format=full`,
        );
        messages.push(this.parseMessage(await msgRes.json()));
      }
      return messages;
    }, { retries: 1 });
  }

  // --- Internal helpers ---

  private async authedFetch(url: string, init?: RequestInit): Promise<Response> {
    await this.ensureAccessToken();
    const res = await fetch(url, {
      ...init,
      headers: {
        Authorization: `Bearer ${this.tokens.accessToken}`,
        ...init?.headers,
      },
    });
    if (res.status === 401) {
      // Token expired mid-call â€” refresh once and retry.
      await this.refreshAccessToken();
      const retry = await fetch(url, {
        ...init,
        headers: {
          Authorization: `Bearer ${this.tokens.accessToken}`,
          ...init?.headers,
        },
      });
      if (!retry.ok) {
        throw new AuthError("gmail", "authedFetch", "token refresh failed");
      }
      return retry;
    }
    if (res.status === 429) {
      throw new RateLimitedError("gmail", "authedFetch", 10_000);
    }
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`Gmail API ${res.status}: ${text.slice(0, 300)}`);
    }
    return res;
  }

  private async ensureAccessToken(): Promise<void> {
    if (Date.now() < this.tokens.expiresAt - 60_000) return;
    await this.refreshAccessToken();
  }

  private async refreshAccessToken(): Promise<void> {
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: this.tokens.refreshToken,
        client_id: this.tokens.clientId,
        client_secret: this.tokens.clientSecret,
      }),
    });
    if (!res.ok) {
      throw new AuthError("gmail", "refreshAccessToken", "OAuth refresh failed");
    }
    const data = await res.json();
    this.tokens.accessToken = data.access_token;
    this.tokens.expiresAt = Date.now() + (data.expires_in ?? 3600) * 1000;
  }

  private buildRawMessage(opts: GmailSendOptions): string {
    const boundary = "atlas_boundary_" + Date.now();
    const headers = [
      `To: ${opts.to}`,
      `Subject: ${opts.subject}`,
      `MIME-Version: 1.0`,
    ];
    if (opts.inReplyTo) {
      headers.push(`In-Reply-To: ${opts.inReplyTo}`);
      headers.push(`References: ${opts.inReplyTo}`);
    }

    let mimeBody: string;
    if (opts.htmlBody) {
      headers.push(`Content-Type: multipart/alternative; boundary="${boundary}"`);
      mimeBody = [
        `--${boundary}`,
        "Content-Type: text/plain; charset=UTF-8",
        "",
        opts.body,
        `--${boundary}`,
        "Content-Type: text/html; charset=UTF-8",
        "",
        opts.htmlBody,
        `--${boundary}--`,
      ].join("\r\n");
    } else {
      headers.push("Content-Type: text/plain; charset=UTF-8");
      mimeBody = opts.body;
    }

    const raw = headers.join("\r\n") + "\r\n\r\n" + mimeBody;
    return btoa(unescape(encodeURIComponent(raw)))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
  }

  private parseMessage(data: any): GmailMessage {
    const headers = data.payload?.headers ?? [];
    const getHeader = (name: string) =>
      headers.find((h: any) => h.name.toLowerCase() === name.toLowerCase())?.value ?? "";

    let body = "";
    const parts = data.payload?.parts ?? [];
    const textPart = parts.find((p: any) => p.mimeType === "text/plain");
    if (textPart?.body?.data) {
      body = decodeURIComponent(escape(atob(textPart.body.data.replace(/-/g, "+").replace(/_/g, "/"))));
    } else if (data.payload?.body?.data) {
      body = decodeURIComponent(escape(atob(data.payload.body.data.replace(/-/g, "+").replace(/_/g, "/"))));
    }

    return {
      id: data.id,
      threadId: data.threadId,
      from: getHeader("From"),
      to: getHeader("To"),
      subject: getHeader("Subject"),
      snippet: data.snippet ?? "",
      body,
      date: getHeader("Date"),
      labelIds: data.labelIds ?? [],
    };
  }
}
