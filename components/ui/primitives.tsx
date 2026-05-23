import type { ReactNode, CSSProperties } from "react";
import { ArrowUp, ArrowDown, Minus } from "lucide-react";
import type { Direction, PillVariant } from "@/lib/db/types";

/* ---------- Page header ---------- */
export function PageHeader({ title, desc, actions }: { title: string; desc?: string; actions?: ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <h2 className="page-title">{title}</h2>
        {desc && <p className="page-desc">{desc}</p>}
      </div>
      {actions && <div className="row gap-8">{actions}</div>}
    </div>
  );
}

/* ---------- Card ---------- */
export function Card({ children, className = "", hover = false, style }: { children: ReactNode; className?: string; hover?: boolean; style?: CSSProperties }) {
  return <div className={`card${hover ? " card-hover" : ""} ${className}`} style={style}>{children}</div>;
}

export function CardHead({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) {
  return (
    <div className="card-head">
      <div>
        <div className="card-title">{title}</div>
        {sub && <div className="card-sub">{sub}</div>}
      </div>
      {right}
    </div>
  );
}

/* ---------- Stat card ---------- */
export function StatCard({
  label, value, meta, icon, delta, accent = false
}: {
  label: string; value: string; meta?: string; icon?: ReactNode;
  delta?: { value: string; direction: Direction }; accent?: boolean;
}) {
  return (
    <div className="card stat-card fade-up">
      <div className="row-between">
        <span className="stat-label">
          {icon && <span className={`stat-ico${accent ? " accent" : ""}`}>{icon}</span>}
          {label}
        </span>
        {delta && <TrendText value={delta.value} direction={delta.direction} />}
      </div>
      <div className="stat-value">{value}</div>
      {meta && <div className="stat-meta">{meta}</div>}
    </div>
  );
}

/* ---------- Pill ---------- */
export function Pill({ variant = "muted", children }: { variant?: PillVariant; children: ReactNode }) {
  return <span className={`pill pill-${variant}`}>{children}</span>;
}

/* ---------- Status dot ---------- */
export function StatusDot({ status, pulse = false }: { status: string; pulse?: boolean }) {
  const map: Record<string, string> = { live: "dot-live", queued: "dot-queued", review: "dot-review", draft: "dot-draft" };
  return <span className={`dot ${map[status] ?? "dot-draft"}${pulse && status === "live" ? " dot-pulse" : ""}`} />;
}

/* ---------- Trend text ---------- */
export function TrendText({ value, direction }: { value: string; direction: Direction }) {
  const Icon = direction === "up" ? ArrowUp : direction === "down" ? ArrowDown : Minus;
  return (
    <span className={`trend ${direction}`}>
      <Icon size={13} />
      {value}
    </span>
  );
}

/* ---------- Progress ---------- */
export function ProgressBar({ value, emerald = false }: { value: number; emerald?: boolean }) {
  return (
    <div className="progress">
      <div className={`progress-fill${emerald ? " progress-emerald" : ""}`} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}

/* ---------- Score bar (table cell) ---------- */
export function ScoreBar({ score }: { score: number }) {
  return (
    <div className="score">
      <span className="score-val">{score}</span>
      <span className="score-track"><span className="score-fill" style={{ width: `${score}%` }} /></span>
    </div>
  );
}

/* ---------- Segmented meter ---------- */
export function SegMeter({ used, total }: { used: number; total: number }) {
  return (
    <div className="seg">
      {Array.from({ length: total }).map((_, i) => (
        <span key={i} className={`seg-cell${i < used ? " on" : ""}`} />
      ))}
    </div>
  );
}

/* ---------- Sparkline ---------- */
export function Sparkline({ data, width = 120, height = 36 }: { data: number[]; width?: number; height?: number }) {
  if (!data.length) return null;
  const min = Math.min(...data), max = Math.max(...data);
  const span = max - min || 1;
  const step = width / (data.length - 1 || 1);
  const pts = data.map((d, i) => [i * step, height - ((d - min) / span) * (height - 4) - 2]);
  const line = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
  const area = `${line} L${width},${height} L0,${height} Z`;
  return (
    <svg className="spark" width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <path className="spark-area" d={area} />
      <path className="spark-line" d={line} />
    </svg>
  );
}

/* ---------- Empty state ---------- */
export function EmptyState({ icon, label }: { icon?: ReactNode; label: string }) {
  return <div className="empty">{icon}<div>{label}</div></div>;
}
