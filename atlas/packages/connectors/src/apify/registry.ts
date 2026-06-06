/**
 * Sub-layer 2 — Actor Management Layer.
 * Resolves (tier, source, country) → Apify actor + default input from the
 * apify_actors table. Per-org rows override global defaults.
 */
import { and, eq, sql } from "drizzle-orm";

export interface ActorMatch {
  id: string;
  actorId: string;
  label: string;
  defaultInput: Record<string, unknown>;
  costPer1kCents: number | null;
}

export class ActorRegistry {
  private db: any;

  constructor(db: any) {
    this.db = db;
  }

  /**
   * Find the best matching actor for a discovery request.
   * Preference: per-org override → global default. Filters by tier, source,
   * and country overlap.
   */
  async resolve(opts: {
    orgId: string;
    tier: string;
    source: string;
    country?: string;
  }): Promise<ActorMatch | null> {
    const { schema } = await import("@atlas/db");
    const rows = await this.db
      .select({
        id: schema.apifyActors.id,
        actorId: schema.apifyActors.actorId,
        label: schema.apifyActors.label,
        defaultInput: schema.apifyActors.defaultInput,
        costPer1kCents: schema.apifyActors.costPer1kCents,
        orgId: schema.apifyActors.organizationId,
      })
      .from(schema.apifyActors)
      .where(
        and(
          eq(schema.apifyActors.isEnabled, true),
          eq(schema.apifyActors.source, opts.source as any),
          sql`${opts.tier} = ANY(${schema.apifyActors.supportedTiers})`,
        ),
      )
      .orderBy(schema.apifyActors.organizationId) // nulls (global) last in PG
      .limit(10);

    // Per-org match takes precedence over global.
    const orgMatch = rows.find((r: any) => r.orgId === opts.orgId);
    const globalMatch = rows.find((r: any) => r.orgId === null);
    const match = orgMatch ?? globalMatch;
    if (!match) return null;

    // If a country filter is set, check the actor supports it.
    if (opts.country) {
      const countries = (match as any).supportedCountries as string[] | undefined;
      if (countries && countries.length > 0 && !countries.includes(opts.country)) {
        return null;
      }
    }

    return {
      id: match.id,
      actorId: match.actorId,
      label: match.label,
      defaultInput: (match.defaultInput ?? {}) as Record<string, unknown>,
      costPer1kCents: match.costPer1kCents,
    };
  }

  /** List all enabled actors, for the Settings → Actors UI. */
  async listAll(orgId: string): Promise<ActorMatch[]> {
    const { schema } = await import("@atlas/db");
    const rows = await this.db
      .select({
        id: schema.apifyActors.id,
        actorId: schema.apifyActors.actorId,
        label: schema.apifyActors.label,
        defaultInput: schema.apifyActors.defaultInput,
        costPer1kCents: schema.apifyActors.costPer1kCents,
      })
      .from(schema.apifyActors)
      .where(eq(schema.apifyActors.isEnabled, true));
    return rows.map((r: any) => ({
      id: r.id,
      actorId: r.actorId,
      label: r.label,
      defaultInput: (r.defaultInput ?? {}) as Record<string, unknown>,
      costPer1kCents: r.costPer1kCents,
    }));
  }
}
