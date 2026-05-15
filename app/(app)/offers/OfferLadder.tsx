"use client";

import { useState } from "react";
import { Layers, ArrowUpRight } from "lucide-react";
import { Pill, ProgressBar } from "@/components/ui/primitives";
import { Drawer } from "@/components/ui/Drawer";
import type { Offer, PillVariant } from "@/lib/db/types";

const LIFECYCLE_VARIANT: Record<Offer["lifecycle"], PillVariant> = {
  scale: "pos",
  validate: "accent",
  test: "muted",
  retire: "amber",
};

const LIFECYCLE_LABEL: Record<Offer["lifecycle"], string> = {
  scale: "Scale",
  validate: "Validate",
  test: "Test",
  retire: "Retire",
};

const SUB_SCORES: { key: keyof Offer["scores"]; label: string }[] = [
  { key: "demand", label: "Demand" },
  { key: "saturation", label: "Saturation" },
  { key: "margin", label: "Margin" },
  { key: "closeRate", label: "Close rate" },
  { key: "capacity", label: "Capacity" },
];

function fmtPrice(setup: number, monthly: number) {
  const parts: string[] = [];
  parts.push(setup > 0 ? `Setup $${setup.toLocaleString("en-US")}` : "No setup");
  parts.push(monthly > 0 ? `$${monthly.toLocaleString("en-US")}/mo` : "No retainer");
  return parts;
}

function ScoreCell({ label, value }: { label: string; value: number }) {
  return (
    <div className="col" style={{ gap: 5 }}>
      <div className="row-between">
        <span className="fs-11 text-faint">{label}</span>
        <span className="mono fs-11 fw-600 tnum">{value}</span>
      </div>
      <ProgressBar value={value} />
    </div>
  );
}

export function OfferLadder({ offers }: { offers: Offer[] }) {
  const [active, setActive] = useState<Offer | null>(null);

  return (
    <>
      <div className="stack">
        {offers.map((o, i) => {
          const [setupStr, monthlyStr] = fmtPrice(o.setup, o.monthly);
          const retiring = o.lifecycle === "retire";
          return (
            <div
              key={o.id}
              className="card card-hover card-pad fade-up tr-link"
              style={{
                animationDelay: `${i * 40}ms`,
                borderColor: retiring ? "var(--amber-soft)" : undefined,
              }}
              onClick={() => setActive(o)}
            >
              <div className="row-between" style={{ alignItems: "flex-start", gap: 16 }}>
                {/* Left: identity */}
                <div className="col" style={{ gap: 8, minWidth: 0, flex: 1 }}>
                  <div className="row gap-8 wrap">
                    <span className="badge">Tier {o.tier} · {o.tierName}</span>
                    <Pill variant={LIFECYCLE_VARIANT[o.lifecycle]}>{LIFECYCLE_LABEL[o.lifecycle]}</Pill>
                    <Pill variant={o.statusVariant}>{o.status}</Pill>
                  </div>
                  <div className="fs-18 fw-650" style={{ letterSpacing: "-0.015em", lineHeight: 1.2 }}>
                    {o.name}
                  </div>
                  <div className="mono fs-13 text-muted">{setupStr} · {monthlyStr}</div>
                </div>

                {/* Right: compound score emphasis */}
                <div
                  className="card card-pad"
                  style={{
                    boxShadow: "none",
                    padding: "10px 14px",
                    minWidth: 116,
                    textAlign: "center",
                    background: "var(--accent-soft)",
                    borderColor: "var(--accent-line)",
                  }}
                >
                  <div className="eyebrow" style={{ color: "var(--accent-strong)" }}>Compound</div>
                  <div className="mono fs-26 fw-650 text-accent tnum" style={{ lineHeight: 1.1, marginTop: 2 }}>
                    {o.scores.compound}
                  </div>
                  <ProgressBar value={o.scores.compound} emerald />
                </div>
              </div>

              {/* Sub-scores */}
              <div
                className="grid"
                style={{ gridTemplateColumns: "repeat(5, minmax(0,1fr))", gap: 16, marginTop: 16 }}
              >
                {SUB_SCORES.map((s) => (
                  <ScoreCell key={s.key} label={s.label} value={o.scores[s.key]} />
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <Drawer
        open={active !== null}
        onClose={() => setActive(null)}
        title={active?.name ?? ""}
        sub={active ? `Tier ${active.tier} · ${active.tierName}` : undefined}
        footer={
          <div className="row gap-8" style={{ justifyContent: "flex-end" }}>
            <button className="btn btn-ghost btn-sm" onClick={() => setActive(null)}>Close</button>
            <button className="btn btn-accent btn-sm">Open in editor <ArrowUpRight size={14} /></button>
          </div>
        }
      >
        {active && (
          <div className="stack">
            <div className="row gap-8 wrap">
              <Pill variant={LIFECYCLE_VARIANT[active.lifecycle]}>{LIFECYCLE_LABEL[active.lifecycle]}</Pill>
              <Pill variant={active.statusVariant}>{active.status}</Pill>
            </div>

            <dl className="kv">
              <dt>Setup fee</dt>
              <dd className="mono">{active.setup > 0 ? `$${active.setup.toLocaleString("en-US")}` : "—"}</dd>
              <dt>Monthly</dt>
              <dd className="mono">{active.monthly > 0 ? `$${active.monthly.toLocaleString("en-US")}/mo` : "—"}</dd>
              <dt>Lifecycle</dt>
              <dd>{LIFECYCLE_LABEL[active.lifecycle]}</dd>
              <dt>Status</dt>
              <dd>{active.status}</dd>
              {active.confidence && (<><dt>Confidence</dt><dd style={{ textTransform: "capitalize" }}>{active.confidence}</dd></>)}
              {active.sourceAgent && (<><dt>Source agent</dt><dd className="mono fs-12">{active.sourceAgent}</dd></>)}
            </dl>

            <div>
              <div className="row-between" style={{ marginBottom: 10 }}>
                <span className="section-title">Score breakdown</span>
                <span className="pill pill-accent mono">Compound {active.scores.compound}</span>
              </div>
              <div className="stack" style={{ gap: 12 }}>
                {SUB_SCORES.map((s) => (
                  <ScoreCell key={s.key} label={s.label} value={active.scores[s.key]} />
                ))}
                <ScoreCell label="Compound" value={active.scores.compound} />
              </div>
            </div>
          </div>
        )}
      </Drawer>

      {offers.length === 0 && (
        <div className="empty"><Layers /><div>No offers in the ladder yet.</div></div>
      )}
    </>
  );
}
