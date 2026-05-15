"use client";

import { useMemo, useState } from "react";
import { Package, ArrowUpRight, AlertTriangle } from "lucide-react";
import { Pill, Card, CardHead } from "@/components/ui/primitives";
import { Drawer } from "@/components/ui/Drawer";
import type { Productization, ProductizationLevel, BuyerTier, PillVariant } from "@/lib/db/types";

const LEVEL_VARIANT: Record<ProductizationLevel, PillVariant> = {
  none: "muted",
  L1: "accent",
  L2: "blue",
  L3: "pos"
};

const STATUS_VARIANT: Record<Productization["status"], PillVariant> = {
  watch: "muted",
  ready: "pos",
  "in-progress": "amber",
  shipped: "accent"
};

const VARIANCE_VARIANT: Record<Productization["scopeVariance"], PillVariant> = {
  low: "pos",
  medium: "amber",
  high: "red"
};

const BUYER_VARIANT: Record<BuyerTier, PillVariant> = {
  T1: "muted",
  T2: "accent",
  T3: "blue",
  T4: "pos"
};

const STATUS_FILTERS: ("All" | Productization["status"])[] = [
  "All",
  "ready",
  "in-progress",
  "watch",
  "shipped"
];

const STATUS_LABEL: Record<string, string> = {
  All: "All",
  ready: "Ready",
  "in-progress": "In progress",
  watch: "Watch",
  shipped: "Shipped"
};

function levelLabel(level: ProductizationLevel) {
  return level === "none" ? "No level" : level;
}

export function CandidatesTable({ candidates }: { candidates: Productization[] }) {
  const [filter, setFilter] = useState<"All" | Productization["status"]>("All");
  const [active, setActive] = useState<Productization | null>(null);

  const counts = useMemo(() => {
    const c: Record<string, number> = {
      All: candidates.length,
      ready: 0,
      "in-progress": 0,
      watch: 0,
      shipped: 0
    };
    candidates.forEach((p) => { c[p.status] += 1; });
    return c;
  }, [candidates]);

  const rows = useMemo(
    () => (filter === "All" ? candidates : candidates.filter((p) => p.status === filter)),
    [filter, candidates]
  );

  return (
    <Card>
      <CardHead
        title="Productization candidates"
        sub="Click a row to inspect the rationale and what is blocking the freeze"
        right={
          <div className="row gap-6">
            {STATUS_FILTERS.map((f) => (
              <button
                key={f}
                className={`pill ${filter === f ? "pill-accent" : "pill-muted"}`}
                onClick={() => setFilter(f)}
                style={{ cursor: "pointer", border: "none" }}
              >
                {STATUS_LABEL[f]} · {counts[f]}
              </button>
            ))}
          </div>
        }
      />
      <div className="tbl-wrap">
        <table className="tbl">
          <thead>
            <tr>
              <th>Offer</th>
              <th>Buyer tier</th>
              <th>Level</th>
              <th className="right">Shipments</th>
              <th>Scope variance</th>
              <th>Retainer LTV</th>
              <th>Status</th>
              <th>Blockers</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id} onClick={() => setActive(p)} style={{ cursor: "pointer" }}>
                <td>
                  <div className="row gap-8">
                    {p.shipments < 3 && (
                      <span className="dot dot-review" title="Below the 3-4 shipment floor" />
                    )}
                    <div style={{ minWidth: 0 }}>
                      <div className="cell-strong">{p.offer}</div>
                      <div className="cell-sub">{p.rationale}</div>
                    </div>
                  </div>
                </td>
                <td><Pill variant={BUYER_VARIANT[p.candidateTier]}>{p.candidateTier}</Pill></td>
                <td><Pill variant={LEVEL_VARIANT[p.level]}>{levelLabel(p.level)}</Pill></td>
                <td className="right mono tnum">{p.shipments}</td>
                <td><Pill variant={VARIANCE_VARIANT[p.scopeVariance]}>{p.scopeVariance}</Pill></td>
                <td className="mono">{p.retainerLtv}</td>
                <td><Pill variant={STATUS_VARIANT[p.status]}>{STATUS_LABEL[p.status]}</Pill></td>
                <td>
                  <div className="row gap-6" style={{ flexWrap: "wrap" }}>
                    {p.blockers.slice(0, 2).map((b) => (
                      <span key={b} className="badge">{b}</span>
                    ))}
                    {p.blockers.length > 2 && (
                      <span className="text-faint fs-11">+{p.blockers.length - 2}</span>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Drawer
        open={!!active}
        onClose={() => setActive(null)}
        title={active?.offer ?? ""}
        sub={active ? `${active.candidateTier} candidate · ${levelLabel(active.level)} target` : undefined}
        footer={
          <>
            <button className="btn btn-ghost btn-sm">Snooze</button>
            <button className="btn btn-accent btn-sm">
              Open freeze plan <ArrowUpRight size={14} />
            </button>
          </>
        }
      >
        {active && (
          <div className="stack">
            <div className="row gap-8" style={{ flexWrap: "wrap" }}>
              <Pill variant={BUYER_VARIANT[active.candidateTier]}>{active.candidateTier}</Pill>
              <Pill variant={LEVEL_VARIANT[active.level]}>{levelLabel(active.level)}</Pill>
              <Pill variant={STATUS_VARIANT[active.status]}>{STATUS_LABEL[active.status]}</Pill>
              <Pill variant={VARIANCE_VARIANT[active.scopeVariance]}>{active.scopeVariance} variance</Pill>
            </div>

            {active.shipments < 3 && (
              <div
                className="row gap-8"
                style={{
                  alignItems: "flex-start",
                  padding: "11px 13px",
                  borderRadius: 10,
                  background: "var(--amber-bg, rgba(245,158,11,0.08))",
                  border: "1px solid var(--border)"
                }}
              >
                <AlertTriangle size={15} className="text-amber" style={{ marginTop: 1, flexShrink: 0 }} />
                <span className="fs-13 text-muted">
                  Only {active.shipments} shipments. Freezing before 3-4 builds locks in the wrong
                  template. Hold this one at watch.
                </span>
              </div>
            )}

            <dl className="kv">
              <dt>Buyer tier</dt>
              <dd>{active.candidateTier}</dd>
              <dt>Target level</dt>
              <dd>{levelLabel(active.level)}</dd>
              <dt>Shipments</dt>
              <dd className="mono">{active.shipments}</dd>
              <dt>Scope variance</dt>
              <dd style={{ textTransform: "capitalize" }}>{active.scopeVariance}</dd>
              <dt>Retainer LTV</dt>
              <dd className="mono">{active.retainerLtv}</dd>
              <dt>Status</dt>
              <dd>{STATUS_LABEL[active.status]}</dd>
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
              <div className="section-title" style={{ marginBottom: 8 }}>Rationale</div>
              <p className="fs-13 text-muted" style={{ lineHeight: 1.5, margin: 0 }}>
                {active.rationale}
              </p>
            </div>

            <div>
              <div className="section-title" style={{ marginBottom: 8 }}>Blockers to freeze</div>
              <div className="col gap-6">
                {active.blockers.map((b) => (
                  <div key={b} className="lrow" style={{ padding: "8px 0" }}>
                    <Package size={14} className="text-faint" style={{ marginTop: 2, flexShrink: 0 }} />
                    <span className="fs-13">{b}</span>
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
