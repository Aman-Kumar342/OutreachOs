"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Save, Loader2, Clock, Ban } from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import type { OutreachPolicy } from "@/lib/atlas/client";

const DAYS = [
  { v: 1, label: "Mon" }, { v: 2, label: "Tue" }, { v: 3, label: "Wed" },
  { v: 4, label: "Thu" }, { v: 5, label: "Fri" }, { v: 6, label: "Sat" }, { v: 7, label: "Sun" },
];

const TIMEZONES = [
  "America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles",
  "Europe/London", "Europe/Berlin", "Asia/Kolkata", "Asia/Singapore", "Australia/Sydney", "UTC",
];

export function PolicyEditor({ initial, disabled }: { initial: OutreachPolicy; disabled: boolean }) {
  const router = useRouter();
  const { toast } = useToast();
  const [w, setW] = useState(initial.sendingWindow);
  const [g, setG] = useState(initial.bounceGuard);
  const [busy, setBusy] = useState(false);

  function toggleDay(d: number) {
    setW((prev) => ({ ...prev, days: prev.days.includes(d) ? prev.days.filter((x) => x !== d) : [...prev.days, d].sort() }));
  }

  async function save() {
    if (busy || disabled) return;
    if (w.startHour >= w.endHour) { toast("Window start must be before end", "error"); return; }
    setBusy(true);
    try {
      const r = await fetch("/api/atlas/sending-policy", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sendingWindow: w, bounceGuard: g }),
      }).then((x) => x.json());
      if (r.ok) { toast("Guardrails saved", "success"); router.refresh(); }
      else toast(r.error ?? "Failed to save", "error");
    } catch (e) { toast((e as Error).message, "error"); }
    finally { setBusy(false); }
  }

  return (
    <div className="stack" style={{ gap: 20 }}>
      {/* Sending window */}
      <section className="stack" style={{ gap: 10 }}>
        <div className="row gap-8" style={{ alignItems: "center" }}>
          <Clock size={15} style={{ color: "var(--accent-strong)" }} />
          <span className="eyebrow">Sending window</span>
          <label className="row gap-6 fs-12" style={{ marginLeft: "auto", cursor: "pointer" }}>
            <input type="checkbox" checked={w.enabled} disabled={disabled} onChange={(e) => setW({ ...w, enabled: e.target.checked })} />
            {w.enabled ? "Enabled" : "Disabled"}
          </label>
        </div>
        <div className="fs-12 text-muted">Only send during these days/hours (in the chosen timezone). Outside the window, sends defer to the next open slot.</div>
        <div className="row gap-6" style={{ flexWrap: "wrap", opacity: w.enabled ? 1 : 0.5 }}>
          {DAYS.map((d) => (
            <button key={d.v} className={`btn btn-sm ${w.days.includes(d.v) ? "btn-accent" : "btn-ghost"}`} disabled={disabled || !w.enabled} onClick={() => toggleDay(d.v)}>
              {d.label}
            </button>
          ))}
        </div>
        <div className="row gap-10" style={{ flexWrap: "wrap", alignItems: "center", opacity: w.enabled ? 1 : 0.5 }}>
          <label className="row gap-6 fs-12">From
            <select className="input" style={{ width: 90 }} value={w.startHour} disabled={disabled || !w.enabled} onChange={(e) => setW({ ...w, startHour: Number(e.target.value) })}>
              {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{String(h).padStart(2, "0")}:00</option>)}
            </select>
          </label>
          <label className="row gap-6 fs-12">to
            <select className="input" style={{ width: 90 }} value={w.endHour} disabled={disabled || !w.enabled} onChange={(e) => setW({ ...w, endHour: Number(e.target.value) })}>
              {Array.from({ length: 25 }, (_, h) => <option key={h} value={h}>{String(h).padStart(2, "0")}:00</option>)}
            </select>
          </label>
          <label className="row gap-6 fs-12">TZ
            <select className="input" style={{ width: 180 }} value={w.timezone} disabled={disabled || !w.enabled} onChange={(e) => setW({ ...w, timezone: e.target.value })}>
              {TIMEZONES.map((tz) => <option key={tz} value={tz}>{tz}</option>)}
            </select>
          </label>
        </div>
      </section>

      <div style={{ height: 1, background: "var(--border)" }} />

      {/* Bounce guard */}
      <section className="stack" style={{ gap: 10 }}>
        <div className="row gap-8" style={{ alignItems: "center" }}>
          <Ban size={15} style={{ color: "var(--accent-strong)" }} />
          <span className="eyebrow">Bounce circuit-breaker</span>
          <label className="row gap-6 fs-12" style={{ marginLeft: "auto", cursor: "pointer" }}>
            <input type="checkbox" checked={g.enabled} disabled={disabled} onChange={(e) => setG({ ...g, enabled: e.target.checked })} />
            {g.enabled ? "Armed" : "Disabled"}
          </label>
        </div>
        <div className="fs-12 text-muted">If the bounce rate over the lookback window exceeds the limit (with enough sample), pause sending to protect domain reputation.</div>
        <div className="row gap-10" style={{ flexWrap: "wrap", alignItems: "center", opacity: g.enabled ? 1 : 0.5 }}>
          <label className="row gap-6 fs-12">Max bounce %
            <input type="number" className="input" style={{ width: 80 }} min={1} max={100} value={Math.round(g.maxBounceRate * 100)} disabled={disabled || !g.enabled} onChange={(e) => setG({ ...g, maxBounceRate: Math.max(1, Math.min(100, Number(e.target.value))) / 100 })} />
          </label>
          <label className="row gap-6 fs-12">Min sample
            <input type="number" className="input" style={{ width: 80 }} min={1} value={g.minSample} disabled={disabled || !g.enabled} onChange={(e) => setG({ ...g, minSample: Math.max(1, Number(e.target.value)) })} />
          </label>
          <label className="row gap-6 fs-12">Lookback (h)
            <input type="number" className="input" style={{ width: 80 }} min={1} value={g.windowHours} disabled={disabled || !g.enabled} onChange={(e) => setG({ ...g, windowHours: Math.max(1, Number(e.target.value)) })} />
          </label>
          <label className="row gap-6 fs-12" style={{ cursor: "pointer" }}>
            <input type="checkbox" checked={g.pauseOnBreach} disabled={disabled || !g.enabled} onChange={(e) => setG({ ...g, pauseOnBreach: e.target.checked })} />
            Auto-pause mailboxes on breach
          </label>
        </div>
      </section>

      <div className="row" style={{ justifyContent: "flex-end" }}>
        <button className="btn btn-accent" disabled={disabled || busy} onClick={save}>
          {busy ? <Loader2 size={14} className="spin" /> : <Save size={14} />} Save guardrails
        </button>
      </div>
    </div>
  );
}
