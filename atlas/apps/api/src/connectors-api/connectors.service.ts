import { Inject, Injectable, Logger } from "@nestjs/common";
import { createHmac } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { DRIZZLE } from "../drizzle/drizzle.constants";
import type { Db } from "@atlas/db";
import { schema } from "@atlas/db";
import { CredentialStore, ApifyClient, GmailClient } from "@atlas/connectors";
import { AtlasConfigService } from "../config/config.service";
import { RuntimeService } from "../runtime/runtime.service";
import { SendingAccountService } from "../sending/sending-account.service";

const SUPPORTED_CONNECTORS = [
  { id: "apify", label: "Apify", description: "Data discovery (Google Maps, web search, social)" },
  { id: "nvidia", label: "NVIDIA NIM (AI)", description: "Powers every AI agent — analysis, enrichment, drafting, replies" },
  { id: "deepseek", label: "DeepSeek", description: "Alternate AI provider (optional; NVIDIA is the default)" },
  { id: "gmail", label: "Gmail", description: "Send outreach, track replies" },
  { id: "hunter", label: "Hunter.io", description: "Find + verify decision-maker emails (accurate contact details)" },
  { id: "google_sheets", label: "Google Sheets", description: "Export leads and reports" },
  { id: "google_drive", label: "Google Drive", description: "Store audit reports and assets" },
  // AWS Bedrock (Claude) temporarily disabled — re-add { id: "bedrock", ... } to restore.
];

