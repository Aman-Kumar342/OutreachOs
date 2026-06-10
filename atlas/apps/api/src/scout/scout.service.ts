import { Inject, Injectable, Logger } from "@nestjs/common";
import { DRIZZLE } from "../drizzle/drizzle.constants";
import type { Db } from "@atlas/db";
import type { ScoutCandidate, ScoutResult } from "./scout.types";
import { upsertCandidatePool } from "./candidate-store";
import {
  nicheTerms,
  scoutHackerNews,
  scoutYC,
  scoutGitHub,
  scoutProductHunt,
  scoutFundingRss,
} from "./scout-sources";

const MAX_CANDIDATES = 5_000; // matches the qualifier's intake cap
const SCOUT_SOURCES = ["hackernews", "yc", "github", "product_hunt", "funding"]; // sources the free scouts own

/**
 * Free lead-gen scouts. Runs each source over plain fetch (NO ActorRegistry / NO
 * Apify), dedups cross-source, and writes RAW unjudged candidates to the
 * OutreachOS-owned app_state['lead-candidates'] doc. ALL fit/intent judgment is
 * done later by the Claude Code multi-agent qualifier — nothing here scores.
 */
@Injectable()
export class ScoutService {
  private readonly logger = new Logger(ScoutService.name);

  constructor(@Inject(DRIZZLE) private readonly db: Db) {}

  async runScouts(niche: string): Promise<ScoutResult> {
    const terms = nicheTerms(niche);
    const ghToken = process.env.GITHUB_TOKEN;
    const phToken = process.env.PRODUCTHUNT_TOKEN;

    const tasks: Array<{ src: string; run: Promise<ScoutCandidate[]> }> = [
      { src: "hackernews", run: scoutHackerNews(niche, terms) },
      { src: "yc", run: scoutYC(niche, terms) },
      { src: "github", run: scoutGitHub(niche, terms, ghToken) },
      { src: "product_hunt", run: scoutProductHunt(niche, terms, phToken) },
      { src: "funding", run: scoutFundingRss(niche, terms) },
    ];

    const ranSources: string[] = [];
    const skippedSources: string[] = [];
    const perSource: Record<string, number> = {};
    const all: ScoutCandidate[] = [];

    const settled = await Promise.allSettled(tasks.map((t) => t.run));
    settled.forEach((s, i) => {
      const src = tasks[i]!.src;
      if (s.status === "fulfilled") {
        ranSources.push(src);
        perSource[src] = s.value.length;
        all.push(...s.value);
      } else {
        skippedSources.push(src);
        perSource[src] = 0;
        const msg = s.reason instanceof Error ? s.reason.message : String(s.reason);
        this.logger.warn(`scout ${src} skipped: ${msg}`);
      }
    });

    const candidates = this.dedup(all).slice(0, MAX_CANDIDATES);
    await this.persist(niche, candidates);
    this.logger.log(
      `Scout "${niche}": ${candidates.length} candidates from [${ranSources.join(", ")}]` +
      (skippedSources.length ? ` (skipped: ${skippedSources.join(", ")})` : ""),
    );
    return { niche, candidates, perSource, ranSources, skippedSources };
  }

  /** Merge candidates sharing a dedupKey, unioning their signals (cross-source corroboration). */
  private dedup(cands: ScoutCandidate[]): ScoutCandidate[] {
    const byKey = new Map<string, ScoutCandidate>();
    for (const c of cands) {
      const ex = byKey.get(c.dedupKey);
      if (!ex) {
        byKey.set(c.dedupKey, { ...c, rawSignals: [...c.rawSignals] });
        continue;
      }
      ex.rawSignals.push(...c.rawSignals);
      if (c.newestSignalAt > ex.newestSignalAt) ex.newestSignalAt = c.newestSignalAt;
      if (!ex.domain && c.domain) ex.domain = c.domain;
    }
    return Array.from(byKey.values());
  }

  /** Upsert the single OutreachOS-owned candidate doc via the shared transactional store
   * (same-niche UNION under SELECT ... FOR UPDATE — a re-run can't clobber paid Apollo results). */
  private async persist(niche: string, candidates: ScoutCandidate[]): Promise<void> {
    await upsertCandidatePool(this.db, niche, candidates, SCOUT_SOURCES);
  }
}
