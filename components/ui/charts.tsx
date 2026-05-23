import type { ReactNode } from "react";

/* Shared, server-safe SVG chart primitives for the creative product suite.
   All colors pull from globals.css CSS variables to stay on-theme. */

/* ---------- Vertical bar chart ---------- */
export function BarChart({
  data, height = 150, color = "var(--accent)", max,
}: { data: { label: string; value: number }[]; height?: number; color?: string; max?: number }) {
  const peak = max ?? Math.max(...data.map((d) => d.value), 1);
  return (
    <div className="bars" style={{ height }}>
      {data.map((d, i) => (
        <div key={i} className="bars-col">
          <div className="bars-track">
            <div
              className="bars-fill"
              style={{ height: `${(d.value / peak) * 100}%`, background: color }}
              title={`${d.label}: ${d.value}`}
            />
          </div>
          <span className="bars-label">{d.label}</span>
        </div>
      ))}
    </div>
  );
}

/* ---------- Horizontal labeled bars ---------- */
export function HBars({
  data,
}: { data: { label: string; value: number; display?: string; color?: string }[] }) {
  const peak = Math.max(...data.map((d) => d.value), 1);
  return (
    <div className="hbars">
      {data.map((d, i) => (
        <div key={i} className="hbar-row">
          <span className="hbar-label">{d.label}</span>
          <div className="hbar-track">
            <div className="hbar-fill" style={{ width: `${(d.value / peak) * 100}%`, background: d.color ?? "var(--accent)" }} />
          </div>
          <span className="hbar-val mono">{d.display ?? d.value}</span>
        </div>
      ))}
    </div>
  );
}

/* ---------- Donut / ring chart ---------- */
export function Donut({
  segments, size = 132, thickness = 16, center,
}: { segments: { value: number; color: string }[]; size?: number; thickness?: number; center?: ReactNode }) {
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  const total = segments.reduce((s, x) => s + x.value, 0) || 1;
  let offset = 0;
  return (
    <div className="donut" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-3)" strokeWidth={thickness} />
        {segments.map((s, i) => {
          const len = (s.value / total) * c;
          const el = (
            <circle
              key={i} cx={size / 2} cy={size / 2} r={r} fill="none"
              stroke={s.color} strokeWidth={thickness} strokeLinecap="butt"
              strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-offset}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
            />
          );
          offset += len;
          return el;
        })}
      </svg>
      {center && <div className="donut-center">{center}</div>}
    </div>
  );
}

/* ---------- Line / area chart ---------- */
export function LineChart({
  data, width = 560, height = 150, color = "var(--accent)", area = true,
}: { data: number[]; width?: number; height?: number; color?: string; area?: boolean }) {
  if (data.length < 2) return null;
  const pad = 6;
  const min = Math.min(...data), max = Math.max(...data);
  const span = max - min || 1;
  const step = (width - pad * 2) / (data.length - 1);
  const pts = data.map((d, i) => [pad + i * step, height - pad - ((d - min) / span) * (height - pad * 2)]);
  const line = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
  const fill = `${line} L${width - pad},${height - pad} L${pad},${height - pad} Z`;
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width="100%" height={height} preserveAspectRatio="none" style={{ display: "block" }}>
      {[0.25, 0.5, 0.75].map((g) => (
        <line key={g} x1={pad} x2={width - pad} y1={height * g} y2={height * g} stroke="var(--border)" strokeWidth="1" />
      ))}
      {area && <path d={fill} fill="var(--accent-soft)" />}
      <path d={line} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r="4" fill={color} stroke="#fff" strokeWidth="2" />
    </svg>
  );
}

/* ---------- Retention curve (YouTube) ---------- */
export function RetentionCurve({ data, height = 160 }: { data: { t: number; pct: number }[]; height?: number }) {
  const width = 560, pad = 6;
  const pts = data.map((d) => [pad + (d.t / 100) * (width - pad * 2), height - pad - (d.pct / 100) * (height - pad * 2)]);
  const line = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
  const fill = `${line} L${width - pad},${height - pad} L${pad},${height - pad} Z`;
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width="100%" height={height} preserveAspectRatio="none" style={{ display: "block" }}>
      {[0.25, 0.5, 0.75].map((g) => (
        <line key={g} x1={pad} x2={width - pad} y1={height * g} y2={height * g} stroke="var(--border)" strokeWidth="1" />
      ))}
      <path d={fill} fill="var(--red-soft)" />
      <path d={line} fill="none" stroke="var(--red)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/* ---------- Calendar heatmap ---------- */
export function Heatmap({
  days, columns = 7,
}: { days: { day: number; count: number }[]; columns?: number }) {
  const peak = Math.max(...days.map((d) => d.count), 1);
  const shade = (n: number) => {
    if (n === 0) return "var(--surface-3)";
    const ratio = 0.18 + (n / peak) * 0.82;
    return `rgba(15, 157, 126, ${ratio.toFixed(2)})`;
  };
  return (
    <div className="heatmap" style={{ gridTemplateColumns: `repeat(${columns}, 1fr)` }}>
      {days.map((d) => (
        <div key={d.day} className="heat-cell" style={{ background: shade(d.count) }} title={`Day ${d.day}: ${d.count} posts`}>
          <span className="heat-day">{d.day}</span>
          {d.count > 0 && <span className="heat-count">{d.count}</span>}
        </div>
      ))}
    </div>
  );
}

/* ---------- Funnel chart ---------- */
export function Funnel({ stages }: { stages: { stage: string; count: number; rate: string }[] }) {
  const peak = Math.max(...stages.map((s) => s.count), 1);
  return (
    <div className="funnel">
      {stages.map((s, i) => (
        <div key={i} className="funnel-row">
          <div className="funnel-bar-wrap">
            <div className="funnel-bar" style={{ width: `${(s.count / peak) * 100}%` }}>
              <span className="funnel-stage">{s.stage}</span>
              <span className="funnel-count mono">{s.count.toLocaleString("en-US")}</span>
            </div>
          </div>
          <span className="funnel-rate">{s.rate}</span>
        </div>
      ))}
    </div>
  );
}

/* ---------- Progress ring (single value) ---------- */
export function Ring({ value, size = 64, thickness = 7, color = "var(--accent)" }: { value: number; size?: number; thickness?: number; color?: string }) {
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  const len = (Math.min(100, Math.max(0, value)) / 100) * c;
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-3)" strokeWidth={thickness} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={thickness}
          strokeLinecap="round" strokeDasharray={`${len} ${c - len}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <span className="ring-val mono">{value}</span>
    </div>
  );
}
