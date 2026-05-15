"use client";

import { Fragment, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight, ChevronDown, ArrowUpRight } from "lucide-react";
import { Pill, Card, CardHead } from "@/components/ui/primitives";
import { Drawer } from "@/components/ui/Drawer";
import { AtlasActions } from "./AtlasActions";
import type { Lead, LeadTier, BuyerTier, PillVariant } from "@/lib/db/types";

const TIER_VARIANT: Record<LeadTier, PillVariant> = {
  Hot: "pos",
  Warm: "amber",
  Cold: "muted"
};

const BUYER_VARIANT: Record<BuyerTier, PillVariant> = {
  T1: "muted",
  T2: "accent",
  T3: "blue",
  T4: "pos"
};

const FILTERS: ("All" | LeadTier)[] = ["All", "Hot", "Warm", "Cold"];
const UNGROUPED = "Ungrouped";
const COLS = 11; // checkbox + 10 data columns

function fmtUsd(n: number) {
  return `$${n.toLocaleString("en-US")}`;
}

function fmtBudget(n: number) {
  return n >= 1000 ? `$${(n / 1000).toFixed(0)}k/mo` : `$${n}/mo`;
}

function recencyOf(l: Lead) {
  return new Date(l.updatedAt ?? l.createdAt ?? 0).getTime() || 0;
}

