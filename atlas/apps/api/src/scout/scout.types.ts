/** One raw, UNJUDGED candidate surfaced by a free scout. No fit/intent decision here. */
export interface ScoutSignal {
  /** signal class: funding | hiring | build_pain | technographic | stage_timing */
  class: string;
  signalText: string;
  source: string; // scout source type
  matchedAt: string; // ISO
}

export interface ScoutCandidate {
  candidateId: string; // stable: `${sourceType}:${dedupKey}`
  name: string;
  domain: string | null;
  sourceType: string; // github | hackernews | yc | product_hunt | funding | apollo | linkedin
  rawSignals: ScoutSignal[];
  newestSignalAt: string; // ISO — drives the qualifier's staleness gate
  dedupKey: string; // normalized domain (eTLD+1) or normalized name
  /** Source-specific extras the qualifier/outreach can use — e.g. the LinkedIn person handle. */
  meta?: Record<string, unknown>;
}

export interface ScoutResult {
  niche: string;
  candidates: ScoutCandidate[];
  perSource: Record<string, number>; // source -> count (0 if it ran but found nothing / was unconfigured)
  ranSources: string[];
  skippedSources: string[]; // unconfigured (missing token) or failed
}
