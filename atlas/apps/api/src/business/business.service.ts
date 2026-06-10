import { Inject, Injectable } from "@nestjs/common";
import { eq } from "drizzle-orm";
import { DRIZZLE } from "../drizzle/drizzle.constants";
import type { Db } from "@atlas/db";
import { schema } from "@atlas/db";

/**
 * The agency's own business context. Drives ICP, discovery targeting,
 * scoring "fit", and outreach voice. Stored on organizations.settings.businessProfile.
 */
export interface BusinessProfile {
  senderName: string;          // who outreach is signed from (email/DM sign-off)
  agencyName: string;          // the agency name used in the sign-off
  services: string[];          // what the agency sells
  idealClient: string;         // who they want to land (free text)
  tierDefinitions: {           // org-specific meaning of each tier
    A?: string; B?: string; C?: string; D?: string;
  };
  industries: string[];        // target verticals
  geographies: string[];       // target markets (countries/regions)
  dealSize: string;            // typical monthly value
  positioning: string;         // what makes them different
  caseStudies: string;         // proof / past wins (for outreach)
  notes: string;
}

const DEFAULT_PROFILE: BusinessProfile = {
  senderName: "Adarsh Kumar",
  agencyName: "Epic Stone Media",
  services: [],
  idealClient: "",
  tierDefinitions: {},
  industries: [],
  geographies: [],
  dealSize: "",
  positioning: "",
  caseStudies: "",
  notes: "",
};

@Injectable()
export class BusinessService {
  constructor(@Inject(DRIZZLE) private readonly db: Db) {}

  async get(orgId: string): Promise<BusinessProfile> {
    const [org] = await this.db
      .select({ settings: schema.organizations.settings })
      .from(schema.organizations)
      .where(eq(schema.organizations.id, orgId))
      .limit(1);
    const settings = (org?.settings ?? {}) as Record<string, unknown>;
    return { ...DEFAULT_PROFILE, ...((settings.businessProfile as BusinessProfile) ?? {}) };
  }

  async save(orgId: string, profile: Partial<BusinessProfile>): Promise<BusinessProfile> {
    const current = await this.get(orgId);
    const merged = { ...current, ...profile };

    const [org] = await this.db
      .select({ settings: schema.organizations.settings })
      .from(schema.organizations)
      .where(eq(schema.organizations.id, orgId))
      .limit(1);
    const settings = (org?.settings ?? {}) as Record<string, unknown>;

    await this.db
      .update(schema.organizations)
      .set({ settings: { ...settings, businessProfile: merged } })
      .where(eq(schema.organizations.id, orgId));

    return merged;
  }

  /** Compact one-paragraph summary for injecting into agent/search prompts. */
  async contextString(orgId: string): Promise<string | null> {
    const p = await this.get(orgId);
    const parts: string[] = [];
    if (p.services.length) parts.push(`We sell: ${p.services.join(", ")}.`);
    if (p.idealClient) parts.push(`Our ideal client: ${p.idealClient}.`);
    if (p.industries.length) parts.push(`Target industries: ${p.industries.join(", ")}.`);
    if (p.geographies.length) parts.push(`Target markets: ${p.geographies.join(", ")}.`);
    if (p.dealSize) parts.push(`Typical deal size: ${p.dealSize}.`);
    if (p.positioning) parts.push(`Our positioning: ${p.positioning}.`);
    if (p.tierDefinitions && Object.keys(p.tierDefinitions).length) {
      const t = Object.entries(p.tierDefinitions).map(([k, v]) => `Tier ${k} = ${v}`).join("; ");
      parts.push(`Our tier definitions: ${t}.`);
    }
    return parts.length ? parts.join(" ") : null;
  }
}
