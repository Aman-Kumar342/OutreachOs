"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Save, Loader2, Clock, TrendingUp, Ban } from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import type { LinkedinPolicy } from "@/lib/atlas/client";

const DAYS = [
  { v: 1, label: "Mon" }, { v: 2, label: "Tue" }, { v: 3, label: "Wed" },
  { v: 4, label: "Thu" }, { v: 5, label: "Fri" }, { v: 6, label: "Sat" }, { v: 7, label: "Sun" },
];
const TIMEZONES = [
  "America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles",
  "Europe/London", "Europe/Berlin", "Asia/Kolkata", "Asia/Singapore", "Australia/Sydney", "UTC",
];

function Num({ label, value, on, min = 0, max = 9999 }: { label: string; value: number; on: (n: number) => void; min?: number; max?: number }) {
  return (
    <label className="row gap-6 fs-12">{label}
      <input type="number" className="input" style={{ width: 78 }} min={min} max={max} value={value} onChange={(e) => on(Math.max(min, Math.min(max, Number(e.target.value) || 0)))} />
    </label>
  );
}

export function LinkedinPolicyEditor({ initial, disabled }: { initial: LinkedinPolicy; disabled: boolean }) {
  const router = useRouter();
  const { toast } = useToast();
  const [w, setW] = useState(initial.window);
  const [wu, setWu] = useState(initial.warmup);
  const [j, setJ] = useState(initial.jitter);
  const [b, setB] = useState(initial.breaker);
  const [busy, setBusy] = useState(false);

  function toggleDay(d: number) {
    setW((p) => ({ ...p, days: p.days.includes(d) ? p.days.filter((x) => x !== d) : [...p.days, d].sort() }));
  }

  async function save() {
    if (busy || disabled) return;
    if (w.startHour >= w.endHour) { toast("Window start must be before end", "error"); return; }
    setBusy(true);
    try {
      const r = await fetch("/api/atlas/linkedin/policy", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ window: w, warmup: wu, jitter: j, breaker: b }),
      }).then((x) => x.json());
      if (r.ok) { toast("Guardrails saved", "success"); router.refresh(); }
      else toast(r.error ?? "Failed to save", "error");
    } catch (e) { toast((e as Error).message, "error"); }
    finally { setBusy(false); }
  }

  return (
    <div className="stack" style={{ gap: 20 }}>
      {/* Window */}
      <section className="stack" style={{ gap: 10 }}>
        <div className="row gap-8" style={{ alignItems: "center" }}>
          <Clock size={15} style={{ color: "var(--accent-strong)" }} /><span className="eyebrow">Active-hours window</span>
          <label className="row gap-6 fs-12" style={{ marginLeft: "auto", cursor: "pointer" }}>
            <input type="checkbox" checked={w.enabled} disabled={disabled} onChange={(e) => setW({ ...w, enabled: e.target.checked })} /> {w.enabled ? "On" : "Off"}
          </label>
        </div>
        <div className="row gap-6" style={{ flexWrap: "wrap", opacity: w.enabled ? 1 : 0.5 }}>
          {DAYS.map((d) => (
            <button key={d.v} className={`btn btn-sm ${w.days.includes(d.v) ? "btn-accent" : "btn-ghost"}`} disabled={disabled || !w.enabled} onClick={() => toggleDay(d.v)}>{d.label}</button>
          ))}
        </div>
        <div className="row gap-10" style={{ flexWrap: "wrap", alignItems: "center", opacity: w.enabled ? 1 : 0.5 }}>
          <label className="row gap-6 fs-12">From
            <select className="input" style={{ width: 88 }} value={w.startHour} disabled={disabled || !w.enabled} onChange={(e) => setW({ ...w, startHour: Number(e.target.value) })}>
              {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{String(h).padStart(2, "0")}:00</option>)}
            </select>
          </label>
          <label className="row gap-6 fs-12">to
            <select className="input" style={{ width: 88 }} value={w.endHour} disabled={disabled || !w.enabled} onChange={(e) => setW({ ...w, endHour: Number(e.target.value) })}>
              {Array.from({ length: 25 }, (_, h) => <option key={h} value={h}>{String(h).padStart(2, "0")}:00</option>)}
            </select>
          </label>
          <label className="row gap-6 fs-12">TZ
            <select className="input" style={{ width: 170 }} value={w.timezone} disabled={disabled || !w.enabled} onChange={(e) => setW({ ...w, timezone: e.target.value })}>
              {TIMEZONES.map((tz) => <option key={tz} value={tz}>{tz}</option>)}
            </select>
          </label>
        </div>
      </section>

      <div style={{ height: 1, background: "var(--border)" }} />

      {/* Warm-up + caps */}
      <section className="stack" style={{ gap: 10 }}>
        <div className="row gap-8" style={{ alignItems: "center" }}>
          <TrendingUp size={15} style={{ color: "var(--accent-strong)" }} /><span className="eyebrow">Warm-up ramp (day-0 daily caps → grow to ceiling)</span>
          <label className="row gap-6 fs-12" style={{ marginLeft: "auto", cursor: "pointer" }}>
            <input type="checkbox" checked={wu.enabled} disabled={disabled} onChange={(e) => setWu({ ...wu, enabled: e.target.checked })} /> {wu.enabled ? "On" : "Off"}
          </label>
        </div>
        <div className="row gap-10" style={{ flexWrap: "wrap", opacity: wu.enabled ? 1 : 0.5 }}>
          <Num label="Connects" value={wu.startConnects} on={(n) => setWu({ ...wu, startConnects: n })} max={100} />
          <Num label="Messages" value={wu.startMessages} on={(n) => setWu({ ...wu, startMessages: n })} max={100} />
          <Num label="Views" value={wu.startViews} on={(n) => setWu({ ...wu, startViews: n })} max={500} />
          <Num label="Ramp / day" value={wu.rampPerDay} on={(n) => setWu({ ...wu, rampPerDay: n })} max={50} />
        </div>
      </section>

      <div style={{ height: 1, background: "var(--border)" }} />

      {/* Spacing */}
      <section className="stack" style={{ gap: 10 }}>
        <div className="row gap-8" style={{ alignItems: "center" }}>
          <Clock size={15} style={{ color: "var(--accent-strong)" }} /><span className="eyebrow">Jittered spacing (seconds between actions)</span>
        </div>
        <div className="row gap-10" style={{ flexWrap: "wrap" }}>
          <Num label="Write min" value={j.minGapSeconds} on={(n) => setJ({ ...j, minGapSeconds: n })} max={86400} />
          <Num label="Write max" value={j.maxGapSeconds} on={(n) => setJ({ ...j, maxGapSeconds: n })} max={86400} />
          <Num label="Read min" value={j.readMinGapSeconds} on={(n) => setJ({ ...j, readMinGapSeconds: n })} max={3600} />
          <Num label="Read max" value={j.readMaxGapSeconds} on={(n) => setJ({ ...j, readMaxGapSeconds: n })} max={3600} />
        </div>
      </section>

      <div style={{ height: 1, background: "var(--border)" }} />

      {/* Breaker */}
      <section className="stack" style={{ gap: 10 }}>
        <div className="row gap-8" style={{ alignItems: "center" }}>
          <Ban size={15} style={{ color: "var(--accent-strong)" }} /><span className="eyebrow">Circuit-breaker</span>
        </div>
        <div className="stack" style={{ gap: 6 }}>
          <label className="row gap-6 fs-12" style={{ cursor: "pointer" }}>
            <input type="checkbox" checked={b.pauseOnConnectionLimit} disabled={disabled} onChange={(e) => setB({ ...b, pauseOnConnectionLimit: e.target.checked })} /> Pause the account on a connection-limit error
          </label>
          <label className="row gap-6 fs-12" style={{ cursor: "pointer" }}>
            <input type="checkbox" checked={b.pauseOnAuthError} disabled={disabled} onChange={(e) => setB({ ...b, pauseOnAuthError: e.target.checked })} /> Pause on an auth / checkpoint challenge (needs a human)
          </label>
          <label className="row gap-6 fs-12" style={{ cursor: "pointer" }}>
            <input type="checkbox" checked={b.autoResumeRateLimitNextDay} disabled={disabled} onChange={(e) => setB({ ...b, autoResumeRateLimitNextDay: e.target.checked })} /> Auto-resume rate-limit pauses on the next-day reset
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
