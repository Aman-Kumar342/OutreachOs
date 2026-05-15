"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Search, RefreshCw, Send, Loader2, ArrowUpRight } from "lucide-react";

type Msg = { kind: "ok" | "err" | "info"; text: string } | null;

// Action bar that lets OutreachOS drive Atlas: search for new leads, pull them
// in (sync), and bulk send to the visible leads. Atlas does the real work on
// its always-on laptop; these buttons call OutreachOS API routes that proxy to
// Atlas's REST API (and the read-only Supabase sync for "Sync").
export function AtlasActions({ selectedIds }: { selectedIds: string[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [msg, setMsg] = useState<Msg>(null);
  const [busy, setBusy] = useState<null | "search" | "sync" | "send">(null);
  const [, startTransition] = useTransition();

  async function call(path: string, body?: unknown) {
    const res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
    return res.json();
  }

  async function onSearch() {
    if (!query.trim()) return;
    setBusy("search");
    setMsg(null);
    try {
      const r = await call("/api/atlas/search", { query });
      setMsg(r.ok
        ? { kind: "ok", text: `Search started in Atlas (${r.runIds?.length ?? 0} run(s)). Click “Sync from Atlas” once it finishes to pull leads in.` }
        : { kind: "err", text: r.error ?? "Search failed" });
    } catch (e) {
      setMsg({ kind: "err", text: (e as Error).message });
    } finally {
      setBusy(null);
    }
  }

  async function onSync() {
    setBusy("sync");
    setMsg(null);
    try {
      const r = await call("/api/atlas/sync");
      if (r.ok) {
        setMsg({ kind: "ok", text: `Synced ${r.count} lead(s) from Atlas.` });
        startTransition(() => router.refresh());
      } else {
        setMsg({ kind: "err", text: r.error ?? "Sync failed" });
      }
    } catch (e) {
      setMsg({ kind: "err", text: (e as Error).message });
    } finally {
      setBusy(null);
    }
  }

  async function onPrepareSelected() {
    if (selectedIds.length === 0) return;
    setBusy("send");
    setMsg(null);
    try {
      const r = await call("/api/atlas/prepare", { leadIds: selectedIds });
      setMsg(r.ok ? { kind: "info", text: r.message } : { kind: "err", text: r.error ?? "Prepare failed" });
    } catch (e) {
      setMsg({ kind: "err", text: (e as Error).message });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 12 }}>
      <div className="row gap-6" style={{ flexWrap: "wrap" }}>
        <div className="row gap-6" style={{ flex: 1, minWidth: 220 }}>
          <input
            className="input"
            placeholder="Search leads via Atlas (e.g. “dental clinics in Austin”)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && onSearch()}
            style={{ flex: 1 }}
          />
          <button className="btn btn-accent btn-sm" onClick={onSearch} disabled={busy !== null || !query.trim()}>
            {busy === "search" ? <Loader2 size={14} className="spin" /> : <Search size={14} />} Search Atlas
          </button>
        </div>
        <button className="btn btn-subtle btn-sm" onClick={onSync} disabled={busy !== null}>
          {busy === "sync" ? <Loader2 size={14} className="spin" /> : <RefreshCw size={14} />} Sync from Atlas
        </button>
        <button className="btn btn-ghost btn-sm" onClick={onPrepareSelected} disabled={busy !== null || selectedIds.length === 0}>
          {busy === "send" ? <Loader2 size={14} className="spin" /> : <Send size={14} />} Prepare selected ({selectedIds.length})
        </button>
        {msg?.kind === "info" && (
          <Link href="/outreach" className="btn btn-accent btn-sm">Review in Outreach <ArrowUpRight size={14} /></Link>
        )}
      </div>
      {msg && (
        <div
          className="fs-12"
          style={{
            padding: "8px 12px",
            borderRadius: 8,
            background: msg.kind === "err" ? "var(--red-soft, #fde8e8)" : msg.kind === "ok" ? "var(--pos-soft, #e8f6ee)" : "var(--amber-soft, #fdf3e0)",
            color: msg.kind === "err" ? "var(--red, #b42318)" : msg.kind === "ok" ? "var(--pos, #027a48)" : "var(--amber, #b54708)",
          }}
        >
          {msg.text}
        </div>
      )}
    </div>
  );
}
