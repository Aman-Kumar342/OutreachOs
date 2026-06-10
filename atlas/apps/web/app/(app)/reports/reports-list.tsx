"use client";
import * as React from "react";
import { apiFetch } from "@/lib/api";

interface Report {
  id: string;
  kind: string;
  title: string;
  summary: string | null;
  body: Record<string, any>;
  createdAt: string;
}

const KINDS = [
  { key: "", label: "All" },
  { key: "daily", label: "Daily" },
  { key: "weekly", label: "Weekly" },
  { key: "opportunity", label: "Opportunity" },
  { key: "competitor", label: "Competitor" },
  { key: "market_gap", label: "Market Gap" },
  { key: "industry", label: "Industry" },
];

/** Strip any HTML tags and render light markdown (headings, bullets, bold) as clean React. */
function RichText({ text }: { text: string }) {
  const clean = (text ?? "")
    .replace(/<\s*script[\s\S]*?<\s*\/\s*script\s*>/gi, "")
    .replace(/<[^>]+>/g, "") // drop HTML tags plain text
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");

  const lines = clean.split(/\r?\n/);
  const out: React.ReactNode[] = [];
  let bullets: string[] = [];
  const flush = (key: number) => {
    if (bullets.length) {
      out.push(
        <ul key={`ul-${key}`} className="ml-4 list-disc space-y-1 text-sm text-muted-foreground">
          {bullets.map((b, i) => <li key={i}>{inline(b)}</li>)}
        </ul>,
      );
      bullets = [];
    }
  };
  lines.forEach((raw, i) => {
    const line = raw.trim();
    if (!line) { flush(i); return; }
    if (/^#{1,3}\s/.test(line)) {
      flush(i);
      out.push(<h3 key={i} className="mt-4 text-sm font-semibold">{line.replace(/^#{1,3}\s/, "")}</h3>);
    } else if (/^[-*]\s/.test(line)) {
      bullets.push(line.replace(/^[-*]\s/, ""));
    } else {
      flush(i);
      out.push(<p key={i} className="text-sm text-muted-foreground">{inline(line)}</p>);
    }
  });
  flush(lines.length);
  return <div className="space-y-2">{out}</div>;
}

/** Render **bold** segments. */
function inline(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((p, i) =>
    /^\*\*[^*]+\*\*$/.test(p) ? <strong key={i} className="text-foreground">{p.slice(2, -2)}</strong> : <span key={i}>{p}</span>,
  );
}

function ReportBody({ report }: { report: Report }) {
  const b = report.body ?? {};

  // Newsletter-style report.
  if (b.sections || b.body) {
    return (
      <div className="space-y-5">
        {b.body && <RichText text={String(b.body)} />}
        {Array.isArray(b.sections) && b.sections.map((s: any, i: number) => (
          <section key={i} className="rounded-lg border border-border bg-muted/20 p-4">
            <h3 className="text-sm font-semibold">{s.title}</h3>
            {s.tier && <span className="mt-1 inline-block rounded bg-muted px-1.5 py-0.5 text-[10px] uppercase">Tier {s.tier}</span>}
            {s.content && <div className="mt-2"><RichText text={String(s.content)} /></div>}
          </section>
        ))}
      </div>
    );
  }

  // Market-research style report.
  if (b.signals || b.emergingTech || b.industryMovements || b.agencyAngles) {
    return (
      <div className="space-y-5">
        {Array.isArray(b.signals) && b.signals.length > 0 && (
          <section>
            <h3 className="text-sm font-semibold">Signals</h3>
            <div className="mt-2 space-y-2">
              {b.signals.map((s: any, i: number) => (
                <div key={i} className="rounded-lg border border-border bg-muted/20 p-3">
                  <div className="flex items-center gap-2">
                    {s.tier && <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] uppercase">Tier {s.tier}</span>}
                    <span className="text-sm font-medium">{s.title}</span>
                  </div>
                  {s.description && <p className="mt-1 text-sm text-muted-foreground">{s.description}</p>}
                  {s.source && <p className="mt-1 text-[11px] text-muted-foreground">Source: {s.source}</p>}
                </div>
              ))}
            </div>
          </section>
        )}
        {Array.isArray(b.emergingTech) && b.emergingTech.length > 0 && (
          <section>
            <h3 className="text-sm font-semibold">Emerging tech</h3>
            <ul className="mt-2 ml-4 list-disc space-y-1 text-sm text-muted-foreground">
              {b.emergingTech.map((t: string, i: number) => <li key={i}>{t}</li>)}
            </ul>
          </section>
        )}
        {Array.isArray(b.industryMovements) && b.industryMovements.length > 0 && (
          <section>
            <h3 className="text-sm font-semibold">Industry movements</h3>
            <ul className="mt-2 ml-4 list-disc space-y-1 text-sm text-muted-foreground">
              {b.industryMovements.map((t: string, i: number) => <li key={i}>{t}</li>)}
            </ul>
          </section>
        )}
        {Array.isArray(b.agencyAngles) && b.agencyAngles.length > 0 && (
          <section>
            <h3 className="text-sm font-semibold">Angles for us</h3>
            <div className="mt-2 space-y-2">
              {b.agencyAngles.map((a: any, i: number) => (
                <div key={i} className="rounded-lg border border-border bg-muted/20 p-3 text-sm">
                  <div className="font-medium">{a.title ?? a.angle ?? `Angle ${i + 1}`}</div>
                  {a.description && <p className="mt-1 text-muted-foreground">{a.description}</p>}
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    );
  }

  // Fallback: any string field, rendered as clean text.
  const textField = typeof b === "string" ? b : (b.text || b.content || b.html);
  if (textField) return <RichText text={String(textField)} />;
  return <p className="text-sm text-muted-foreground">No additional detail.</p>;
}

export function ReportsList() {
  const [reports, setReports] = React.useState<Report[]>([]);
  const [kind, setKind] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [selected, setSelected] = React.useState<Report | null>(null);
  const [generating, setGenerating] = React.useState(false);
  const [genMsg, setGenMsg] = React.useState<string | null>(null);

  async function load() {
    setLoading(true);
    try {
      const q = kind ? `?kind=${kind}` : "";
      const res = await apiFetch(`/api/v1/reports${q}`);
      const body = await res.json();
      setReports(body.data ?? []);
    } finally {
      setLoading(false);
    }
  }

  React.useEffect(() => { load(); /* eslint-disable-next-line */ }, [kind]);

  async function countAll(): Promise<number> {
    const r = await apiFetch("/api/v1/reports");
    return ((await r.json()).data ?? []).length;
  }

  async function generate(type: "market-research" | "newsletter") {
    setGenerating(true);
    setGenMsg(`Generating ${type === "market-research" ? "market research" : "a newsletter"}… (~30-60s)`);
    try {
      const before = await countAll();
      const res = await apiFetch(`/api/v1/reports/${type}`, { method: "POST", body: "{}" });
      if (!res.ok) { setGenMsg("Couldn't start — make sure the NVIDIA AI connector is set in Settings."); return; }
      // Poll for the new report to land (runs on the AI worker, ~30-60s).
      for (let i = 0; i < 24; i++) {
        await new Promise((r) => setTimeout(r, 5000));
        if ((await countAll()) > before) { await load(); setGenMsg("Report ready."); return; }
      }
      setGenMsg("Still generating — it'll appear shortly (the free AI tier can be slow). This list refreshes when you revisit.");
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-xs text-muted-foreground">Filter:</span>
        {KINDS.map((k) => (
          <button
            key={k.key}
            onClick={() => { setKind(k.key); setSelected(null); }}
            className={`rounded-md border px-2.5 py-1 text-xs transition-colors ${
              kind === k.key ? "border-foreground/40 bg-foreground/10" : "border-border text-muted-foreground hover:border-foreground/30"
            }`}
          >
            {k.label}
          </button>
        ))}
        <div className="ml-auto flex gap-2">
          <button
            onClick={() => generate("market-research")}
            disabled={generating}
            className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
          >
            {generating ? "Generating..." : "Run market research"}
          </button>
          <button
            onClick={() => generate("newsletter")}
            disabled={generating}
            className="rounded-md border border-border px-3 py-1.5 text-xs hover:bg-muted disabled:opacity-50"
          >
            Generate newsletter
          </button>
        </div>
      </div>

      {genMsg && (
        <p className="rounded-md border border-border bg-card px-3 py-2 text-xs text-muted-foreground">{genMsg}</p>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-muted-foreground">Loading reports...</div>
      ) : selected ? (
        <div className="space-y-4">
          <button onClick={() => setSelected(null)} className="text-xs text-muted-foreground hover:underline">
            Back to list
          </button>
          <div className="rounded-xl border border-border bg-card p-6">
            <div className="flex items-center gap-2">
              <span className="rounded bg-muted px-2 py-0.5 text-[10px] uppercase">{selected.kind}</span>
              <span className="text-xs text-muted-foreground">{new Date(selected.createdAt).toLocaleString()}</span>
            </div>
            <h2 className="mt-3 text-xl font-semibold">{selected.title}</h2>
            {selected.summary && <p className="mt-2 text-sm text-muted-foreground">{selected.summary}</p>}
            <div className="mt-5 border-t border-border pt-5">
              <ReportBody report={selected} />
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {reports.length === 0 && (
            <div className="py-12 text-center text-sm text-muted-foreground">
              No reports yet. Click "Run market research" to generate one.
            </div>
          )}
          {reports.map((r) => (
            <div
              key={r.id}
              onClick={() => setSelected(r)}
              className="cursor-pointer rounded-xl border border-border bg-card p-4 transition-colors hover:border-foreground/20"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="rounded bg-muted px-2 py-0.5 text-[10px] uppercase">{r.kind}</span>
                  <span className="font-medium">{r.title}</span>
                </div>
                <span className="text-xs text-muted-foreground">{new Date(r.createdAt).toLocaleDateString()}</span>
              </div>
              {r.summary && <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{r.summary}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
