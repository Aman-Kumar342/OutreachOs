"use client";
import * as React from "react";
import Link from "next/link";
import type { Tier } from "@atlas/core";
import { TierSelector, TierBadge } from "@atlas/ui";
import { apiFetch } from "@/lib/api";

const COUNTRIES = ["US", "CA", "AU", "UK"] as const;
const AI_GAPS = ["No chatbot", "No booking", "No CRM", "No lead capture"] as const;

interface RunStatus {
  id: string;
  tier: Tier;
  status: "queued" | "running" | "succeeded" | "failed" | "canceled" | "partial";
  itemCount: number;
  query: string | null;
  error: string | null;
  createdAt: string;
}

interface SearchIntel {
  intent: string;
  industry: string | null;
  enhancedQueries: string[];
  suggestedTiers: string[];
  suggestedCountry: string | null;
  targetingNotes: string;
  aiOpportunities: string[];
}

interface PlanTarget {
  label: string;
  entityType: "company" | "person";
  source: string;
  tier: Tier;
  searchQueries: string[];
  filters: {
    titles?: string[];
    minEmployees?: number;
    maxEmployees?: number;
    revenueBand?: string;
    industries?: string[];
    intentKeywords?: string[];
    buyingSignals?: string[];
  };
}

interface DiscoveryPlan {
  summary: string;
  targets: PlanTarget[];
  intentSignals: string[];
  reasoning: string;
  warnings: string[];
}

const STATUS_STYLE: Record<string, string> = {
  queued: "bg-muted text-muted-foreground",
  running: "bg-sky-500/15 text-sky-400",
  succeeded: "bg-emerald-500/15 text-emerald-400",
  failed: "bg-rose-500/15 text-rose-400",
  canceled: "bg-muted text-muted-foreground",
  partial: "bg-amber-500/15 text-amber-300",
};

const STATUS_LABEL: Record<string, string> = {
  queued: "Queued",
  running: "Scraping…",
  succeeded: "Done",
  failed: "Failed",
  canceled: "Canceled",
  partial: "Partial",
};

