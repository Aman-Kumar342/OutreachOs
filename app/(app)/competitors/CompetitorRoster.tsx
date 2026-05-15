"use client";

import { useMemo, useState } from "react";
import { Search, ExternalLink } from "lucide-react";
import { Pill } from "@/components/ui/primitives";
import { Drawer } from "@/components/ui/Drawer";
import type { CompetitorDiscovery, DiscoveredCompetitor, PillVariant } from "@/lib/db/types";

const THREAT_VARIANT: Record<DiscoveredCompetitor["threat"], PillVariant> = {
  high: "red",
  moderate: "amber",
  low: "muted",
};

const CAT_LABEL: Record<string, string> = {
  "operator-creator": "Operator-creator",
  "mvp-rescue": "MVP rescue",
  "dev-studio": "Dev studio",
  "fractional-cto": "Fractional CTO",
  "productized-aaa": "Productized AAA",
  "d2c-marketing": "D2C marketing",
  "vertical-workflow": "Vertical workflow",
  "info-product": "Info-product",
};

function platLabel(p: string) {
  const [k] = p.split(":");
  return k;
}

export function CompetitorRoster({ discovery }: { discovery: CompetitorDiscovery }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string>("all");
  const [threat, setThreat] = useState<string>("all");
  const [active, setActive] = useState<DiscoveredCompetitor | null>(null);

  const cats = useMemo(() => Object.keys(discovery.byCategory), [discovery]);

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return discovery.competitors.filter((c) => {
      if (cat !== "all" && c.category !== cat) return false;
      if (threat !== "all" && c.threat !== threat) return false;
      if (!needle) return true;
      return (
        c.name.toLowerCase().includes(needle) ||
        c.brand.toLowerCase().includes(needle) ||
        c.niche.toLowerCase().includes(needle) ||
        c.primaryOffer.toLowerCase().includes(needle)
      );
    });
  }, [discovery, q, cat, threat]);

  return (
    <div>
      {/* category count chips */}
      <div className="row gap-6 wrap" style={{ marginBottom: 12 }}>
        <button className={`pill ${cat === "all" ? "pill-accent" : "pill-muted"}`} style={{ border: "none", cursor: "pointer" }} onClick={() => setCat("all")}>
          All · {discovery.count}
        </button>
        {cats.map((k) => (
          <button key={k} className={`pill ${cat === k ? "pill-accent" : "pill-muted"}`} style={{ border: "none", cursor: "pointer" }} onClick={() => setCat(k)}>
            {CAT_LABEL[k] ?? k} · {discovery.byCategory[k]}
          </button>
        ))}
      </div>

      {/* controls */}
      <div className="row gap-8 wrap" style={{ marginBottom: 12 }}>
        <div className="searchbox" style={{ width: 280 }}>
          <Search size={14} />
          <input placeholder="Search name, brand, niche, offer" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="row gap-6">
          {["all", "high", "moderate", "low"].map((t) => (
            <button key={t} className={`pill ${threat === t ? (t === "high" ? "pill-red" : t === "moderate" ? "pill-amber" : "pill-accent") : "pill-muted"}`} style={{ border: "none", cursor: "pointer", textTransform: "capitalize" }} onClick={() => setThreat(t)}>
              {t === "all" ? "All threat" : t}
            </button>
          ))}
        </div>
        <span className="text-faint fs-12 mt-auto">{rows.length} shown</span>
      </div>

      <div className="tbl-wrap" style={{ maxHeight: 620, overflowY: "auto" }}>
        <table className="tbl">
          <thead>
            <tr>
              <th>Competitor</th>
              <th>Category</th>
              <th>Platforms</th>
              <th>Primary offer</th>
              <th>Pricing</th>
              <th className="right">Threat</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.id} onClick={() => setActive(c)} style={{ cursor: "pointer" }}>
                <td>
                  <div className="cell-strong">{c.name}</div>
                  {c.brand && <div className="cell-sub">{c.brand}</div>}
                </td>
                <td className="cell-sub">{CAT_LABEL[c.category] ?? c.category}</td>
                <td>
                  <div className="row gap-6 wrap">
                    {c.platforms.slice(0, 3).map((p) => (
                      <span key={p} className="badge" title={p}>{platLabel(p)}</span>
                    ))}
                    {c.platforms.length > 3 && <span className="text-faint fs-11">+{c.platforms.length - 3}</span>}
                  </div>
                </td>
                <td className="cell-sub" style={{ maxWidth: 320 }}>{c.primaryOffer || c.niche}</td>
                <td className="cell-sub mono">{c.pricing}</td>
                <td className="right"><Pill variant={THREAT_VARIANT[c.threat]}>{c.threat}</Pill></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Drawer
        open={!!active}
        onClose={() => setActive(null)}
        title={active?.name ?? ""}
        sub={active?.brand || (active ? CAT_LABEL[active.category] : undefined)}
      >
        {active && (
          <div className="stack">
            <div className="row gap-8 wrap">
              <Pill variant={THREAT_VARIANT[active.threat]}>{active.threat} threat</Pill>
              <span className="badge">{CAT_LABEL[active.category] ?? active.category}</span>
              <span className="badge">confidence: {active.confidence}</span>
            </div>
            <dl className="kv">
              <dt>Primary offer</dt><dd>{active.primaryOffer || "unknown"}</dd>
              <dt>Niche</dt><dd>{active.niche || "unknown"}</dd>
              <dt>Pricing</dt><dd className="mono">{active.pricing}</dd>
              <dt>Audience</dt><dd>{active.audience}</dd>
              <dt>Content angle</dt><dd>{active.contentAngle || "unknown"}</dd>
              {active.notableClaim && (<><dt>Notable claim</dt><dd>{active.notableClaim}</dd></>)}
            </dl>
            <div>
              <div className="section-title" style={{ marginBottom: 8 }}>Platforms</div>
              <div className="row gap-6 wrap">
                {active.platforms.map((p) => <span key={p} className="badge">{p}</span>)}
              </div>
            </div>
            <div>
              <div className="section-title" style={{ marginBottom: 8 }}>Sources</div>
              <div className="col gap-6">
                {active.sources.map((s) => (
                  <a key={s} href={s} target="_blank" rel="noreferrer" className="row gap-6 fs-12 text-accent" style={{ wordBreak: "break-all" }}>
                    <ExternalLink size={12} /> {s}
                  </a>
                ))}
              </div>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
