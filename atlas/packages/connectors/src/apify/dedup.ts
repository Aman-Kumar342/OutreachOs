/**
 * Sub-layer 6 â€” Deduplication Layer.
 * Entity resolution by domain, normalized name+geo, and email.
 * Produces a dedup_key for each entity; callers upsert companies by this key.
 */
import type { RawEntity } from "./dataset";

export interface DedupResult {
  /** Entities with a dedup_key set â€” ready for upsert. */
  entities: RawEntity[];
  /** Count of duplicates collapsed within this batch. */
  mergedCount: number;
}

export class ApifyDedup {
  /**
   * Within a batch: collapse entities sharing the same dedup key, keeping
   * the richest record (most non-null fields). The key itself is also set
   * on each entity for DB-level upsert.
   */
  dedupBatch(entities: RawEntity[]): DedupResult {
    const map = new Map<string, RawEntity>();
    let mergedCount = 0;

    for (const e of entities) {
      const key = this.computeKey(e);
      (e as any).dedupKey = key;
      const existing = map.get(key);
      if (existing) {
        map.set(key, this.merge(existing, e));
        mergedCount++;
      } else {
        map.set(key, e);
      }
    }

    return { entities: Array.from(map.values()), mergedCount };
  }

  /**
   * Dedup key strategy (priority order):
   *   1. domain (most reliable â€” one domain = one business)
   *   2. normalized name + city + country (for no-website / Tier D)
   *   3. phone (fallback)
   *   4. source-specific id prefixed by source
   */
  computeKey(e: RawEntity): string {
    if (e.domain) return `domain:${e.domain.toLowerCase()}`;
    const normName = normalizeName(e.name);
    if (normName && e.city && e.country) {
      return `name:${normName}:${e.city.toLowerCase().trim()}:${e.country.toLowerCase().trim()}`;
    }
    if (e.phone) return `phone:${normalizePhone(e.phone)}`;
    if (e.sourceId) return `${e.sourceType}:${e.sourceId}`;
    return `name:${normName ?? "unknown"}:${e.sourceType}`;
  }

  /** Merge two records with the same key, preferring non-null fields from the richer one. */
  private merge(a: RawEntity, b: RawEntity): RawEntity {
    const richness = (e: RawEntity) =>
      Object.values(e).filter((v) => v != null && v !== "").length;
    const [base, overlay] = richness(a) >= richness(b) ? [a, b] : [b, a];
    return {
      ...base,
      domain: base.domain ?? overlay.domain,
      websiteUrl: base.websiteUrl ?? overlay.websiteUrl,
      industry: base.industry ?? overlay.industry,
      employeeCount: base.employeeCount ?? overlay.employeeCount,
      employeeRange: base.employeeRange ?? overlay.employeeRange,
      phone: base.phone ?? overlay.phone,
      city: base.city ?? overlay.city,
      country: base.country ?? overlay.country,
      region: base.region ?? overlay.region,
      address: base.address ?? overlay.address,
      geo: base.geo ?? overlay.geo,
      socials: base.socials ?? overlay.socials,
      contact: base.contact ?? overlay.contact,
    };
  }
}

function normalizeName(name: string): string | null {
  const n = name
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return n || null;
}

function normalizePhone(p: string): string {
  return p.replace(/[^\d+]/g, "");
}
