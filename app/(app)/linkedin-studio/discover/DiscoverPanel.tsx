"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search, Loader2, CheckCircle2, AlertTriangle, Users } from "lucide-react";
import { useToast } from "@/components/ui/Toast";

type Person = { person: string | null; title: string | null; company: string | null; location: string | null; handle: string | null; url: string | null };
type Result = { added?: number; total?: number; query?: string; skipped?: string; found?: number; people?: Person[] };

export function DiscoverPanel({ disabled, reason }: { disabled: boolean; reason?: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const [niche, setNiche] = useState("");
  const [titles, setTitles] = useState("");
  const [location, setLocation] = useState("");
  const [network, setNetwork] = useState<"" | "first" | "second" | "third">("");
  const [limit, setLimit] = useState(8);
  const [pages, setPages] = useState(1);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  async function run() {
    if (busy || disabled) return;
    if (!niche.trim()) { toast("Enter a niche to search for", "error"); return; }
    setBusy(true); setResult(null);
    try {
      const payload = {
        niche: niche.trim(),
        titles: titles.trim() ? titles.split(",").map((s) => s.trim()).filter(Boolean) : undefined,
        location: location.trim() || undefined,
        network: network || undefined,
        enrichLimit: limit,
        maxPages: pages,
      };
      const r = await fetch("/api/atlas/linkedin/scout", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
      }).then((x) => x.json());
      if (r.ok) {
        const d: Result = r.result?.data ?? r.result ?? {};
        setResult(d);
        if (d.skipped) toast(`Skipped: ${d.skipped}`, "error");
        else if (d.found) { toast(`Found ${d.found} ${d.found === 1 ? "person" : "people"}`, "success"); router.refresh(); }
        else toast("No results — account is search-throttled", "error");
      } else { toast(r.error ?? "Discovery failed", "error"); }
    } catch (e) { toast((e as Error).message, "error"); }
    finally { setBusy(false); }
  }

  return (
    <div className="stack" style={{ gap: 16, opacity: disabled ? 0.6 : 1 }}>
      {disabled && (
        <div className="row gap-8 fs-12" style={{ color: "var(--muted)" }}>
          <AlertTriangle size={13} style={{ color: "var(--amber)" }} /> {reason ?? "Session not ready"} — set up the session in Accounts first.
        </div>
      )}

      <div className="stack" style={{ gap: 10 }}>
        <label className="stack" style={{ gap: 4 }}>
          <span className="eyebrow">Niche / keywords <span style={{ color: "var(--red)" }}>*</span></span>
          <input className="input" placeholder="e.g. B2B SaaS founder, fintech, devtools" value={niche} disabled={disabled} onChange={(e) => setNiche(e.target.value)} />
        </label>
        <div className="row gap-10" style={{ flexWrap: "wrap" }}>
          <label className="stack" style={{ gap: 4, flex: "1 1 240px" }}>
            <span className="eyebrow">Titles (comma-separated)</span>
            <input className="input" placeholder="Founder, CEO, VP Engineering" value={titles} disabled={disabled} onChange={(e) => setTitles(e.target.value)} />
          </label>
          <label className="stack" style={{ gap: 4, flex: "1 1 180px" }}>
            <span className="eyebrow">Location</span>
            <input className="input" placeholder="United States" value={location} disabled={disabled} onChange={(e) => setLocation(e.target.value)} />
          </label>
        </div>
        <div className="row gap-10" style={{ flexWrap: "wrap", alignItems: "flex-end" }}>
          <label className="stack" style={{ gap: 4 }}>
            <span className="eyebrow">Network</span>
            <select className="input" style={{ width: 130 }} value={network} disabled={disabled} onChange={(e) => setNetwork(e.target.value as any)}>
              <option value="">Any</option>
              <option value="first">1st</option>
              <option value="second">2nd</option>
              <option value="third">3rd+</option>
            </select>
          </label>
          <label className="row gap-6 fs-12">Profiles to enrich
            <input type="number" className="input" style={{ width: 64 }} min={1} max={25} value={limit} disabled={disabled} onChange={(e) => setLimit(Math.max(1, Math.min(25, Number(e.target.value) || 1)))} />
          </label>
          <label className="row gap-6 fs-12">Pages
            <input type="number" className="input" style={{ width: 56 }} min={1} max={5} value={pages} disabled={disabled} onChange={(e) => setPages(Math.max(1, Math.min(5, Number(e.target.value) || 1)))} />
          </label>
          <button className="btn btn-accent" style={{ marginLeft: "auto" }} disabled={disabled || busy} onClick={run}>
            {busy ? <Loader2 size={14} className="spin" /> : <Search size={14} />} Run discovery
          </button>
        </div>
      </div>

      {busy && (
        <div className="row gap-8 fs-12" style={{ color: "var(--muted)" }}>
          <Loader2 size={13} className="spin" /> Searching LinkedIn + enriching profiles — runs live and paced by the guardrail, ~1–2 min. Leave this open.
        </div>
      )}

      {result && !busy && (
        <div className="stack" style={{ gap: 10 }}>
          <div className="card" style={{ padding: "12px 14px", borderLeft: `3px solid ${result.skipped || !result.found ? "var(--amber)" : "var(--positive)"}` }}>
            {result.skipped ? (
              <div className="row gap-8 fs-13"><AlertTriangle size={14} style={{ color: "var(--amber)" }} /> Skipped: <span className="fw-600">{result.skipped}</span></div>
            ) : (
              <div className="stack" style={{ gap: 4 }}>
                <div className="row gap-8 fs-13">
                  {result.found ? <CheckCircle2 size={14} style={{ color: "var(--positive)" }} /> : <AlertTriangle size={14} style={{ color: "var(--amber)" }} />}
                  Found <span className="fw-600">{result.found ?? result.people?.length ?? 0}</span> {(result.found ?? 0) === 1 ? "person" : "people"} · enriched <span className="fw-600">{result.added ?? 0}</span> into the pool
                  {result.query ? <span className="cell-sub">· “{result.query}”</span> : null}
                </div>
                {!result.found && (
                  <div className="fs-12 text-muted">Nothing came back — a fresh LinkedIn account is search-throttled (it eases as the account warms up). Try a broader niche, and space searches out.</div>
                )}
                {(result.added ?? 0) > 0 && (
                  <div className="fs-12 text-muted">Saved to your <span className="fw-600">Discovered people</span> list below ↓ — send any of them to outreach from there.</div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <div className="row gap-8 fs-11" style={{ color: "var(--muted)", borderTop: "1px solid var(--border)", paddingTop: 10 }}>
        <Users size={12} />
        Found people flow into the shared qualifier and surface under <a href="/leads/qualified">Leads → Qualified</a> as Tier A/B/C — then start their outreach from the <a href="/linkedin-studio/outreach">Outreach</a> tab.
        New accounts hit LinkedIn’s search throttle fast — keep runs small until the account warms up.
      </div>
    </div>
  );
}
