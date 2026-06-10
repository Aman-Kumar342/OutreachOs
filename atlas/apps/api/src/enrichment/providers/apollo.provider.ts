import { Injectable, Logger } from "@nestjs/common";
import { AtlasConfigService } from "../../config/config.service";
import type { ContactInput, ContactProvider, ContactSignals } from "../contact-provider";

/**
 * C5 — PAID adapter slot: Apollo.io people-search (270M+ contacts). Disabled unless
 * APOLLO_API_KEY is set. Wired but inert until you add a key — no other code changes needed.
 */
@Injectable()
export class ApolloProvider implements ContactProvider {
  readonly name = "apollo";
  readonly cost = 6;
  private readonly logger = new Logger(ApolloProvider.name);

  constructor(private readonly config: AtlasConfigService) {}

  enabled(_orgId: string): boolean {
    return Boolean(this.config.apolloApiKey);
  }

  async find(input: ContactInput): Promise<Partial<ContactSignals> | null> {
    if (!this.config.apolloApiKey || !input.domain) return null;
    try {
      const res = await fetch("https://api.apollo.io/v1/mixed_people/search", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Api-Key": this.config.apolloApiKey! },
        signal: AbortSignal.timeout(15_000),
        body: JSON.stringify({
          q_organization_domains: input.domain,
          page: 1,
          per_page: 10,
          person_seniorities: ["owner", "founder", "c_suite", "vp", "head", "director"],
        }),
      });
      if (!res.ok) return null;
      const body = await res.json();
      const out: Partial<ContactSignals> = { emails: [], phones: [], people: [], source: this.name };
      for (const p of body?.people ?? []) {
        const email = p.email && !/email_not_unlocked/i.test(p.email) ? String(p.email).toLowerCase() : null;
        if (email) out.emails!.push({ value: email, status: "valid", source: this.name });
        if (p.phone_numbers?.[0]?.sanitized_number) out.phones!.push(p.phone_numbers[0].sanitized_number);
        out.people!.push({
          name: p.name ?? [p.first_name, p.last_name].filter(Boolean).join(" "),
          title: p.title ?? null,
          linkedin: p.linkedin_url ?? null,
          twitter: p.twitter_url ?? null,
          email,
          source: this.name,
        });
      }
      return out;
    } catch (err) {
      this.logger.warn(`Apollo lookup failed: ${err instanceof Error ? err.message : err}`);
      return null;
    }
  }
}