export function LeadsTable({ leads }: { leads: Lead[] }) {
  const [filter, setFilter] = useState<"All" | LeadTier>("All");
  const [active, setActive] = useState<Lead | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());

  const counts = useMemo(() => {
    const c: Record<string, number> = { All: leads.length, Hot: 0, Warm: 0, Cold: 0 };
    leads.forEach((l) => { c[l.readiness] += 1; });
    return c;
  }, [leads]);

  const rows = useMemo(
    () => (filter === "All" ? leads : leads.filter((l) => l.readiness === filter)),
    [filter, leads]
  );

  // Group the (filtered) rows by the Atlas search query that produced them.
  const groups = useMemo(() => {
    const map = new Map<string, Lead[]>();
    for (const l of rows) {
      const key = l.discoveryQuery?.trim() || UNGROUPED;
      (map.get(key) ?? map.set(key, []).get(key)!).push(l);
    }
    return Array.from(map.entries())
      .map(([key, ls]) => ({ key, leads: ls, recency: Math.max(...ls.map(recencyOf)) }))
      .sort((a, b) => {
        if (a.key === UNGROUPED) return 1; // Ungrouped always last
        if (b.key === UNGROUPED) return -1;
        return b.recency - a.recency; // newest search first
      });
  }, [rows]);

  function toggleLead(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function toggleGroup(groupLeads: Lead[], allSelected: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      for (const l of groupLeads) allSelected ? next.delete(l.id) : next.add(l.id);
      return next;
    });
  }

  function toggleCollapse(key: string) {
    setCollapsed((prev) => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });
  }

  return (
    <Card>
      <AtlasActions selectedIds={Array.from(selected)} />
      <CardHead
        title="Lead pipeline"
        sub="Grouped by search query · tick leads, then Send selected"
        right={
          <div className="row gap-6">
            {selected.size > 0 && (
              <button className="pill pill-muted" onClick={() => setSelected(new Set())} style={{ cursor: "pointer", border: "none" }}>
                Clear {selected.size}
              </button>
            )}
            {FILTERS.map((f) => (
              <button
                key={f}
                className={`pill ${filter === f ? "pill-accent" : "pill-muted"}`}
                onClick={() => setFilter(f)}
                style={{ cursor: "pointer", border: "none" }}
              >
                {f} · {counts[f]}
              </button>
            ))}
          </div>
        }
      />
      <div className="tbl-wrap">
        <table className="tbl">
          <thead>
            <tr>
              <th style={{ width: 32 }}></th>
              <th>Company</th>
              <th>Industry</th>
              <th>Segment</th>
              <th>Readiness</th>
              <th>Budget</th>
              <th>Matched offer</th>
              <th className="right">Exp. value</th>
              <th>Signals</th>
              <th>Stage</th>
              <th className="right">Last touched</th>
            </tr>
          </thead>
          <tbody>
            {groups.map((g) => {
              const isCollapsed = collapsed.has(g.key);
              const selectedCount = g.leads.filter((l) => selected.has(l.id)).length;
              const allSelected = selectedCount === g.leads.length && g.leads.length > 0;
              return (
                <Fragment key={g.key}>
                  {/* Group header */}
                  <tr className="tr-group" style={{ background: "var(--surface-2)" }}>
                    <td onClick={(e) => e.stopPropagation()} style={{ textAlign: "center" }}>
                      <input
                        type="checkbox"
                        checked={allSelected}
                        ref={(el) => { if (el) el.indeterminate = selectedCount > 0 && !allSelected; }}
                        onChange={() => toggleGroup(g.leads, allSelected)}
                        title="Select all in this search"
                      />
                    </td>
                    <td colSpan={COLS - 1}>
                      <div className="row gap-8" style={{ cursor: "pointer" }} onClick={() => toggleCollapse(g.key)}>
                        {isCollapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
                        <span className="cell-strong">{g.key === UNGROUPED ? "Ungrouped (no search query)" : g.key}</span>
                        <span className="badge">{g.leads.length}</span>
                        {selectedCount > 0 && <span className="pill pill-accent">{selectedCount} selected</span>}
                      </div>
                    </td>
                  </tr>
                  {/* Group rows */}
                  {!isCollapsed && g.leads.map((l) => (
                    <tr
                      key={l.id}
                      onClick={() => setActive(l)}
                      style={{ cursor: "pointer", background: selected.has(l.id) ? "var(--accent-soft)" : undefined }}
                    >
                      <td onClick={(e) => e.stopPropagation()} style={{ textAlign: "center" }}>
                        <input type="checkbox" checked={selected.has(l.id)} onChange={() => toggleLead(l.id)} />
                      </td>
                      <td>
                        <div className="row gap-8">
                          {l.needsHumanApproval && (
                            <span className="dot dot-review" title="Needs human approval" />
                          )}
                          <div style={{ minWidth: 0 }}>
                            <div className="cell-strong">{l.company}</div>
                            <div className="cell-sub">{l.contact} · {l.title}</div>
                          </div>
                        </div>
                      </td>
                      <td className="cell-sub">{l.industry}</td>
                      <td><Pill variant={BUYER_VARIANT[l.buyerTier]}>{l.buyerTier}</Pill></td>
                      <td><Pill variant={TIER_VARIANT[l.readiness]}>{l.readiness}</Pill></td>
                      <td><span className="badge">{l.budgetBand || fmtBudget(l.budgetTier)}</span></td>
                      <td className="cell-sub">{l.matchedOffer}</td>
                      <td className="right mono tnum">{fmtUsd(l.expectedValue)}</td>
                      <td>
                        <div className="row gap-6" style={{ flexWrap: "wrap" }}>
                          {l.signals.slice(0, 2).map((s) => (
                            <span key={s} className="badge">{s}</span>
                          ))}
                          {l.signals.length > 2 && (
                            <span className="text-faint fs-11">+{l.signals.length - 2}</span>
                          )}
                        </div>
                      </td>
                      <td className="cell-sub">{l.stage}</td>
                      <td className="right cell-sub">{l.lastTouched}</td>
                    </tr>
                  ))}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      <Drawer
        open={!!active}
        onClose={() => setActive(null)}
        title={active?.company ?? ""}
        sub={active ? `${active.contact} · ${active.title}` : undefined}
        footer={
          <Link href="/outreach" className="btn btn-accent btn-sm">
            Review in Outreach <ArrowUpRight size={14} />
          </Link>
        }
      >
        {active && (
          <div className="stack">
            <div className="row gap-8">
              <Pill variant={BUYER_VARIANT[active.buyerTier]}>{active.buyerTier}</Pill>
              <Pill variant={TIER_VARIANT[active.readiness]}>{active.readiness} lead</Pill>
              <span className="badge">{active.budgetBand || fmtBudget(active.budgetTier)}</span>
              {active.needsHumanApproval && <Pill variant="amber">Needs approval</Pill>}
            </div>

            <dl className="kv">
              <dt>Industry</dt>
              <dd>{active.industry}</dd>
              <dt>Matched offer</dt>
              <dd>{active.matchedOffer}</dd>
              <dt>Expected value</dt>
              <dd className="mono">{fmtUsd(active.expectedValue)}</dd>
              <dt>Budget band</dt>
              <dd className="mono">{fmtBudget(active.budgetTier)}</dd>
              <dt>Stage</dt>
              <dd>{active.stage}</dd>
              {active.discoveryQuery && (
                <>
                  <dt>From search</dt>
                  <dd>{active.discoveryQuery}</dd>
                </>
              )}
              <dt>Last touched</dt>
              <dd>{active.lastTouched}</dd>
              {active.confidence && (
                <>
                  <dt>Confidence</dt>
                  <dd style={{ textTransform: "capitalize" }}>{active.confidence}</dd>
                </>
              )}
              {active.sourceAgent && (
                <>
                  <dt>Sourced by</dt>
                  <dd className="mono">{active.sourceAgent}</dd>
                </>
              )}
            </dl>

            <div>
              <div className="section-title" style={{ marginBottom: 8 }}>Signals</div>
              <div className="col gap-6">
                {active.signals.map((s) => (
                  <div key={s} className="lrow" style={{ padding: "8px 0" }}>
                    <span className="dot dot-live" style={{ marginTop: 6 }} />
                    <span className="fs-13">{s}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Drawer>
    </Card>
  );
}
