import { Injectable } from "@nestjs/common";
import { promises as dns } from "dns";
import type { ContactInput, ContactProvider, ContactSignals } from "../contact-provider";

/**
 * C4 — FREE: when a person's name is known, generate the common B2B email patterns and
 * MX-verify the domain. Returns each plausible address as "risky" (deliverable domain,
 * unverified address). True per-address SMTP verification is left to a paid verifier to
 * protect sender reputation.
 */
@Injectable()
export class PatternVerifyProvider implements ContactProvider {
  readonly name = "pattern_verify";
  readonly cost = 1;

  enabled(_orgId: string): boolean {
    return true;
  }

  async find(input: ContactInput): Promise<Partial<ContactSignals> | null> {
    if (!input.domain) return null;
    const domain = input.domain.toLowerCase().replace(/^www\./, "");
    if (!(await this.hasMx(domain))) return null;

    const candidates: string[] = [];
    const parts = (input.personName ?? "").trim().toLowerCase().replace(/[^a-z\s]/g, "").split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      const first = parts[0];
      const last = parts[parts.length - 1];
      const fi = first[0];
      candidates.push(
        `${first}.${last}@${domain}`,
        `${first}${last}@${domain}`,
        `${fi}${last}@${domain}`,
        `${first}@${domain}`,
        `${fi}.${last}@${domain}`,
        `${last}${fi}@${domain}`,
      );
    }
    // Generic role inboxes that are commonly monitored.
    candidates.push(`hello@${domain}`, `info@${domain}`, `contact@${domain}`, `sales@${domain}`);

    const emails = [...new Set(candidates)].slice(0, 8).map((value) => ({
      value,
      status: "risky" as const,
      source: this.name,
    }));
    return { emails, source: this.name };
  }

  private async hasMx(domain: string): Promise<boolean> {
    try {
      const mx = await dns.resolveMx(domain);
      return Array.isArray(mx) && mx.length > 0;
    } catch {
      return false;
    }
  }
}
