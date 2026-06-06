/**
 * Sub-layer 4 — Dataset Processing Layer.
 * Normalizes raw Apify dataset items from various actors into a uniform
 * RawEntity shape that downstream validation, dedup, and classification
 * layers consume.
 */

export interface RawEntity {
  /** Source-specific unique id (e.g. Google place_id, Apollo company id). */
  sourceId?: string;
  name: string;
  domain?: string | null;
  websiteUrl?: string | null;
  hasWebsite: boolean;
  industry?: string | null;
  employeeCount?: number | null;
  employeeRange?: string | null;
  country?: string | null;
  region?: string | null;
  city?: string | null;
  address?: string | null;
  phone?: string | null;
  geo?: { lat: number; lng: number; placeId?: string } | null;
  socials?: {
    linkedin?: string;
    twitter?: string;
    instagram?: string;
    facebook?: string;
    youtube?: string;
  } | null;
  /** Contact extracted from the same source. */
  contact?: {
    fullName?: string;
    firstName?: string;
    lastName?: string;
    title?: string;
    email?: string;
    phone?: string;
    isDecisionMaker?: boolean;
  } | null;
  /** Full original payload for provenance. */
  raw: Record<string, unknown>;
  /** Which Apify source produced this. */
  sourceType: string;
}

type ApifyItem = Record<string, unknown>;

/**
 * Normalizes heterogeneous Apify dataset items into RawEntity[].
 * One normalizer per known source type; unknown shapes are passed through
 * with best-effort field mapping.
 */
export class DatasetProcessor {
  normalize(items: ApifyItem[], sourceType: string): RawEntity[] {
    // Web search items are SERP pages that expand into many organic results.
    if (sourceType === "web_search") {
      return items.flatMap((item) => this.fromWebSearch(item));
    }
    return items.map((item) => {
      switch (sourceType) {
        case "google_maps":
          return this.fromGoogleMaps(item);
        case "apollo":
          return this.fromApollo(item);
        default:
          return this.fromGeneric(item, sourceType);
      }
    });
  }

  /**
   * Google SERP scraper returns one item per results page, each with an
   * organicResults[] array. We flatten those into one entity per result and
   * skip obvious non-company domains (aggregators, social, wikipedia).
   */
  private fromWebSearch(item: ApifyItem): RawEntity[] {
    const organic = (item.organicResults ?? item.results ?? []) as Array<Record<string, unknown>>;
    if (!Array.isArray(organic) || organic.length === 0) return [];

    const SKIP = ["wikipedia.org", "linkedin.com", "facebook.com", "twitter.com", "x.com",
      "youtube.com", "instagram.com", "reddit.com", "medium.com", "crunchbase.com",
      "glassdoor.com", "indeed.com", "yelp.com", "amazon.com", "google.com"];

    const out: RawEntity[] = [];
    for (const r of organic) {
      const url = str(r.url) ?? str(r.link);
      const domain = extractDomain(url);
      if (!domain) continue;
      if (SKIP.some((s) => domain.endsWith(s))) continue;

      out.push({
        sourceId: domain,
        name: companyNameFromResult(str(r.title), domain),
        domain,
        websiteUrl: url,
        hasWebsite: true,
        industry: null,
        employeeCount: null,
        employeeRange: null,
        country: null,
        region: null,
        city: null,
        address: null,
        phone: null,
        geo: null,
        socials: null,
        contact: null,
        raw: r,
        sourceType: "web_search",
      });
    }
    return out;
  }

  private fromGoogleMaps(item: ApifyItem): RawEntity {
    const url = str(item.website) || str(item.url);
    const hasWebsite = Boolean(url && !url.includes("google.com/maps"));
    return {
      sourceId: str(item.placeId) ?? str(item.cid),
      name: str(item.title) ?? str(item.name) ?? "Unknown",
      domain: extractDomain(url),
      websiteUrl: hasWebsite ? url : null,
      hasWebsite,
      industry: str(item.categoryName) ?? str(item.category),
      employeeCount: null,
      employeeRange: null,
      country: str(item.countryCode) ?? str(item.country),
      region: str(item.state),
      city: str(item.city),
      address: str(item.address) ?? str(item.street),
      phone: str(item.phone) ?? str(item.phoneUnformatted),
      geo: item.location
        ? { lat: Number((item.location as any).lat), lng: Number((item.location as any).lng), placeId: str(item.placeId) ?? undefined }
        : null,
      socials: null,
      contact: null,
      raw: item,
      sourceType: "google_maps",
    };
  }

  private fromApollo(item: ApifyItem): RawEntity {
    const org = (item.organization ?? item) as Record<string, unknown>;
    const domain = str(org.primary_domain) ?? str(org.website_url);
    return {
      sourceId: str(org.id),
      name: str(org.name) ?? "Unknown",
      domain: extractDomain(domain),
      websiteUrl: str(org.website_url),
      hasWebsite: Boolean(domain),
      industry: str(org.industry),
      employeeCount: num(org.estimated_num_employees),
      employeeRange: str(org.employee_range),
      country: str(org.country),
      region: str(org.state),
      city: str(org.city),
      address: str(org.raw_address),
      phone: str(org.phone),
      geo: null,
      socials: {
        linkedin: str(org.linkedin_url),
        twitter: str(org.twitter_url),
        facebook: str(org.facebook_url),
      },
      contact: item.person
        ? {
            fullName: str((item.person as any).name),
            firstName: str((item.person as any).first_name),
            lastName: str((item.person as any).last_name),
            title: str((item.person as any).title),
            email: str((item.person as any).email),
            isDecisionMaker: Boolean((item.person as any).is_likely_to_engage),
          }
        : null,
      raw: item,
      sourceType: "apollo",
    };
  }

  private fromGeneric(item: ApifyItem, sourceType: string): RawEntity {
    const name = str(item.name) ?? str(item.title) ?? str(item.companyName) ?? "Unknown";
    const url = str(item.website) ?? str(item.url) ?? str(item.websiteUrl);
    return {
      sourceId: str(item.id) ?? str(item.placeId),
      name,
      domain: extractDomain(url),
      websiteUrl: url,
      hasWebsite: Boolean(url),
      industry: str(item.industry) ?? str(item.category),
      employeeCount: num(item.employeeCount) ?? num(item.employees),
      employeeRange: str(item.employeeRange),
      country: str(item.country) ?? str(item.countryCode),
      region: str(item.region) ?? str(item.state),
      city: str(item.city),
      address: str(item.address),
      phone: str(item.phone),
      geo: null,
      socials: null,
      contact: null,
      raw: item,
      sourceType,
    };
  }
}

function str(v: unknown): string | null {
  if (typeof v === "string" && v.trim()) return v.trim();
  return null;
}

/**
 * Derive a company name from a SERP result title + domain.
 * Titles look like "Acme Corp - AI infrastructure for enterprises | Home".
 * We take the part before the first separator, else fall back to the domain.
 */
function companyNameFromResult(title: string | null, domain: string): string {
  if (title) {
    const head = title.split(/[|\-–—:]/)[0]?.trim();
    if (head && head.length >= 2 && head.length <= 60) return head;
  }
  const base = domain.split(".")[0];
  return base ? base.charAt(0).toUpperCase() + base.slice(1) : domain;
}

function num(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string") {
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function extractDomain(url: string | null): string | null {
  if (!url) return null;
  try {
    const u = new URL(url.startsWith("http") ? url : `https://${url}`);
    return u.hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return null;
  }
}