export function DiscoverPanel() {
  const [tiers, setTiers] = React.useState<Tier[]>(["A", "B"]);
  const [countries, setCountries] = React.useState<Set<string>>(new Set(["US"]));
  const [gaps, setGaps] = React.useState<Set<string>>(new Set());
  const [minScore, setMinScore] = React.useState(65);
  const [query, setQuery] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [resultMsg, setResultMsg] = React.useState<string | null>(null);
  const [runs, setRuns] = React.useState<RunStatus[]>([]);
  const [polling, setPolling] = React.useState(false);
  const [analyzing, setAnalyzing] = React.useState(false);
  const [intel, setIntel] = React.useState<SearchIntel | null>(null);
  const [planning, setPlanning] = React.useState(false);
  const [plan, setPlan] = React.useState<DiscoveryPlan | null>(null);
  const [ranTargets, setRanTargets] = React.useState<Set<number>>(new Set());
  const [retrying, setRetrying] = React.useState<Set<string>>(new Set());

  function toggle(set: Set<string>, v: string, update: (s: Set<string>) => void) {
    const next = new Set(set);
    if (next.has(v)) next.delete(v);
    else next.add(v);
    update(next);
  }

  async function handleAnalyze() {
    if (!query.trim()) return;
    setAnalyzing(true);
    setIntel(null);
    try {
      const res = await apiFetch("/api/v1/discover/analyze", {
        method: "POST",
        body: JSON.stringify({ query: query.trim(), tiers, countries: Array.from(countries) }),
      });
      const body = await res.json();
      if (res.ok && body.data) setIntel(body.data);
    } finally {
      setAnalyzing(false);
    }
  }

  function applyTier(t: string) {
    if (["A", "B", "C", "D"].includes(t)) setTiers([t as Tier]);
  }

  async function handlePlan() {
    if (!query.trim()) return;
    setPlanning(true);
    setPlan(null);
    setIntel(null);
    setRanTargets(new Set());
    try {
      const res = await apiFetch("/api/v1/discover/plan", {
        method: "POST",
        body: JSON.stringify({ query: query.trim() }),
      });
      const body = await res.json();
      if (res.ok && body.data) setPlan(body.data);
    } finally {
      setPlanning(false);
    }
  }

  async function handleResearch() {
    if (!query.trim()) return;
    setSubmitting(true);
    setResultMsg(null);
    try {
      const res = await apiFetch("/api/v1/discover/research", {
        method: "POST",
        body: JSON.stringify({ niche: query.trim() }),
      });
      const body = await res.json();
      if (res.ok) {
        setResultMsg("Prospect research started — running pain-based searches and synthesizing named buyers. Results stream into Leads (1–3 min).");
        setPolling(true);
      } else {
        setResultMsg(`Error: ${body.error?.message ?? res.status}`);
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function runTarget(t: PlanTarget, idx: number) {
    const res = await apiFetch("/api/v1/discover", {
      method: "POST",
      body: JSON.stringify({
        tiers: [t.tier],
        countries: Array.from(countries),
        aiGaps: [],
        minScore: 0,
        query: t.searchQueries[0] ?? query,
        source: t.source,
        filters: t.filters,
      }),
    });
    if (res.ok) {
      setRanTargets((p) => new Set(p).add(idx));
      setPolling(true);
    }
  }

  async function retryRun(id: string) {
    setRetrying((p) => new Set(p).add(id));
    try {
      await apiFetch(`/api/v1/discover/runs/${id}/retry`, { method: "POST" });
      // Optimistically flip to queued; the poller will reflect real status shortly.
      setRuns((prev) => prev.map((r) => (r.id === id ? { ...r, status: "queued", error: null } : r)));
      setPolling(true);
    } finally {
      setRetrying((p) => { const n = new Set(p); n.delete(id); return n; });
    }
  }

  async function retryAllFailed() {
    const failed = runs.filter((r) => r.status === "failed" || r.status === "canceled");
    if (failed.length === 0) return;
    await Promise.all(
      failed.map((r) => apiFetch(`/api/v1/discover/runs/${r.id}/retry`, { method: "POST" })),
    );
    setRuns((prev) =>
      prev.map((r) =>
        r.status === "failed" || r.status === "canceled" ? { ...r, status: "queued", error: null } : r,
      ),
    );
    setPolling(true);
  }

  // Always show discovery status: fetch on mount, then poll continuously while the
  // Discover page is open. Polls faster (4s) when a run is active, slower (12s) when idle.
  React.useEffect(() => {
    let stop = false;
    let interval: ReturnType<typeof setInterval> | null = null;

    const tick = async () => {
      try {
        const res = await apiFetch("/api/v1/discover/runs");
        const body = await res.json();
        const list: RunStatus[] = body.data ?? [];
        if (stop) return;
        setRuns(list);
        const active = list.some((r) => r.status === "queued" || r.status === "running");
        setPolling(active);
        // Re-pace the interval to match activity.
        const desired = active ? 4000 : 12000;
        if (interval) clearInterval(interval);
        interval = setInterval(tick, desired);
      } catch {
        /* ignore transient errors */
      }
    };

    tick();
    interval = setInterval(tick, 12000);
    return () => { stop = true; if (interval) clearInterval(interval); };
  }, []);

  async function handleRun(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setResultMsg(null);
    try {
      const payload = {
        tiers,
        countries: Array.from(countries),
        aiGaps: Array.from(gaps),
        minScore,
        query: query.trim() || undefined,
      };
      const res = await apiFetch("/api/v1/discover", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      const body = await res.json();
      if (!res.ok) {
        setResultMsg(`Error: ${body.error?.message ?? body.error?.code ?? res.status}`);
        return;
      }
      const count = body.data?.runIds?.length ?? 0;
      setResultMsg(`${count} discovery run(s) started. Scraping live data — this takes 1–3 minutes.`);
      setPolling(true);
    } finally {
      setSubmitting(false);
    }
  }

  const activeCount = runs.filter((r) => r.status === "running" || r.status === "queued").length;
  const creditBlocked = runs.some(
    (r) => r.status === "failed" && /credit|usage|402|upgrade/i.test(r.error ?? ""),
  );
  const failedCount = runs.filter((r) => r.status === "failed" || r.status === "canceled").length;

  return (
    <div className="space-y-6">
      <form onSubmit={handleRun} className="space-y-6">
        <section>
          <h2 className="mb-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Tiers (min 1 required)
          </h2>
          <TierSelector value={tiers} onChange={setTiers} />
        </section>

        <section className="grid gap-6 rounded-xl border border-border bg-card p-5 md:grid-cols-3">
          <div>
            <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Country</div>
            <div className="mt-2 flex flex-wrap gap-2">
              {COUNTRIES.map((c) => (
                <button key={c} type="button" onClick={() => toggle(countries, c, setCountries)}
                  className={`rounded-md border px-2.5 py-1 text-xs transition-colors ${countries.has(c) ? "border-foreground/40 bg-foreground/10" : "border-border text-muted-foreground hover:border-foreground/30"}`}>
                  {c}
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">AI gaps</div>
            <div className="mt-2 flex flex-wrap gap-2">
              {AI_GAPS.map((g) => (
                <button key={g} type="button" onClick={() => toggle(gaps, g, setGaps)}
                  className={`rounded-md border px-2.5 py-1 text-xs transition-colors ${gaps.has(g) ? "border-foreground/40 bg-foreground/10" : "border-border text-muted-foreground hover:border-foreground/30"}`}>
                  {g}
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Min overall score: <span className="text-foreground tabular-nums">{minScore}</span>
            </div>
            <input type="range" min={0} max={100} step={1} value={minScore}
              onChange={(e) => setMinScore(Number(e.target.value))} className="mt-3 w-full" />
          </div>
        </section>

        <section>
          <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Search</div>
          <div className="mt-2 flex gap-2">
            <input type="text" value={query} onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. dental clinics in Miami — or describe who you want to find"
              className="flex-1 rounded-md border border-border bg-card px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring" />
            <button type="button" onClick={handleAnalyze} disabled={analyzing || !query.trim()}
              title="AI enhances a simple keyword search"
              className="rounded-md border border-violet-500/40 bg-violet-500/10 px-3 py-2 text-sm font-medium text-violet-300 hover:bg-violet-500/20 disabled:opacity-50">
              {analyzing ? "…" : "Enhance"}
            </button>
            <button type="button" onClick={handlePlan} disabled={planning || !query.trim()}
              title="Parse a complex request into a multi-target plan"
              className="rounded-md border border-sky-500/40 bg-sky-500/10 px-3 py-2 text-sm font-medium text-sky-300 hover:bg-sky-500/20 disabled:opacity-50">
              {planning ? "Planning…" : "Plan"}
            </button>
            <button type="button" onClick={handleResearch} disabled={submitting || !query.trim()}
              title="Pain-based research: finds named buyers by their hiring/funding/complaint signals"
              className="rounded-md border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-sm font-medium text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50">
              Research
            </button>
            <button type="submit" disabled={submitting || tiers.length === 0}
              className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50">
              {submitting ? "Starting…" : "Run discovery"}
            </button>
          </div>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            <span className="text-violet-300">Enhance</span> = optimize a keyword ·{" "}
            <span className="text-sky-300">Plan</span> = decompose a complex request ·{" "}
            <span className="text-emerald-300">Research</span> = find named buyers by their pain
            (hiring, funding, complaints) — like "big companies + founders needing AI infrastructure"
          </p>
          {resultMsg && <p className="mt-3 text-xs text-muted-foreground">{resultMsg}</p>}

          {/* AI intent analysis + keyword enhancement */}
          {intel && (
            <div className="mt-4 space-y-3 rounded-xl border border-violet-500/30 bg-violet-500/[0.04] p-4">
              <div className="flex items-start gap-2">
                <span className="text-violet-400"></span>
                <div>
                  <div className="text-sm font-medium">{intel.intent}</div>
                  {intel.industry && (
                    <div className="text-xs text-muted-foreground">Industry: {intel.industry}</div>
                  )}
                </div>
              </div>

              {intel.enhancedQueries.length > 0 && (
                <div>
                  <div className="text-xs font-medium text-muted-foreground">Optimized search queries (click to use):</div>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    {intel.enhancedQueries.map((q, i) => (
                      <button key={i} type="button" onClick={() => setQuery(q)}
                        className="rounded-md border border-border bg-card px-2.5 py-1 text-xs hover:border-violet-500/50 hover:bg-violet-500/10">
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-4 text-xs">
                {intel.suggestedTiers.length > 0 && (
                  <div>
                    <span className="text-muted-foreground">Best tier: </span>
                    {intel.suggestedTiers.map((t) => (
                      <button key={t} type="button" onClick={() => applyTier(t)}
                        className="ml-1 rounded border border-border px-1.5 py-0.5 hover:bg-foreground/10">
                        Tier {t}
                      </button>
                    ))}
                  </div>
                )}
                {intel.suggestedCountry && (
                  <div><span className="text-muted-foreground">Market:</span> {intel.suggestedCountry}</div>
                )}
              </div>

              {intel.targetingNotes && (
                <p className="text-xs text-muted-foreground">{intel.targetingNotes}</p>
              )}

              {intel.aiOpportunities.length > 0 && (
                <div>
                  <div className="text-xs font-medium text-muted-foreground">AI services to pitch this segment:</div>
                  <ul className="mt-1 flex flex-wrap gap-1.5">
                    {intel.aiOpportunities.map((o, i) => (
                      <li key={i} className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] text-emerald-400">{o}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </section>
      </form>

      {/* Discovery plan (decomposed multi-target) */}
      {plan && (
        <section className="space-y-3 rounded-xl border border-sky-500/30 bg-sky-500/[0.04] p-5">
          <div className="flex items-start gap-2">
            <span className="text-sky-400"></span>
            <div>
              <div className="text-sm font-medium">Discovery plan</div>
              <div className="text-xs text-muted-foreground">{plan.summary}</div>
            </div>
          </div>

          {plan.warnings.length > 0 && (
            <div className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
              {plan.warnings.map((w, i) => <div key={i}>{w}</div>)}
            </div>
          )}

          <div className="space-y-3">
            {plan.targets.map((t, i) => (
              <div key={i} className="rounded-lg border border-border bg-card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm">{t.label}</span>
                      <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] uppercase">{t.entityType}</span>
                      <TierBadge tier={t.tier} />
                    </div>
                    <div className="mt-1 text-xs text-muted-foreground">
                      Source: <span className="font-medium text-foreground">{t.source}</span>
                      {t.filters.revenueBand && ` · ${t.filters.revenueBand}`}
                      {t.filters.minEmployees && ` · ${t.filters.minEmployees}+ employees`}
                      {t.filters.maxEmployees && ` · ≤${t.filters.maxEmployees} employees`}
                    </div>
                  </div>
                  <button
                    onClick={() => runTarget(t, i)}
                    disabled={ranTargets.has(i)}
                    className="shrink-0 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50">
                    {ranTargets.has(i) ? "Running" : "Run this target"}
                  </button>
                </div>

                {t.filters.titles && t.filters.titles.length > 0 && (
                  <div className="mt-2 text-xs">
                    <span className="text-muted-foreground">Decision makers: </span>
                    {t.filters.titles.join(", ")}
                  </div>
                )}
                {t.searchQueries.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {t.searchQueries.map((q, j) => (
                      <span key={j} className="rounded border border-border px-2 py-0.5 text-[11px] text-muted-foreground">{q}</span>
                    ))}
                  </div>
                )}
                {t.filters.buyingSignals && t.filters.buyingSignals.length > 0 && (
                  <div className="mt-2">
                    <span className="text-[11px] text-muted-foreground">Buying signals to look for: </span>
                    <span className="text-[11px] text-emerald-400">{t.filters.buyingSignals.join(" · ")}</span>
                  </div>
                )}
              </div>
            ))}
          </div>

          {plan.targets.length > 1 && (
            <button
              onClick={() => plan.targets.forEach((t, i) => !ranTargets.has(i) && runTarget(t, i))}
              className="w-full rounded-md border border-sky-500/40 bg-sky-500/10 px-3 py-2 text-sm font-medium text-sky-300 hover:bg-sky-500/20">
              Run all {plan.targets.length} targets
            </button>
          )}
        </section>
      )}

      {/* Live discovery status — always visible */}
      <section className="rounded-xl border border-border bg-card p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-medium">
            Discovery status
            {activeCount > 0 ? (
              <span className="ml-2 inline-flex items-center gap-1.5 text-xs text-sky-400">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-sky-400" />
                {activeCount} running
              </span>
            ) : (
              <span className="ml-2 text-xs text-muted-foreground">· live</span>
            )}
          </h2>
          <div className="flex items-center gap-3">
            {failedCount > 0 && (
              <button
                onClick={retryAllFailed}
                className="rounded-md border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-300 hover:bg-amber-500/20"
              >
                Retry all failed ({failedCount})
              </button>
            )}
            <Link href="/leads" className="text-xs text-muted-foreground hover:underline">View all leads </Link>
          </div>
        </div>

        {/* Credit-exhausted banner — the #1 reason runs fail right now. */}
        {creditBlocked && (
          <div className="mt-3 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
            Apify credit exhausted — new searches can't run until your monthly free credit resets
            or you upgrade your Apify plan. Existing leads are still available.
          </div>
        )}

        {runs.length === 0 ? (
          <p className="mt-3 text-xs text-muted-foreground">
            No discovery searches yet. Run one above — its live status (queued scraping done)
            will appear here.
          </p>
        ) : (
          <div className="mt-3 space-y-2">
            {runs.slice(0, 10).map((r) => (
              <div key={r.id} className="rounded-lg border border-border/50 px-3 py-2 text-sm">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <TierBadge tier={r.tier} />
                    <span className="text-muted-foreground">{r.query ?? "(no query)"}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    {r.itemCount > 0 && (
                      <span className="text-xs text-muted-foreground tabular-nums">{r.itemCount} found</span>
                    )}
                    {(r.status === "failed" || r.status === "canceled") && (
                      <button
                        onClick={() => retryRun(r.id)}
                        disabled={retrying.has(r.id)}
                        className="rounded-md border border-border px-2 py-0.5 text-[10px] hover:bg-muted disabled:opacity-50"
                      >
                        {retrying.has(r.id) ? "Retrying…" : "Retry"}
                      </button>
                    )}
                    <span className={`rounded-full px-2 py-0.5 text-[10px] ${STATUS_STYLE[r.status] ?? ""}`}>
                      {STATUS_LABEL[r.status] ?? r.status}
                    </span>
                  </div>
                </div>
                {(r.status === "failed" || r.status === "canceled") && r.error && (
                  <div className="mt-1 text-[11px] text-rose-400/90">{r.error}</div>
                )}
              </div>
            ))}
          </div>
        )}

        {runs.some((r) => r.status === "succeeded") && (
          <p className="mt-3 text-xs text-muted-foreground">
            Leads are ready — <Link href="/leads" className="underline">open the Leads page</Link> to see them (newest first).
          </p>
        )}
      </section>
    </div>
  );
}
