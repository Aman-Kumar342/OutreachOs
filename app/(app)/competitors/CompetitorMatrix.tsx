"use client";

import { useState } from "react";
import { ArrowUpRight, ShieldAlert } from "lucide-react";
import { Pill } from "@/components/ui/primitives";
import { Drawer } from "@/components/ui/Drawer";
import type { Competitor, PillVariant } from "@/lib/db/types";

const THREAT_VARIANT: Record<Competitor["threat"], PillVariant> = {
  high: "red",
  moderate: "amber",
  low: "muted",
};

const THREAT_LABEL: Record<Competitor["threat"], string> = {
  high: "High",
  moderate: "Moderate",
  low: "Low",
};

const FILTERS = ["all", "high", "moderate", "low"] as const;
type Filter = (typeof FILTERS)[number];

export function CompetitorMatrix({ competitors }: { competitors: Competitor[] }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [active, setActive] = useState<Competitor | null>(null);

  const rows = competitors.filter((c) => filter === "all" || c.threat === filter);

  return (
    <>
      <div className="card-head">
        <div>
          <div className="card-title">Competitor intelligence matrix</div>
          <div className="card-sub">Offers, pricing, guarantees & positioning · click a row for detail</div>
        </div>
        <div className="row gap-6">
          {FILTERS.map((f) => (
            <button
              key={f}
              className={`btn btn-sm ${filter === f ? "btn-subtle" : "btn-ghost"}`}
              style={{ textTransform: "capitalize" }}
              onClick={() => setFilter(f)}
            >
              {f === "all" ? "All" : THREAT_LABEL[f]}
            </button>
          ))}
        </div>
      </div>

      <div className="tbl-wrap">
        <table className="tbl">
          <thead>
            <tr>
              <th>Competitor</th>
              <th>Top offer</th>
              <th>Price band</th>
              <th>Guarantee</th>
              <th>Positioning</th>
              <th>Threat</th>
              <th className="right">Last seen</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => (
              <tr
                key={c.id}
                className={c.threat === "high" ? "tr-highlight" : ""}
                style={{ cursor: "pointer" }}
                onClick={() => setActive(c)}
              >
                <td>
                  <div className="cell-strong">{c.name}</div>
                  <div className="cell-sub">{c.services.join(" · ")}</div>
                </td>
                <td>{c.topOffer}</td>
                <td className="mono tnum">{c.priceBand}</td>
                <td className="cell-sub">{c.guarantee}</td>
                <td className="cell-sub">{c.positioning}</td>
                <td>
                  <Pill variant={THREAT_VARIANT[c.threat]}>{THREAT_LABEL[c.threat]}</Pill>
                </td>
                <td className="right cell-sub">{c.lastSeen}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Drawer
        open={!!active}
        onClose={() => setActive(null)}
        title={active?.name ?? ""}
        sub={active ? `${active.positioning} · last seen ${active.lastSeen}` : undefined}
        footer={
          active && (
            <div className="row-between" style={{ width: "100%" }}>
              <Pill variant={THREAT_VARIANT[active.threat]}>
                <ShieldAlert size={11} /> {THREAT_LABEL[active.threat]} threat
              </Pill>
              <button className="btn btn-subtle btn-sm" onClick={() => setActive(null)}>
                Close
              </button>
            </div>
          )
        }
      >
        {active && (
          <div className="stack gap-20">
            <dl className="kv">
              <dt>Top offer</dt>
              <dd>{active.topOffer}</dd>
              <dt>Price band</dt>
              <dd className="mono tnum">{active.priceBand}</dd>
              <dt>Guarantee</dt>
              <dd>{active.guarantee}</dd>
              <dt>Positioning</dt>
              <dd>{active.positioning}</dd>
            </dl>

            <div>
              <div className="section-title" style={{ marginBottom: 8 }}>Services</div>
              <div className="row gap-6" style={{ flexWrap: "wrap" }}>
                {active.services.map((s) => (
                  <span key={s} className="pill pill-blue">{s}</span>
                ))}
              </div>
            </div>

            <div>
              <div className="section-title" style={{ marginBottom: 8 }}>Saturated outreach hooks</div>
              <div className="row gap-6" style={{ flexWrap: "wrap" }}>
                {active.saturatedHooks.map((h) => (
                  <span key={h} className="pill pill-muted">{h}</span>
                ))}
              </div>
              <div className="fs-11 text-faint" style={{ marginTop: 8 }}>
                Avoid these angles — already saturated by this rival.
              </div>
            </div>

            <a href="#" className="btn btn-subtle btn-sm" style={{ alignSelf: "flex-start" }}>
              Track changes <ArrowUpRight size={14} />
            </a>
          </div>
        )}
      </Drawer>
    </>
  );
}
