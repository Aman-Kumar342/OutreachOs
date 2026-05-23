"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw, Loader2 } from "lucide-react";

// Manual weekly refresh: pulls the last 7 days of data and regenerates the
// 14 drafts. POSTs to the platform's refresh route, then refreshes the page.
export function RefreshDraftsButton({ endpoint, label = "Refresh drafts" }: { endpoint: string; label?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function onClick() {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch(endpoint, { method: "POST" }).then((x) => x.json());
      if (r.ok) {
        setMsg(r.message ?? "Refreshed.");
        router.refresh();
      } else {
        setMsg(r.error?.slice?.(0, 160) ?? "Refresh failed");
      }
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="row gap-8">
      {msg && <span className="fs-12" style={{ color: "var(--muted)" }}>{msg}</span>}
      <button className="btn btn-accent btn-sm" onClick={onClick} disabled={busy} title="Pull the last 7 days and regenerate this week's 14 drafts">
        {busy ? <Loader2 size={14} className="spin" /> : <RefreshCw size={14} />} {busy ? "Refreshing…" : label}
      </button>
    </div>
  );
}
