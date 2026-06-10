import { sql } from "drizzle-orm";
import type { Db } from "@atlas/db";
import type { ScoutCandidate } from "./scout.types";

const POOL_CAP = 5000;

/**
 * Atomically upsert the OutreachOS-owned app_state['lead-candidates'] pool.
 *
 * Both the free scouts (scout.service) and the paid Apollo source (leadgen.service)
 * write here. A naive SELECT→merge→write races (concurrent runs silently lose
 * candidates), so this wraps the whole thing in a transaction with SELECT ... FOR
 * UPDATE. The writer passes `ownedSources` — the sourceTypes IT produces. Same-niche:
 * the writer REPLACES its own stale candidates with `fresh` (a re-run refreshes its
 * contribution) but PRESERVES candidates from other writers (so a free-scout re-run
 * can't wipe paid Apollo results, and vice-versa). Cross-source matches merge signals
 * (corroboration). Different niche → `fresh` defines the pool. `fresh` is seeded FIRST
 * so the POOL_CAP slice keeps the newest candidates.
 */
export async function upsertCandidatePool(db: Db, niche: string, fresh: ScoutCandidate[], ownedSources: string[]): Promise<number> {
  const owned = new Set(ownedSources);
  return await db.transaction(async (tx) => {
    // Ensure a row exists so FOR UPDATE has something to lock.
    await (tx as any).execute(sql`INSERT INTO app_state (key, data) VALUES ('lead-candidates', '{}'::jsonb) ON CONFLICT (key) DO NOTHING`);
    const [row] = await (tx as any).execute(sql`SELECT data FROM app_state WHERE key = 'lead-candidates' FOR UPDATE`);
    const existing = (row?.data ?? {}) as { niche?: string; candidates?: ScoutCandidate[] };
    const sameNiche = existing.niche === niche;

    const byKey = new Map<string, ScoutCandidate>();
    for (const c of fresh) byKey.set(c.dedupKey, { ...c, rawSignals: [...(c.rawSignals ?? [])] });
    if (sameNiche) {
      for (const c of existing.candidates ?? []) {
        const ex = byKey.get(c.dedupKey);
        if (ex) {
          // Cross-source match → merge signals (corroboration) + back-fill identity/meta so a
          // handle-less source can't clobber the LinkedIn person handle (and vice-versa).
          ex.rawSignals.push(...(c.rawSignals ?? []));
          if (c.newestSignalAt > ex.newestSignalAt) ex.newestSignalAt = c.newestSignalAt;
          if (!ex.domain && c.domain) ex.domain = c.domain;
          if (c.meta || ex.meta) ex.meta = { ...(c.meta ?? {}), ...(ex.meta ?? {}) };
        } else if (!owned.has(c.sourceType)) {
          // Not in this run AND owned by a DIFFERENT writer → preserve it.
          byKey.set(c.dedupKey, c);
        }
        // else: this writer owns it but didn't re-find it → drop (stale).
      }
    }
    const candidates = Array.from(byKey.values()).slice(0, POOL_CAP);
    const doc = { generatedAt: new Date().toISOString(), niche, candidates };
    await (tx as any).execute(sql`UPDATE app_state SET data = ${JSON.stringify(doc)}::jsonb WHERE key = 'lead-candidates'`);
    return candidates.length;
  });
}

/** Cheap count of the current pool. */
export async function candidatePoolSize(db: Db): Promise<number> {
  try {
    const [row] = await (db as any).execute(sql`SELECT data FROM app_state WHERE key = 'lead-candidates' LIMIT 1`);
    return ((row?.data?.candidates ?? []) as unknown[]).length;
  } catch {
    return 0;
  }
}
