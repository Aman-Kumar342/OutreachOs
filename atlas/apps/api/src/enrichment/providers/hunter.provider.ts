import { Inject, Injectable, Logger } from "@nestjs/common";
import { DRIZZLE } from "../../drizzle/drizzle.constants";
import type { Db } from "@atlas/db";
import { CredentialStore } from "@atlas/connectors";
import { AtlasConfigService } from "../../config/config.service";
import type { ContactInput, ContactProvider, ContactSignals, EmailStatus } from "../contact-provider";

/**
 * C5 — Hunter.io: finds AND verifies decision-maker emails. The single biggest
 * accuracy win for contact enrichment.
 *
 * Key is stored as an encrypted PER-ORG connector ("hunter") — consistent with
 * Apify/NVIDIA — with the legacy `.env` HUNTER_API_KEY as a fallback. Disabled
 * (every call no-ops) until a key is present, so it's safe to ship inert.
 */
@Injectable()
export class HunterProvider implements ContactProvider {
  readonly name = "hunter";
  readonly cost = 5;
  private readonly logger = new Logger(HunterProvider.name);
  private readonly credStore: CredentialStore;
  /** Tiny per-org key cache so we don't decrypt on every email we verify. */
  private keyCache = new Map<string, { key: string | null; at: number }>();

  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    private readonly config: AtlasConfigService,
  ) {
    this.credStore = new CredentialStore({ db, encKey: config.encKey });
  }

  /** Resolve the org's Hunter API key (per-org connector first, then env fallback). */
  private async key(orgId: string): Promise<string | null> {
    const cached = this.keyCache.get(orgId);
    if (cached && Date.now() - cached.at < 60_000) return cached.key;
    let key: string | null = this.config.hunterApiKey ?? null;
    try {
      const row = await this.credStore.load(orgId, "hunter");
      if (row?.secret) key = row.secret.trim();
    } catch {
      /* fall back to env */
    }
    this.keyCache.set(orgId, { key, at: Date.now() });
    return key;
  }

  async enabled(orgId: string): Promise<boolean> {
    return Boolean(await this.key(orgId));
  }

  async find(input: ContactInput): Promise<Partial<ContactSignals> | null> {
    const apiKey = await this.key(input.orgId);
    if (!apiKey || !input.domain) return null;
    try {
      const url = `https://api.hunter.io/v2/domain-search?domain=${encodeURIComponent(input.domain)}&limit=10&api_key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url, { signal: AbortSignal.timeout(12_000) });
      if (!res.ok) return null;
      const body: any = await res.json();
      const out: Partial<ContactSignals> = { emails: [], people: [], source: this.name };
      for (const e of body?.data?.emails ?? []) {
        if (!e.value) continue;
        out.emails!.push({
          value: String(e.value).toLowerCase(),
          // Hunter's per-email verification status is the most reliable signal we get.
          status: this.mapStatus(e.verification?.status ?? null, e.confidence),
          source: this.name,
        });
        if (e.first_name || e.last_name) {
          out.people!.push({
            name: [e.first_name, e.last_name].filter(Boolean).join(" "),
            title: e.position ?? null,
            linkedin: e.linkedin ?? null,
            twitter: e.twitter ? `https://twitter.com/${e.twitter}` : null,
            email: String(e.value).toLowerCase(),
            source: this.name,
          });
        }
      }
      return out;
    } catch (err) {
      this.logger.warn(`Hunter lookup failed: ${err instanceof Error ? err.message : err}`);
      return null;
    }
  }

  /**
   * Verify a single email's deliverability via Hunter's email-verifier.
   * Returns the resolved status, or null if Hunter is unavailable / errored.
   */
  async verifyEmail(orgId: string, email: string): Promise<EmailStatus | null> {
    const apiKey = await this.key(orgId);
    if (!apiKey) return null;
    try {
      const url = `https://api.hunter.io/v2/email-verifier?email=${encodeURIComponent(email)}&api_key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url, { signal: AbortSignal.timeout(12_000) });
      if (!res.ok) return null;
      const body: any = await res.json();
      return this.mapStatus(body?.data?.status ?? null, body?.data?.score);
    } catch (err) {
      this.logger.warn(`Hunter verify failed for ${email}: ${err instanceof Error ? err.message : err}`);
      return null;
    }
  }

  /** Map Hunter's status/score to our EmailStatus. */
  private mapStatus(status: string | null, score?: number): EmailStatus {
    switch ((status ?? "").toLowerCase()) {
      case "valid":
        return "valid";
      case "invalid":
        return "invalid";
      case "accept_all":
      case "webmail":
      case "unknown":
        return score != null && score >= 80 ? "valid" : "risky";
      case "disposable":
        return "invalid";
      default:
        return score != null && score >= 80 ? "valid" : "risky";
    }
  }
}
