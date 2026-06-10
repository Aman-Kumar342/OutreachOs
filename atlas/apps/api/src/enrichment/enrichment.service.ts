import { Inject, Injectable, Logger } from "@nestjs/common";
import { and, eq } from "drizzle-orm";
import { DRIZZLE } from "../drizzle/drizzle.constants";
import type { Db } from "@atlas/db";
import { schema } from "@atlas/db";
import { aggregateSignals, bestContact, type ContactInput, type ContactProvider } from "./contact-provider";
import { SiteExtractProvider } from "./providers/site-extract.provider";
import { PatternVerifyProvider } from "./providers/pattern-verify.provider";
import { OsintProvider } from "./providers/osint.provider";
import { HunterProvider } from "./providers/hunter.provider";
import { ProspeoProvider } from "./providers/prospeo.provider";
import { ApolloProvider } from "./providers/apollo.provider";
import { RocketReachProvider } from "./providers/rocketreach.provider";

export interface EnrichOutcome {
  found: boolean;
  email: string | null;
  emailStatus: string | null;
  phone: string | null;
  socials: Record<string, string>;
  contactId: string | null;
}

@Injectable()
export class EnrichmentService {
  private readonly logger = new Logger(EnrichmentService.name);
  private readonly providers: ContactProvider[];

  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    site: SiteExtractProvider,
    pattern: PatternVerifyProvider,
    osint: OsintProvider,
    private readonly hunter: HunterProvider,
    private readonly prospeo: ProspeoProvider,
    apollo: ApolloProvider,
    rocket: RocketReachProvider,
  ) {
    // Cost-ordered: free site/pattern/osint first, paid providers last (keyed-only).
    this.providers = [site, pattern, osint, hunter, prospeo, apollo, rocket];
  }

  /**
   * Aggregate contact intelligence for a lead from every available source, persist the best
   * contact, and set it primary. Idempotent: re-running refreshes with any newly-found data.
   */
  async enrichLead(orgId: string, leadId: string): Promise<EnrichOutcome> {
    const [lead] = await this.db
      .select({ id: schema.leads.id, companyId: schema.leads.companyId, primaryContactId: schema.leads.primaryContactId })
      .from(schema.leads)
      .where(and(eq(schema.leads.id, leadId), eq(schema.leads.organizationId, orgId)))
      .limit(1);
    if (!lead) return this.empty();

    const [company] = await this.db
      .select({
        name: schema.companies.name, domain: schema.companies.domain, websiteUrl: schema.companies.websiteUrl,
        industry: schema.companies.industry, city: schema.companies.city, phone: schema.companies.phone, socials: schema.companies.socials,
      })
      .from(schema.companies)
      .where(eq(schema.companies.id, lead.companyId))
      .limit(1);
    if (!company) return this.empty();

    const [existing] = await this.db
      .select({ id: schema.contacts.id, email: schema.contacts.email, fullName: schema.contacts.fullName })
      .from(schema.contacts)
      .where(eq(schema.contacts.companyId, lead.companyId))
      .limit(1);

    const input: ContactInput = {
      orgId,
      companyName: company.name,
      domain: company.domain ?? null,
      websiteUrl: company.websiteUrl ?? null,
      industry: company.industry ?? null,
      city: company.city ?? null,
      personName: existing?.fullName ?? null,
    };

    // Waterfall: run every enabled provider cheapest-first; skip PAID ones (cost >= 5) once we
    // already have a confident contact (a valid email + a named decision-maker).
    const enabledFlags = await Promise.all(this.providers.map((p) => p.enabled(orgId)));
    const active = this.providers.filter((_, i) => enabledFlags[i]).sort((a, b) => a.cost - b.cost);
    const parts: any[] = [];
    for (const p of active) {
      if (p.cost >= 5 && this.confident(aggregateSignals(parts, input.domain))) continue;
      try {
        const r = await p.find(input);
        if (r) parts.push(r);
        // Feed a discovered name back so later providers can pattern/verify it.
        if (!input.personName) {
          const nm = aggregateSignals(parts, input.domain).people.find((x) => x.name)?.name;
          if (nm) input.personName = nm;
        }
      } catch (err) {
        this.logger.warn(`Provider ${p.name} failed (lead ${leadId}): ${err instanceof Error ? err.message : err}`);
      }
    }

    let sig = aggregateSignals(parts, input.domain);
    // Verify deliverability (Hunter) so we don't send to pattern guesses that bounce.
    sig = await this.verifyEmails(orgId, sig, input.domain);
    const best = bestContact(sig);
    const socials = { ...(company.socials as Record<string, string>), ...best.socials };

    if (!best.email && !best.phone && !best.fullName && Object.keys(socials).length === 0) {
      return this.empty();
    }

    const raw = { allEmails: best.allEmails, people: best.allPeople, sources: parts.map((p) => p?.source).filter(Boolean) };
    let contactId = existing?.id ?? null;
    if (contactId) {
      await this.db.update(schema.contacts).set({
        fullName: best.fullName ?? existing?.fullName ?? undefined,
        title: best.title ?? undefined,
        email: best.email ?? undefined,
        emailStatus: best.emailStatus ?? undefined,
        phone: best.phone ?? company.phone ?? undefined,
        socials, raw,
      }).where(eq(schema.contacts.id, contactId));
    } else {
      const [created] = await this.db.insert(schema.contacts).values({
        organizationId: orgId, companyId: lead.companyId,
        fullName: best.fullName, title: best.title,
        email: best.email, emailStatus: best.emailStatus,
        phone: best.phone ?? company.phone ?? null,
        socials, source: "web_search" as any, raw,
      }).onConflictDoNothing().returning({ id: schema.contacts.id });
      contactId = created?.id ?? null;
    }

    if (contactId && !lead.primaryContactId) {
      await this.db.update(schema.leads).set({ primaryContactId: contactId }).where(eq(schema.leads.id, leadId));
    }
    if (Object.keys(best.socials).length) {
      await this.db.update(schema.companies).set({ socials }).where(eq(schema.companies.id, lead.companyId));
    }

    this.logger.log(`Enriched lead ${leadId}: ${best.fullName ?? "(no name)"} | ${best.email ?? "(no email)"} | ${best.allEmails.length} emails, ${Object.keys(socials).length} socials from [${raw.sources.join(",")}]`);
    return {
      found: Boolean(best.email),
      email: best.email,
      emailStatus: best.emailStatus,
      phone: best.phone ?? company.phone ?? null,
      socials,
      contactId,
    };
  }

  /**
   * Run the top candidate emails through Hunter's verifier and rewrite their status.
   * Undeliverable addresses are dropped entirely (so we never send a guessed email that
   * bounces); the surviving list is re-ranked so a verified-valid address floats to the top.
   * No-ops when Hunter isn't configured for the org.
   */
  private async verifyEmails(orgId: string, sig: ReturnType<typeof aggregateSignals>, domain: string | null) {
    if (sig.emails.length === 0) return sig;
    // Use the first enabled verifier (Hunter, then Prospeo). No-op if neither is keyed.
    const verifier = (await this.hunter.enabled(orgId))
      ? this.hunter
      : (await this.prospeo.enabled(orgId)) ? this.prospeo : null;
    if (!verifier) return sig;
    // Cap API usage: verify the top few candidates (already rank-sorted).
    const toCheck = sig.emails.slice(0, 5);
    for (const e of toCheck) {
      const status = await verifier.verifyEmail(orgId, e.value);
      if (status) e.status = status;
    }
    const invalid = new Set(sig.emails.filter((e) => e.status === "invalid").map((e) => e.value));
    if (invalid.size) {
      sig.emails = sig.emails.filter((e) => !invalid.has(e.value));
      // Don't let a person's now-invalid email resurrect via bestContact's fallback.
      for (const p of sig.people) {
        if (p.email && invalid.has(p.email.toLowerCase())) p.email = null;
      }
    }
    // Re-rank (verified-valid first) by feeding the mutated signals back through the merger.
    return aggregateSignals([sig], domain);
  }

  /** Confident = at least one valid email AND a named decision-maker. */
  private confident(sig: ReturnType<typeof aggregateSignals>): boolean {
    return sig.emails.some((e) => e.status === "valid") && sig.people.some((p) => p.name);
  }

  private empty(): EnrichOutcome {
    return { found: false, email: null, emailStatus: null, phone: null, socials: {}, contactId: null };
  }
}
