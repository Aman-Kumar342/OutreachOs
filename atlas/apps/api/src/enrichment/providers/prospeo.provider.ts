import { Inject, Injectable, Logger } from "@nestjs/common";
import { DRIZZLE } from "../../drizzle/drizzle.constants";
import type { Db } from "@atlas/db";
import { CredentialStore } from "@atlas/connectors";
import { AtlasConfigService } from "../../config/config.service";
import type { ContactInput, ContactProvider, ContactSignals, EmailStatus } from "../contact-provider";

/**
 * C5 — Prospeo: finds AND verifies decision-maker emails (B2B email DB).
 * Mirrors HunterProvider. Key stored as an encrypted PER-ORG connector
 * ("prospeo"), with a `.env` PROSPEO_API_KEY fallback. Inert (no-ops) until a
 * key is present, so it's safe to ship before the key arrives.
 *
 * API: POST https://api.prospeo.io/domain-search  (header X-KEY)
 *      POST https://api.prospeo.io/email-verifier
 */
@Injectable()
export class ProspeoProvider implements ContactProvider {
  readonly name = "prospeo";
  readonly cost = 5;
  private readonly logger = new Logger(ProspeoProvider.name);
  private readonly credStore: CredentialStore;
  private keyCache = new Map<string, { key: string | null; at: number }>();

  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    private readonly config: AtlasConfigService,
  ) {
    this.credStore = new CredentialStore({ db, encKey: config.encKey });
  }

  private async key(orgId: string): Promise<string | null> {
    const cached = this.keyCache.get(orgId);
    if (cached && Date.now() - cached.at < 60_000) return cached.key;
    let key: string | null = this.config.prospeoApiKey ?? null;
    try {
      const row = await this.credStore.load(orgId, "prospeo");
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
      const res = await fetch("https://api.prospeo.io/domain-search", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-KEY": apiKey },
        body: JSON.stringify({ company: input.domain, limit: 10 }),
        signal: AbortSignal.timeout(12_000),
      });
      if (!res.ok) return null;
      const body: any = await res.json();
      if (body?.error) return null;
      const r = body?.response ?? {};
      // Prospeo returns the email list under one of these keys depending on plan/version.
      const list: any[] = r.email_list ?? r.emails ?? r.results ?? [];
      const out: Partial<ContactSignals> = { emails: [], people: [], source: this.name };
      for (const e of list) {
        const value = e.email ?? e.value;
        if (!value) continue;
        out.emails!.push({
          value: String(value).toLowerCase(),
          // Prospeo nests deliverability under `verification.status` on some plans,
          // flat `email_status`/`status` on others — read all.
          status: this.mapStatus(e.verification?.status ?? e.email_status ?? e.status ?? null),
          source: this.name,
        });
        const first = e.first_name ?? e.firstName;
        const last = e.last_name ?? e.lastName;
        if (first || last || e.full_name) {
          out.people!.push({
            name: e.full_name ?? [first, last].filter(Boolean).join(" "),
            title: e.job_title ?? e.position ?? e.title ?? null,
            linkedin: e.linkedin_url ?? e.linkedin ?? null,
            twitter: null,
            email: String(value).toLowerCase(),
            source: this.name,
          });
        }
      }
      return out;
    } catch (err) {
      this.logger.warn(`Prospeo lookup failed: ${err instanceof Error ? err.message : err}`);
      return null;
    }
  }

  /** Verify a single email's deliverability via Prospeo's email-verifier. */
  async verifyEmail(orgId: string, email: string): Promise<EmailStatus | null> {
    const apiKey = await this.key(orgId);
    if (!apiKey) return null;
    try {
      const res = await fetch("https://api.prospeo.io/email-verifier", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-KEY": apiKey },
        body: JSON.stringify({ email }),
        signal: AbortSignal.timeout(12_000),
      });
      if (!res.ok) return null;
      const body: any = await res.json();
      if (body?.error) return null;
      const r = body?.response ?? {};
      return this.mapStatus(r.verification?.status ?? r.email_status ?? r.status ?? null);
    } catch (err) {
      this.logger.warn(`Prospeo verify failed for ${email}: ${err instanceof Error ? err.message : err}`);
      return null;
    }
  }

  /** Map Prospeo's status to our EmailStatus. Tolerates hyphen/underscore variants. */
  private mapStatus(status: string | null): EmailStatus {
    switch ((status ?? "").toUpperCase().replace(/-/g, "_")) {
      case "VERIFIED":
      case "VALID":
      case "DELIVERABLE":
        return "valid";
      case "INVALID":
      case "DISABLED":
      case "DISPOSABLE":
      case "UNDELIVERABLE":
        return "invalid";
      case "ACCEPT_ALL":
      case "CATCH_ALL":
      case "UNKNOWN":
      case "RISKY":
      case "ACCEPTED_EMAIL":
        return "risky";
      default:
        return "unknown";
    }
  }
}
