"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import type { Tier } from "@atlas/core";
import { TierBadge, ScorePill } from "@atlas/ui";
import { apiFetch } from "@/lib/api";

const STAGES = [
  { key: "lead_found", label: "Lead Found" },
  { key: "qualified", label: "Qualified" },
  { key: "contacted", label: "Contacted" },
  { key: "interested", label: "Interested" },
  { key: "meeting_booked", label: "Meeting" },
  { key: "proposal_sent", label: "Proposal" },
  { key: "won", label: "Won" },
  { key: "lost", label: "Lost" },
];

interface Card {
  id: string;
  tier: Tier;
  pipelineStage: string;
  overallScore: number | null;
  estMonthlyValueCents: string | null;
  companyName: string;
  companyDomain: string | null;
  companyIndustry: string | null;
}

interface MetricRow {
  tier: string;
  stage: string;
  count: number;
  revenueCents: number;
}

export function PipelineBoard() {
  const router = useRouter();
  const [board, setBoard] = React.useState<Record<string, Card[]>>({});
  const [metrics, setMetrics] = React.useState<MetricRow[]>([]);
  const [tierFilter, setTierFilter] = React.useState<Tier | "all">("all");
  const [loading, setLoading] = React.useState(true);
  const [dragging, setDragging] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const tierParam = tierFilter !== "all" ? `?tier=${tierFilter}` : "";
      const [boardRes, metricsRes] = await Promise.all([
        apiFetch(`/api/v1/pipeline${tierParam}`),
        apiFetch("/api/v1/pipeline/metrics"),
      ]);
      const boardBody = await boardRes.json();
      const metricsBody = await metricsRes.json();
      setBoard(boardBody.data ?? {});
      setMetrics(metricsBody.data ?? []);
    } finally {
      setLoading(false);
    }
  }, [tierFilter]);

  React.useEffect(() => { load(); }, [load]);

  async function handleDrop(leadId: string, newStage: string) {
    setDragging(null);
    try {
      await apiFetch(`/api/v1/leads/${leadId}/stage`, {
        method: "PATCH",
        body: JSON.stringify({ stage: newStage }),
      });
      await load();
    } catch (err) {
      console.error("Stage move failed:", err);
    }
  }

  // Tier metrics summary.
  const tierTotals = React.useMemo(() => {
    const totals: Record<string, { count: number; revenue: number }> = {};
    for (const t of ["A", "B", "C", "D"]) {
      const rows = metrics.filter((m) => m.tier === t);
      totals[t] = {
        count: rows.reduce((s, r) => s + r.count, 0),
        revenue: rows.reduce((s, r) => s + r.revenueCents, 0),
      };
    }
    return totals;
  }, [metrics]);

  return (
    <div className="space-y-4">
      {/* Tier filter + metrics strip */}
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-xs text-muted-foreground">Filter:</span>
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
        <div className="ml-auto flex gap-4 text-xs text-muted-foreground">
          {(["A", "B", "C", "D"] as const).map((t) => (
            <span key={t}>
              <span className="font-medium text-foreground">{t}:</span>{" "}
              {tierTotals[t]?.count ?? 0} leads ·{" "}
              ${((tierTotals[t]?.revenue ?? 0) / 100).toLocaleString()}
            </span>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="py-20 text-center text-sm text-muted-foreground">Loading pipeline...</div>
      ) : (
        <div className="flex gap-3 overflow-x-auto pb-4">
          {STAGES.map((stage) => {
            const cards = board[stage.key] ?? [];
            const stageRevenue = cards.reduce(
              (s, c) => s + Number(c.estMonthlyValueCents ?? 0),
              0,
            );
            return (
              <div
                key={stage.key}
                className="flex w-64 shrink-0 flex-col rounded-xl border border-border bg-card/50"
                onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = "move"; }}
                onDrop={(e) => {
                  e.preventDefault();
                  const leadId = e.dataTransfer.getData("text/plain");
                  if (leadId) handleDrop(leadId, stage.key);
                }}
              >
                <div className="border-b border-border p-3">
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs font-medium">{stage.label}</span>
                    <span className="text-[10px] text-muted-foreground">{cards.length}</span>
                  </div>
                  {stageRevenue > 0 && (
                    <div className="mt-0.5 text-[10px] text-muted-foreground">
                      ${(stageRevenue / 100).toLocaleString()}/mo
                    </div>
                  )}
                </div>
                <div className="flex flex-1 flex-col gap-2 p-2">
                  {cards.length === 0 && (
                    <div className="py-6 text-center text-[10px] text-muted-foreground">Empty</div>
                  )}
                  {cards.map((card) => (
                    <div
                      key={card.id}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData("text/plain", card.id);
                        setDragging(card.id);
                      }}
                      onDragEnd={() => setDragging(null)}
                      onClick={() => router.push(`/leads/${card.id}`)}
                      className={`cursor-grab rounded-lg border border-border bg-card p-3 text-sm transition-all hover:border-foreground/20 active:cursor-grabbing ${
                        dragging === card.id ? "opacity-40" : ""
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <TierBadge tier={card.tier} />
                        {card.overallScore != null && (
                          <ScorePill score={Number(card.overallScore)} iconOnly />
                        )}
                      </div>
                      <div className="mt-1.5 font-medium leading-tight">{card.companyName}</div>
                      {card.companyIndustry && (
                        <div className="text-xs text-muted-foreground">{card.companyIndustry}</div>
                      )}
                      {card.estMonthlyValueCents && Number(card.estMonthlyValueCents) > 0 && (
                        <div className="mt-1 text-xs text-emerald-400">
                          ${(Number(card.estMonthlyValueCents) / 100).toLocaleString()}/mo
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
