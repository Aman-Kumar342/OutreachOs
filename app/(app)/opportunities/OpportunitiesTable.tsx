"use client";

import { useState } from "react";
import { AlertTriangle, ArrowUpRight } from "lucide-react";
import type { Opportunity, BuyerTier } from "@/lib/db/types";
import { Pill, ScoreBar, TrendText } from "@/components/ui/primitives";
import { Drawer } from "@/components/ui/Drawer";

const CONFIDENCE_VARIANT = { high: "pos", medium: "blue", low: "muted" } as const;
const TIER_VARIANT: Record<BuyerTier, "muted" | "accent" | "blue" | "pos"> = {
  T1: "muted",
  T2: "accent",
  T3: "blue",
  T4: "pos",
};

export function OpportunitiesTable({ opportunities }: { opportunities: Opportunity[] }) {
  const [active, setActive] = useState<Opportunity | null>(null);

  return (
    <>
      <div className="tbl-wrap">
        <table className="tbl">
          <thead>
            <tr>
              <th>Rank</th>
              <th>Offer</th>
              <th>Segment</th>
              <th>Tier</th>
              <th>Demand</th>
              <th>Competition</th>
              <th>Pricing</th>
              <th>Margin</th>
              <th>Capacity fit</th>
              <th>Score</th>
              <th className="right">Action</th>
            </tr>
          </thead>
          <tbody>
            {opportunities.map((o) => (
              <tr
                key={o.id}
                className={`tr-link${o.rank === 1 ? " tr-highlight" : ""}`}
                onClick={() => setActive(o)}
              >
                <td className="num text-faint">{o.rank}</td>
                <td className="cell-strong">
                  <span className="row gap-6">
                    {o.offer}
                    {o.needsHumanApproval && <AlertTriangle size={13} className="text-amber" />}
                  </span>
                </td>
                <td className="cell-sub">{o.segment}</td>
                <td>
                  {o.tier ? (
                    <Pill variant={TIER_VARIANT[o.tier]}>{o.tier}</Pill>
                  ) : (
                    <span className="text-faint">--</span>
                  )}
                </td>
                <td><TrendText value={o.demand} direction={o.demandDir} /></td>
                <td className="cell-sub">{o.competition}</td>
                <td className="cell-sub">{o.pricing}</td>
                <td className="cell-sub">{o.margin}</td>
                <td className="cell-sub">{o.capacityFit}</td>
                <td><ScoreBar score={o.score} /></td>
                <td className="right"><Pill variant={o.actionVariant}>{o.action}</Pill></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Drawer
        open={active !== null}
        onClose={() => setActive(null)}
        title={active?.offer ?? ""}
        sub={active ? `Rank #${active.rank} · ${active.segment}` : undefined}
        footer={
          active && (
            <div className="row-between">
              <Pill variant={active.actionVariant}>{active.action}</Pill>
              <button className="btn btn-accent btn-sm">
                Open in pipeline <ArrowUpRight size={14} />
              </button>
            </div>
          )
        }
      >
        {active && (
          <div className="stack">
            {active.needsHumanApproval && (
              <div
                className="row gap-8"
                style={{
                  background: "var(--amber-soft)",
                  border: "1px solid var(--amber-soft)",
                  borderRadius: "var(--radius-sm)",
                  padding: "10px 12px",
                  color: "var(--amber)",
                }}
              >
                <AlertTriangle size={15} />
                <span className="fs-12 fw-600">Needs human approval before action.</span>
              </div>
            )}

            <div className="grid grid-2" style={{ gap: 10 }}>
              <div className="card card-pad" style={{ boxShadow: "none", background: "var(--surface-2)", padding: 12 }}>
                <div className="eyebrow">Score</div>
                <div className="mono fs-22 fw-650" style={{ marginTop: 4 }}>{active.score}</div>
              </div>
              <div className="card card-pad" style={{ boxShadow: "none", background: "var(--surface-2)", padding: 12 }}>
                <div className="eyebrow">Demand</div>
                <div style={{ marginTop: 6 }}>
                  <TrendText value={active.demand} direction={active.demandDir} />
                </div>
              </div>
            </div>

            <dl className="kv">
              <dt>Competition</dt>
              <dd>{active.competition}</dd>
              <dt>Pricing</dt>
              <dd>{active.pricing}</dd>
              <dt>Margin</dt>
              <dd>{active.margin}</dd>
              <dt>Capacity fit</dt>
              <dd>{active.capacityFit}</dd>
              {active.confidence && (
                <>
                  <dt>Confidence</dt>
                  <dd>
                    <Pill variant={CONFIDENCE_VARIANT[active.confidence]}>{active.confidence}</Pill>
                  </dd>
                </>
              )}
              {active.sourceAgent && (
                <>
                  <dt>Source</dt>
                  <dd className="mono fs-12">{active.sourceAgent}</dd>
                </>
              )}
            </dl>

            {active.rationale && (
              <div>
                <div className="eyebrow" style={{ marginBottom: 6 }}>Rationale</div>
                <p className="text-muted fs-13" style={{ lineHeight: 1.55 }}>{active.rationale}</p>
              </div>
            )}

            {active.priceGuidance && (
              <div>
                <div className="eyebrow" style={{ marginBottom: 6 }}>Price guidance</div>
                <div
                  className="mono fs-13"
                  style={{
                    background: "var(--surface-3)",
                    borderRadius: "var(--radius-sm)",
                    padding: "10px 12px",
                  }}
                >
                  {active.priceGuidance}
                </div>
              </div>
            )}
          </div>
        )}
      </Drawer>
    </>
  );
}
