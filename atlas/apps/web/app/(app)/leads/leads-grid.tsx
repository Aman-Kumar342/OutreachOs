"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import type { Tier } from "@atlas/core";
import { TierBadge, ScorePill } from "@atlas/ui";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { apiFetch } from "@/lib/api";

interface Lead {
  id: string;
  tier: Tier;
  pipeline_stage: string;
  status: string;
  overall_score: number | null;
  ai_opportunity_score: number | null;
  budget_score: number | null;
  priority_score: number | null;
  est_monthly_value_cents: number | null;
  top_opportunities: unknown[];
  created_at: string;
  discovery_query: string | null;
  analysis_status: string | null;
  analysis_completed_at: string | null;
  companies: {
    name: string;
    domain: string | null;
    industry: string | null;
    country: string | null;
    city: string | null;
    employee_count: number | null;
    has_website: boolean;
  };
}

interface Props {
  initialLeads: Lead[];
  orgId: string;
}

type SortKey = "overall_score" | "ai_opportunity_score" | "budget_score" | "created_at";

export function LeadsGrid({ initialLeads, orgId }: Props) {
  const router = useRouter();
  const [leads, setLeads] = React.useState(initialLeads);
  const [tierFilter, setTierFilter] = React.useState<Tier | "all">("all");
  const [nameQuery, setNameQuery] = React.useState("");
  const [sortKey, setSortKey] = React.useState<SortKey>("created_at");
  const [busy, setBusy] = React.useState<Set<string>>(new Set());
  const [analyzeMsg, setAnalyzeMsg] = React.useState<string | null>(null);
  // Lead ids the user triggered THIS session — the progress bar reflects only these,
  // not previously-completed analyses.
  const [batchIds, setBatchIds] = React.useState<Set<string>>(new Set());
  // Collapsed search groups (by group key) — click a header to shrink/expand.
  // The query-less "Ungrouped" bucket (old leads from before search-tagging) starts collapsed
  // so real searches sit up top; click its header to expand.
  const [collapsed, setCollapsed] = React.useState<Set<string>>(() => new Set(["__ungrouped__"]));

  const toggleCollapsed = (key: string) =>
    setCollapsed((prev) => {
      const n = new Set(prev);
      if (n.has(key)) n.delete(key);
      else n.add(key);
      return n;
    });

  const setBusyKey = (k: string, on: boolean) =>
    setBusy((p) => {
      const n = new Set(p);
      if (on) n.add(k);
      else n.delete(k);
      return n;
    });

  // Analyze every lead from one search query (null = the Ungrouped group).
  async function analyzeGroup(query: string | null) {
    const key = `group:${query ?? "__ungrouped__"}`;
    setBusyKey(key, true);
    setAnalyzeMsg(null);
    try {
      const res = await apiFetch("/api/v1/leads/analyze-group", {
        method: "POST",
        body: JSON.stringify({ query }),
      });
      const body = await res.json();
      setAnalyzeMsg(res.ok ? body.data?.message ?? "Analysis started." : `Error: ${body.error?.message ?? res.status}`);
      // Track this group's leads as the current batch + optimistically mark them queued.
      const ids = leads.filter((l) => (l.discovery_query?.trim() || null) === query).map((l) => l.id);
      setBatchIds((prev) => new Set([...prev, ...ids]));
      setLeads((prev) =>
        prev.map((l) => ((l.discovery_query?.trim() || null) === query ? { ...l, analysis_status: "queued" } : l)),
      );
    } catch {
      setAnalyzeMsg("Failed to start analysis.");
    } finally {
      setBusyKey(key, false);
    }
  }

  // Stop all pending website analysis.
  async function analyzeStop() {
    setBusyKey("stop", true);
    try {
      const res = await apiFetch("/api/v1/leads/analyze-stop", { method: "POST" });
      const body = await res.json();
      setAnalyzeMsg(res.ok ? body.data?.message ?? "Stopped." : `Error: ${body.error?.message ?? res.status}`);
      // Optimistic: clear both queued and in-progress leads + reset the batch tracker.
      setLeads((prev) =>
        prev.map((l) =>
          l.analysis_status === "queued" || l.analysis_status === "analyzing"
            ? { ...l, analysis_status: null }
            : l,
        ),
      );
      setBatchIds(new Set());
    } finally {
      setBusyKey("stop", false);
    }
  }

  // Prepare outreach (enrich + asset suggestion + drafts) for all analyzed leads in a search.
  async function prepareOutreachGroup(query: string | null) {
    const key = `outreach:${query ?? "__ungrouped__"}`;
    setBusyKey(key, true);
    setAnalyzeMsg(null);
    try {
      const res = await apiFetch("/api/v1/outreach/prepare-group", {
        method: "POST",
        body: JSON.stringify({ query }),
      });
      const body = await res.json();
      setAnalyzeMsg(
        res.ok
          ? `Preparing outreach for ${body.data?.queued ?? 0} lead(s) — enriching + drafting. Review on the Outreach page.`
          : `Error: ${body.error?.message ?? res.status}`,
      );
    } catch {
      setAnalyzeMsg("Failed to start outreach prep.");
    } finally {
      setBusyKey(key, false);
    }
  }

  // Analyze a single lead.
  async function analyzeLead(id: string) {
    setBusyKey(id, true);
    try {
      await apiFetch(`/api/v1/leads/${id}/audit`, { method: "POST" });
      setBatchIds((prev) => new Set(prev).add(id));
      setLeads((prev) => prev.map((l) => (l.id === id ? { ...l, analysis_status: "queued" } : l)));
    } finally {
      setBusyKey(id, false);
    }
  }

  // Realtime: subscribe to lead INSERTs *and* UPDATEs for this org. UPDATEs matter because
  // website analysis / scoring fill in scores + gaps + status AFTER the lead already exists —
  // without this, the grid would keep showing stale 0s until a manual refresh.
  React.useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    const SELECT = `
      id, tier, pipeline_stage, status, overall_score, ai_opportunity_score,
      budget_score, priority_score, est_monthly_value_cents, top_opportunities,
      created_at, discovery_query, analysis_status, analysis_completed_at,
      companies!inner(name, domain, industry, country, city, employee_count, has_website)
    `;

    const refetchLead = async (id: string) => {
      const { data } = await supabase.from("leads").select(SELECT).eq("id", id).single();
      if (!data) return;
      setLeads((prev) => {
        const idx = prev.findIndex((l) => l.id === data.id);
        if (idx === -1) return [data as Lead, ...prev];
        const next = [...prev];
        next[idx] = data as Lead;
        return next;
      });
    };

    const channel = supabase
      .channel(`leads:${orgId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "leads", filter: `organization_id=eq.${orgId}` },
        (payload) => refetchLead(payload.new.id))
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "leads", filter: `organization_id=eq.${orgId}` },
        (payload) => refetchLead(payload.new.id))
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [orgId]);

  // Client-side filter, then group by the search query that produced each lead.
  const groups = React.useMemo(() => {
    const q = nameQuery.trim().toLowerCase();
    let base = tierFilter === "all" ? leads : leads.filter((l) => l.tier === tierFilter);
    if (q) {
      base = base.filter(
        (l) =>
          l.companies.name?.toLowerCase().includes(q) ||
          l.companies.domain?.toLowerCase().includes(q),
      );
    }

    const sortLeads = (list: Lead[]) =>
      [...list].sort((a, b) => {
        if (sortKey === "created_at") {
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        }
        return Number(b[sortKey] ?? 0) - Number(a[sortKey] ?? 0);
      });

    const map = new Map<string, Lead[]>();
    for (const l of base) {
      const key = l.discovery_query?.trim() || "__ungrouped__";
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(l);
    }

    const arr = [...map.entries()].map(([key, list]) => ({
      query: key === "__ungrouped__" ? null : key,
      leads: sortLeads(list),
      latest: Math.max(...list.map((l) => new Date(l.created_at).getTime())),
    }));

    // Most recently-searched group first; ungrouped/legacy leads sink to the bottom.
    arr.sort((a, b) => {
      if (a.query === null) return 1;
      if (b.query === null) return -1;
      return b.latest - a.latest;
    });
    return arr;
  }, [leads, tierFilter, sortKey, nameQuery]);

  const shownCount = groups.reduce((n, g) => n + g.leads.length, 0);

  // Live analysis status. ACTIVE counts (queued/analyzing) reflect ALL ongoing analyses across
  // loaded leads (so the bar shows work even after a reload / auto-triggered runs). The
  // done/total percentage stays scoped to THIS session's batch to avoid counting old completions.
  const analysis = React.useMemo(() => {
    let analyzing = 0, queued = 0;
    for (const l of leads) {
      if (l.analysis_status === "analyzing") analyzing++;
      else if (l.analysis_status === "queued") queued++;
    }
    const active = analyzing + queued;
    const inBatch = leads.filter((l) => batchIds.has(l.id));
    const batchDone = inBatch.filter((l) => l.analysis_status === "done").length;
    const batchFailed = inBatch.filter((l) => l.analysis_status === "failed").length;
    return { active, analyzing, queued, batchDone, batchFailed, batchTotal: inBatch.length };
  }, [leads, batchIds]);

  function formatValue(cents: number | null): string {
    if (!cents) return "—";
    return `$${(Number(cents) / 100).toLocaleString()}/mo`;
  }

  return (
    <div className="space-y-4">
      {/* Search */}
      <div className="relative">
        <input
          type="text"
          value={nameQuery}
          onChange={(e) => setNameQuery(e.target.value)}
          placeholder="Search leads by company name or domain…"
          className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
        />
        {nameQuery && (
          <button
            onClick={() => setNameQuery("")}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded px-2 py-0.5 text-xs text-muted-foreground hover:bg-muted"
          >
            Clear
          </button>
        )}
      </div>

      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-xs text-muted-foreground">Tier:</span>
        {(["all", "A", "B", "C", "D"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTierFilter(t)}
            className={`rounded-md border px-2.5 py-1 text-xs transition-colors ${
              tierFilter === t
                ? "border-foreground/40 bg-foreground/10"
                : "border-border text-muted-foreground hover:border-foreground/30"
            }`}
          >
            {t === "all" ? "All" : `Tier ${t}`}
          </button>
        ))}
        <span className="ml-auto text-xs text-muted-foreground">Sort:</span>
        {([
          ["overall_score", "Overall"],
          ["ai_opportunity_score", "AI Opp"],
          ["budget_score", "Budget"],
          ["created_at", "Newest"],
        ] as [SortKey, string][]).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setSortKey(key)}
            className={`rounded-md border px-2.5 py-1 text-xs transition-colors ${
              sortKey === key
                ? "border-foreground/40 bg-foreground/10"
                : "border-border text-muted-foreground hover:border-foreground/30"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {analyzeMsg && (
        <p className="rounded-md border border-emerald-500/30 bg-emerald-500/[0.06] px-3 py-2 text-xs text-emerald-300">
          {analyzeMsg}
        </p>
      )}

      {/* Live website-analysis status — shows whenever anything is running (any session) */}
      {(analysis.active > 0 || analysis.batchTotal > 0) && (
        <div className="rounded-md border border-border bg-card px-3 py-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="flex items-center gap-2">
              {analysis.active > 0 && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-sky-400" />}
              <span className="text-muted-foreground">
                {analysis.batchTotal > 0 ? (
                  <>Website analysis: <span className="font-medium text-foreground">{analysis.batchDone}</span> of {analysis.batchTotal} done</>
                ) : (
                  <>Website analysis running</>
                )}
                {analysis.active > 0 && (
                  <> · <span className="text-sky-400">{analysis.analyzing} analyzing, {analysis.queued} queued</span></>
                )}
                {analysis.batchFailed > 0 && <> · <span className="text-rose-400">{analysis.batchFailed} failed</span></>}
              </span>
            </span>
            <span className="flex items-center gap-2">
              {analysis.active > 0 && (
                <button
                  onClick={analyzeStop}
                  disabled={busy.has("stop")}
                  title="Stop every queued and in-progress website analysis"
                  className="rounded-md border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-[11px] font-medium text-rose-300 hover:bg-rose-500/20 disabled:opacity-50"
                >
                  {busy.has("stop") ? "Stopping…" : "Kill all analysis"}
                </button>
              )}
              {analysis.batchTotal > 0 && (
                <span className="tabular-nums text-muted-foreground">
                  {Math.round((analysis.batchDone / Math.max(1, analysis.batchTotal)) * 100)}%
                </span>
              )}
            </span>
          </div>
          {analysis.batchTotal > 0 && (
            <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full bg-emerald-500 transition-all"
                style={{ width: `${Math.round((analysis.batchDone / Math.max(1, analysis.batchTotal)) * 100)}%` }}
              />
            </div>
          )}
          {analysis.batchFailed > 0 && (
            <p className="mt-1.5 text-[11px] text-rose-400/90">
              {analysis.batchFailed} failed — usually the DeepSeek/NVIDIA balance is exhausted. Top up, then retry.
            </p>
          )}
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto rounded-xl border border-border">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/30 text-xs text-muted-foreground">
              <th className="px-3 py-2 text-left font-medium">Tier</th>
              <th className="px-3 py-2 text-left font-medium">Company</th>
              <th className="px-3 py-2 text-left font-medium">Location</th>
              <th className="px-3 py-2 text-left font-medium">Industry</th>
              <th className="px-3 py-2 text-right font-medium">Emp</th>
              <th className="px-3 py-2 text-center font-medium">Overall</th>
              <th className="px-3 py-2 text-center font-medium">AI Opp</th>
              <th className="px-3 py-2 text-right font-medium">Est. Value</th>
              <th className="px-3 py-2 text-left font-medium">Stage</th>
              <th className="px-3 py-2 text-left font-medium">Analysis</th>
            </tr>
          </thead>
          <tbody>
            {shownCount === 0 && (
              <tr>
                <td colSpan={10} className="px-3 py-12 text-center text-muted-foreground">
                  No leads yet. Run a discovery search to populate.
                </td>
              </tr>
            )}
            {groups.map((group) => (
              <React.Fragment key={group.query ?? "__ungrouped__"}>
                {/* Search-query section header */}
                <tr className="cursor-pointer border-b border-border bg-muted/40 hover:bg-muted/60" onClick={() => toggleCollapsed(group.query ?? "__ungrouped__")}>
                  <td colSpan={10} className="px-3 py-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-muted-foreground" style={{ display: "inline-block", width: 12 }}>
                        {!nameQuery.trim() && collapsed.has(group.query ?? "__ungrouped__") ? "+" : "-"}
                      </span>
                      <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                        {group.query ? "Search" : "Other"}
                      </span>
                      <span className="font-medium text-foreground">
                        {group.query ?? "Ungrouped leads"}
                      </span>
                      <span className="rounded-full bg-foreground/10 px-2 py-0.5 text-[10px] text-muted-foreground">
                        {group.leads.length}
                      </span>
                      <span className="text-[10px] text-muted-foreground">
                        {group.leads.filter((l) => l.analysis_status === "done").length}/{group.leads.length} analyzed
                      </span>
                      <button
                        onClick={(e) => { e.stopPropagation(); analyzeGroup(group.query); }}
                        disabled={busy.has(`group:${group.query ?? "__ungrouped__"}`)}
                        title="Fetch each website in this search, detect gaps, score them"
                        className="ml-auto rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50"
                      >
                        {busy.has(`group:${group.query ?? "__ungrouped__"}`) ? "Starting…" : "Analyze this search"}
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); prepareOutreachGroup(group.query); }}
                        disabled={busy.has(`outreach:${group.query ?? "__ungrouped__"}`)}
                        title="Enrich contacts + draft personalized outreach for analyzed leads in this search"
                        className="rounded-md border border-violet-500/40 bg-violet-500/10 px-2 py-0.5 text-[10px] font-medium text-violet-300 hover:bg-violet-500/20 disabled:opacity-50"
                      >
                        {busy.has(`outreach:${group.query ?? "__ungrouped__"}`) ? "Starting…" : "Prepare outreach"}
                      </button>
                    </div>
                  </td>
                </tr>
                {(nameQuery.trim() !== "" || !collapsed.has(group.query ?? "__ungrouped__")) && group.leads.map((lead) => (
                  <tr
                    key={lead.id}
                    onClick={() => router.push(`/leads/${lead.id}`)}
                    className="cursor-pointer border-b border-border/50 transition-colors hover:bg-muted/20"
                  >
                    <td className="px-3 py-2.5">
                      <TierBadge tier={lead.tier} />
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-medium">{lead.companies.name}</div>
                      {lead.companies.domain && (
                        <div className="text-xs text-muted-foreground">{lead.companies.domain}</div>
                      )}
                      {!lead.companies.has_website && (
                        <span className="text-[10px] text-orange-400">No website</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-muted-foreground">
                      {[lead.companies.city, lead.companies.country].filter(Boolean).join(", ") || "—"}
                    </td>
                    <td className="px-3 py-2.5 text-muted-foreground">
                      {lead.companies.industry ?? "—"}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-muted-foreground">
                      {lead.companies.employee_count ?? "—"}
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      {lead.overall_score != null ? (
                        <ScorePill score={Number(lead.overall_score)} />
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-center tabular-nums">
                      {lead.ai_opportunity_score != null
                        ? Number(lead.ai_opportunity_score).toFixed(0)
                        : "—"}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-muted-foreground">
                      {formatValue(lead.est_monthly_value_cents)}
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px]">
                        {lead.pipeline_stage.replace(/_/g, " ")}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      {lead.analysis_status === "queued" ||
                      lead.analysis_status === "analyzing" ||
                      lead.analysis_status === "done" ? (
                        <AnalysisBadge status={lead.analysis_status} />
                      ) : (
                        <button
                          onClick={(e) => { e.stopPropagation(); analyzeLead(lead.id); }}
                          disabled={busy.has(lead.id)}
                          title="Fetch this website, detect gaps, score it"
                          className="rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50"
                        >
                          {busy.has(lead.id) ? "…" : lead.analysis_status === "failed" ? "Retry" : "Analyze"}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>

      <div className="text-xs text-muted-foreground">
        Showing {shownCount} of {leads.length} leads across {groups.length} search
        {groups.length === 1 ? "" : "es"}.
        {shownCount < leads.length && " Filtered by tier."}
      </div>
    </div>
  );
}

function AnalysisBadge({ status }: { status: string | null }) {
  if (status === "done") {
    return <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] text-emerald-400">Analyzed</span>;
  }
  if (status === "analyzing") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] text-sky-400">
        <span className="h-1 w-1 animate-pulse rounded-full bg-sky-400" /> Analyzing…
      </span>
    );
  }
  if (status === "queued") {
    return <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] text-amber-300">Queued</span>;
  }
  if (status === "failed") {
    return <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] text-rose-400">Failed</span>;
  }
  return <span className="text-[10px] text-muted-foreground">—</span>;
}
