"use client";

import { useState } from "react";
import { CheckCircle2, AlertTriangle, Info, Terminal } from "lucide-react";
import type { RunLogEntry } from "@/lib/db/types";

type FilterKey = "all" | "info" | "ok" | "warn";

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "all", label: "All" },
  { key: "info", label: "Info" },
  { key: "ok", label: "Ok" },
  { key: "warn", label: "Warn" },
];

const LEVEL_META: Record<RunLogEntry["level"], { cls: string; icon: typeof Info }> = {
  ok: { cls: "pos", icon: CheckCircle2 },
  warn: { cls: "amber", icon: AlertTriangle },
  info: { cls: "muted", icon: Info },
};

export default function RunLogConsole({ entries }: { entries: RunLogEntry[] }) {
  const [active, setActive] = useState<FilterKey>("all");

  const counts: Record<FilterKey, number> = {
    all: entries.length,
    info: entries.filter((e) => e.level === "info").length,
    ok: entries.filter((e) => e.level === "ok").length,
    warn: entries.filter((e) => e.level === "warn").length,
  };

  const shown = active === "all" ? entries : entries.filter((e) => e.level === active);

  return (
    <div className="card">
      <div className="card-head">
        <div>
          <div className="card-title row gap-8">
            <span className="stat-ico accent"><Terminal size={14} /></span>
            Run log
          </div>
          <div className="card-sub">{counts.all} events · newest first</div>
        </div>
        <div className="row gap-6">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setActive(f.key)}
              className="badge"
              style={{
                cursor: "pointer",
                background: active === f.key ? "var(--accent-soft)" : "var(--surface-3)",
                color: active === f.key ? "var(--accent-strong)" : "var(--muted)",
                border: active === f.key ? "1px solid var(--accent-line)" : "1px solid transparent",
              }}
            >
              {f.label}
              <span className="tnum" style={{ opacity: 0.7 }}>{counts[f.key]}</span>
            </button>
          ))}
        </div>
      </div>

      <div
        className="card-body"
        style={{ background: "var(--surface-2)", borderTop: "1px solid var(--border)" }}
      >
        <div className="feed">
          {shown.map((e) => {
            const meta = LEVEL_META[e.level];
            const Icon = meta.icon;
            return (
              <div className="feed-line" key={e.id} style={{ alignItems: "baseline" }}>
                <span className="feed-time tnum">{e.time}</span>
                <span className={`text-${meta.cls}`} style={{ display: "inline-flex", alignItems: "center" }}>
                  <Icon size={12} />
                </span>
                <span className="feed-tag">[{e.agent}]</span>
                <span className={`text-${meta.cls}`} style={{ minWidth: 0 }}>{e.message}</span>
              </div>
            );
          })}
          {shown.length === 0 && (
            <div className="text-faint" style={{ padding: "8px 0" }}>No {active} events.</div>
          )}
        </div>
      </div>
    </div>
  );
}