@Injectable()
export class ConnectorsApiService {
  private readonly credStore: CredentialStore;
  private readonly logger = new Logger(ConnectorsApiService.name);

  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    private readonly config: AtlasConfigService,
    private readonly runtime: RuntimeService,
    private readonly sendingAccounts: SendingAccountService,
  ) {
    this.credStore = new CredentialStore({ db, encKey: config.encKey });
  }

  async list(orgId: string) {
    const creds = await this.db
      .select({
        connector: schema.connectorCredentials.connector,
        label: schema.connectorCredentials.label,
        isActive: schema.connectorCredentials.isActive,
        createdAt: schema.connectorCredentials.createdAt,
      })
      .from(schema.connectorCredentials)
      .where(eq(schema.connectorCredentials.organizationId, orgId));

    const credMap = new Map(creds.map((c) => [c.connector, c]));
    return SUPPORTED_CONNECTORS.map((s) => {
      const isActive = credMap.get(s.id)?.isActive ?? false;
      return {
        ...s,
        // "Connected" means an ACTIVE credential — a deactivated (disconnected) row
        // must read as not-connected so the UI offers the Connect/enter-key flow again.
        connected: isActive,
        isActive,
        connectedAt: credMap.get(s.id)?.createdAt ?? null,
      };
    });
  }

  async save(orgId: string, connector: string, secret: string, meta?: Record<string, unknown>) {
    await this.credStore.save(orgId, connector, secret, meta, connector);
  }

  async test(orgId: string, connector: string): Promise<{ ok: boolean; error?: string }> {
    try {
      if (connector === "apify") {
        const creds = await this.credStore.load(orgId, "apify");
        if (!creds) return { ok: false, error: "No credentials saved" };
        const client = new ApifyClient(orgId, creds, this.runtime.getRuntime());
        const healthy = await client.healthcheck();
        return { ok: healthy };
      }
      if (connector === "gmail") {
        const creds = await this.credStore.load(orgId, "gmail");
        if (!creds) return { ok: false, error: "Not connected — click Connect with Google" };
        const client = new GmailClient(orgId, creds, this.runtime.getRuntime());
        const healthy = await client.healthcheck();
        return { ok: healthy, error: healthy ? undefined : "Gmail token invalid — reconnect" };
      }
      if (connector === "nvidia") {
        const creds = await this.credStore.load(orgId, "nvidia");
        if (!creds) return { ok: false, error: "No credentials saved" };
        const res = await fetch("https://integrate.api.nvidia.com/v1/models", {
          headers: { Authorization: `Bearer ${creds.secret}` },
        });
        return { ok: res.ok, error: res.ok ? undefined : `HTTP ${res.status}` };
      }
      if (connector === "hunter") {
        const creds = await this.credStore.load(orgId, "hunter");
        if (!creds) return { ok: false, error: "No credentials saved" };
        const res = await fetch(`https://api.hunter.io/v2/account?api_key=${encodeURIComponent(creds.secret)}`);
        return { ok: res.ok, error: res.ok ? undefined : `HTTP ${res.status} — check the API key` };
      }
      if (connector === "deepseek") {
        const creds = await this.credStore.load(orgId, "deepseek");
        if (!creds) return { ok: false, error: "No credentials saved" };
        const res = await fetch("https://api.deepseek.com/models", {
          headers: { Authorization: `Bearer ${creds.secret}` },
        });
        return { ok: res.ok, error: res.ok ? undefined : `HTTP ${res.status}` };
      }
      if (connector === "bedrock") {
        const creds = await this.credStore.load(orgId, "bedrock");
        if (!creds) return { ok: false, error: "No credentials saved" };
        const region = (creds.meta?.region as string) ?? "us-east-1";
        const res = await fetch(`https://bedrock.${region}.amazonaws.com/foundation-models`, {
          headers: { Authorization: `Bearer ${creds.secret}` },
        });
        return { ok: res.ok, error: res.ok ? undefined : `HTTP ${res.status}` };
      }
      return { ok: false, error: "Test not implemented for this connector" };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }

  async disconnect(orgId: string, connector: string) {
    await this.credStore.deactivate(orgId, connector);
  }

  // --- Gmail OAuth connect flow ---

  /** Build the Google consent URL for connecting a Gmail account to this org. */
  gmailAuthUrl(orgId: string): string {
    if (!this.config.googleClientId) {
      throw new Error("Google OAuth is not configured (GOOGLE_CLIENT_ID missing).");
    }
    const params = new URLSearchParams({
      client_id: this.config.googleClientId,
      redirect_uri: this.config.googleOAuthRedirect,
      response_type: "code",
      access_type: "offline",
      prompt: "consent",
      include_granted_scopes: "true",
      scope: [
        "https://www.googleapis.com/auth/gmail.send",
        "https://www.googleapis.com/auth/gmail.readonly",
      ].join(" "),
      state: this.signState(orgId),
    });
    return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  }

  /** Handle Google's redirect: exchange the code for tokens and save the Gmail credential. */
  async gmailOAuthCallback(code: string, state: string): Promise<{ ok: boolean; error?: string }> {
    const orgId = this.verifyState(state);
    if (!orgId) return { ok: false, error: "Invalid OAuth state" };

    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: this.config.googleClientId ?? "",
        client_secret: this.config.googleClientSecret ?? "",
        redirect_uri: this.config.googleOAuthRedirect,
        grant_type: "authorization_code",
      }),
    });
    const t = await res.json();
    if (!res.ok || !t.access_token) {
      return { ok: false, error: t.error_description ?? t.error ?? `token exchange failed (${res.status})` };
    }
    if (!t.refresh_token) {
      return { ok: false, error: "No refresh token returned — revoke prior access at myaccount.google.com and reconnect." };
    }

    const tokens = {
      accessToken: t.access_token,
      refreshToken: t.refresh_token,
      clientId: this.config.googleClientId,
      clientSecret: this.config.googleClientSecret,
      expiresAt: Date.now() + (t.expires_in ?? 3600) * 1000,
    };
    await this.credStore.save(orgId, "gmail", JSON.stringify(tokens), {}, "gmail");

    // Also register this Google account as a sending mailbox (so it joins the rotation).
    try {
      const prof = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/profile", {
        headers: { Authorization: `Bearer ${t.access_token}` },
      });
      const email = prof.ok ? (await prof.json()).emailAddress : null;
      if (email) await this.sendingAccounts.upsertGmail(orgId, email, JSON.stringify(tokens));
    } catch (err) {
      this.logger.warn(`Could not register Gmail as a sending account: ${err instanceof Error ? err.message : err}`);
    }
    return { ok: true };
  }

  /** Sign orgId so the OAuth `state` round-trip can't be forged. */
  private signState(orgId: string): string {
    const sig = createHmac("sha256", this.config.encKey).update(orgId).digest("hex").slice(0, 24);
    return `${orgId}.${sig}`;
  }
  private verifyState(state: string): string | null {
    const [orgId, sig] = (state ?? "").split(".");
    if (!orgId || !sig) return null;
    const expected = createHmac("sha256", this.config.encKey).update(orgId).digest("hex").slice(0, 24);
    return sig === expected ? orgId : null;
  }
}
