"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Send, Loader2, X, ExternalLink, ArrowRight } from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import { Pill } from "@/components/ui/primitives";
import type { LinkedinDiscovery } from "@/lib/atlas/client";

export function DiscoveredList({ discoveries }: { discoveries: LinkedinDiscovery[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [busy, setBusy] = useState<string>("");

  async function promote(handle: string) {
    if (busy) return;
    setBusy(handle + ":p");
    try {
      const r = await fetch("/api/atlas/linkedin/discoveries/promote", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ handle }),
      }).then((x) => x.json());
      const d = r.ok ? (r.result?.data ?? r.result) : null;
      if (r.ok && d?.ok) { toast("Ready for outreach — open the Outreach tab to draft + send", "success"); router.refresh(); }
      else toast(d?.error ?? r.error ?? "Couldn't make actionable", "error");
    } catch (e) { toast((e as Error).message, "error"); }
    finally { setBusy(""); }
  }

  async function dismiss(handle: string) {
    if (busy) return;
    setBusy(handle + ":d");
    try {
      await fetch("/api/atlas/linkedin/discoveries/dismiss", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ handle }),
      });
      router.refresh();
    } catch (e) { toast((e as Error).message, "error"); }
    finally { setBusy(""); }
  }

  if (!discoveries.length) {
    return (
      <div className="text-muted fs-13" style={{ padding: "24px 0", textAlign: "center" }}>
        No people discovered yet. Run a search above — everyone it finds is saved here.
      </div>
    );
  }

  const ell: React.CSSProperties = { maxWidth: 240, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" };

  return (
    <div className="tbl-wrap">
      <table className="tbl">
        <thead>
          <tr><th>Name</th><th>Title</th><th>Company</th><th>From search</th><th>Status</th><th></th></tr>
        </thead>
        <tbody>
          {discoveries.map((d) => (
            <tr key={d.handle}>
              <td className="fs-13 fw-600">
                <a href={d.url ?? `https://www.linkedin.com/in/${d.handle}`} target="_blank" rel="noreferrer">{d.person ?? d.handle} <ExternalLink size={9} /></a>
              </td>
              <td className="cell-sub fs-12" style={ell}>{d.title ?? ""}</td>
              <td className="fs-12">{d.company ?? ""}{d.location ? <span className="cell-sub"> · {d.location}</span> : null}</td>
              <td className="cell-sub fs-11" style={ell}>{d.niche ?? ""}</td>
              <td>{d.status === "promoted" ? <Pill variant="pos">in outreach</Pill> : <Pill variant="muted">new</Pill>}</td>
              <td>
                {d.status === "promoted" ? (
                  <a className="btn btn-ghost btn-sm" href="/linkedin-studio/outreach">Draft <ArrowRight size={12} /></a>
                ) : (
                  <div className="row gap-4" style={{ justifyContent: "flex-end" }}>
                    <button className="btn btn-accent btn-sm" disabled={!!busy} onClick={() => promote(d.handle)} title="Make actionable → Outreach">
                      {busy === d.handle + ":p" ? <Loader2 size={12} className="spin" /> : <Send size={12} />} Outreach
                    </button>
                    <button className="btn btn-ghost btn-icon btn-sm" title="Dismiss" disabled={!!busy} onClick={() => dismiss(d.handle)}>
                      {busy === d.handle + ":d" ? <Loader2 size={12} className="spin" /> : <X size={12} />}
                    </button>
                  </div>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
