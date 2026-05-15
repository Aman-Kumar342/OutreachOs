"use client";

import { useState } from "react";
import { ArrowUpRight, ShieldAlert } from "lucide-react";
import { Card, Pill } from "@/components/ui/primitives";
import { Drawer } from "@/components/ui/Drawer";
import type { ProofCase, BuyerTier, PillVariant } from "@/lib/db/types";

const TIER_VARIANT: Record<BuyerTier, PillVariant> = {
  T1: "muted",
  T2: "accent",
  T3: "blue",
  T4: "pos"
};

const STATUS_VARIANT: Record<ProofCase["status"], PillVariant> = {
  verified: "pos",
  draft: "muted",
  "needs-approval": "amber"
};

const STATUS_LABEL: Record<ProofCase["status"], string> = {
  verified: "Verified",
  draft: "Draft",
  "needs-approval": "Needs approval"
};

export function ProofGrid({ cases }: { cases: ProofCase[] }) {
  const [active, setActive] = useState<ProofCase | null>(null);

  return (
    <>
      <div className="grid grid-3">
        {cases.map((c) => (
          <Card
            key={c.id}
            hover
            style={{ cursor: "pointer" }}
            className="col gap-10"
          >
            <div
              onClick={() => setActive(c)}
              style={{ display: "flex", flexDirection: "column", gap: 10 }}
            >
              <div className="row-between" style={{ alignItems: "flex-start" }}>
                <div className="card-title" style={{ lineHeight: 1.3 }}>{c.title}</div>
                <Pill variant={STATUS_VARIANT[c.status]}>{STATUS_LABEL[c.status]}</Pill>
              </div>

              <div className="row gap-6">
                <span className="badge">{c.vertical}</span>
                <Pill variant={TIER_VARIANT[c.tier]}>{c.tier}</Pill>
              </div>

              <div className="fs-15 fw-600 text-accent mono tnum" style={{ lineHeight: 1.35 }}>
                {c.quantifiedResult}
              </div>

              <div className="fs-13 text-muted" style={{ lineHeight: 1.4 }}>
                {c.pain}. {c.approach}.
              </div>

              <div className="row gap-6" style={{ flexWrap: "wrap" }}>
                {c.tools.map((t) => (
                  <span key={t} className="badge">{t}</span>
                ))}
              </div>

              <div className="row-between" style={{ marginTop: 2 }}>
                <span className="fs-12 text-faint mono">{c.dealSize}</span>
                {c.status === "needs-approval" && (
                  <span className="row gap-6 text-amber fs-11">
                    <ShieldAlert size={13} /> Public claims gate
                  </span>
                )}
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Drawer
        open={!!active}
        onClose={() => setActive(null)}
        title={active?.title ?? ""}
        sub={active ? `${active.vertical} · ${active.tier}` : undefined}
        footer={
          <>
            <button className="btn btn-ghost btn-sm">Tag to offer</button>
            <button className="btn btn-accent btn-sm">
              Use in outreach <ArrowUpRight size={14} />
            </button>
          </>
        }
      >
        {active && (
          <div className="stack">
            <div className="row gap-8">
              <span className="badge">{active.vertical}</span>
              <Pill variant={TIER_VARIANT[active.tier]}>{active.tier}</Pill>
              <Pill variant={STATUS_VARIANT[active.status]}>{STATUS_LABEL[active.status]}</Pill>
            </div>

            <div className="fs-16 fw-600 text-accent mono tnum" style={{ lineHeight: 1.35 }}>
              {active.quantifiedResult}
            </div>

            {active.status === "needs-approval" && (
              <div className="card" style={{ borderColor: "var(--amber)", padding: 12 }}>
                <div className="row gap-8 text-amber fw-600 fs-13">
                  <ShieldAlert size={15} /> Awaiting public claims approval
                </div>
                <div className="fs-12 text-muted" style={{ marginTop: 6, lineHeight: 1.4 }}>
                  Numbers and client identity must be approved before this case is cited externally.
                  Internal use only until cleared.
                </div>
              </div>
            )}

            <dl className="kv">
              <dt>Pain</dt>
              <dd>{active.pain}</dd>
              <dt>Approach</dt>
              <dd>{active.approach}</dd>
              <dt>Result</dt>
              <dd className="mono">{active.quantifiedResult}</dd>
              <dt>Architecture</dt>
              <dd className="mono fs-12">{active.architecture}</dd>
              <dt>Deal size</dt>
              <dd className="mono">{active.dealSize}</dd>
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
              <div className="section-title" style={{ marginBottom: 8 }}>Tools</div>
              <div className="row gap-6" style={{ flexWrap: "wrap" }}>
                {active.tools.map((t) => (
                  <span key={t} className="badge">{t}</span>
                ))}
              </div>
            </div>

            <div>
              <div className="section-title" style={{ marginBottom: 8 }}>Proof assets</div>
              <div className="col gap-6">
                {active.proofAssets.map((a) => (
                  <div key={a} className="lrow" style={{ padding: "8px 0" }}>
                    <span className="dot dot-live" style={{ marginTop: 6 }} />
                    <span className="fs-13 mono">{a}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Drawer>
    </>
  );
}
