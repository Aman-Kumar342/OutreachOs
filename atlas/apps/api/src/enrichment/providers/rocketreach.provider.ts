import { Injectable, Logger } from "@nestjs/common";
import { AtlasConfigService } from "../../config/config.service";
import type { ContactInput, ContactProvider, ContactSignals } from "../contact-provider";

/**
 * C5 — PAID adapter slot: RocketReach (LinkedIn-profile → email + direct phone). Best for
 * personal/direct contact info. Disabled unless ROCKETREACH_API_KEY is set.
 */
@Injectable()
export class RocketReachProvider implements ContactProvider {
  readonly name = "rocketreach";
  readonly cost = 7;
  private readonly logger = new Logger(RocketReachProvider.name);

  constructor(private readonly config: AtlasConfigService) {}

  enabled(_orgId: string): boolean {
    return Boolean(this.config.rocketreachApiKey);
  }

  async find(input: ContactInput): Promise<Partial<ContactSignals> | null> {
    if (!this.config.rocketreachApiKey || (!input.personName && !input.domain)) return null;
    try {
      const params = new URLSearchParams();
      if (input.personName) params.set("name", input.personName);
      if (input.companyName) params.set("current_employer", input.companyName);
      const res = await fetch(`https://api.rocketreach.co/v2/api/lookupProfile?${params.toString()}`, {
        headers: { "Api-Key": this.config.rocketreachApiKey! },
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) return null;
      const p = await res.json();
      const out: Partial<ContactSignals> = { emails: [], phones: [], people: [], source: this.name };
      for (const e of p?.emails ?? []) {
        if (e.email) out.emails!.push({ value: String(e.email).toLowerCase(), status: e.smtp_valid === "valid" ? "valid" : "risky", source: this.name });
      }
      for (const ph of p?.phones ?? []) if (ph.number) out.phones!.push(ph.number);
      if (p?.name) out.people!.push({ name: p.name, title: p.current_title ?? null, linkedin: p.linkedin_url ?? null, email: p?.emails?.[0]?.email?.toLowerCase() ?? null, source: this.name });
      return out;
    } catch (err) {
      this.logger.warn(`RocketReach lookup failed: ${err instanceof Error ? err.message : err}`);
      return null;
    }
  }
}
