"use client";
import * as React from "react";
import { apiFetch } from "@/lib/api";

interface Account {
  id: string;
  type: string;
  fromEmail: string;
  fromName: string | null;
  dailyCap: number;
  sentToday: number;
  dailyRemaining: number;
  status: string;
  lastError: string | null;
}
interface Capacity { mailboxes: number; active: number; remaining: number; dailyCapacity: number }

const STATUS_CLS: Record<string, string> = {
  active: "bg-emerald-500/15 text-emerald-400",
  warming: "bg-amber-500/15 text-amber-300",
  paused: "bg-muted text-muted-foreground",
  error: "bg-rose-500/15 text-rose-400",
};

export function SendingAccountsPanel() {
  const [accounts, setAccounts] = React.useState<Account[]>([]);
  const [capacity, setCapacity] = React.useState<Capacity | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [showForm, setShowForm] = React.useState(false);
  const [msg, setMsg] = React.useState<{ text: string; error: boolean } | null>(null);
  const [form, setForm] = React.useState({ fromEmail: "", fromName: "", host: "", port: 587, user: "", pass: "", secure: false, dailyCap: 35 });

  async function load() {
    setLoading(true);
    try {
      const res = await apiFetch("/api/v1/sending-accounts");
      const d = (await res.json()).data;
      setAccounts(d?.accounts ?? []);
      setCapacity(d?.capacity ?? null);
    } finally { setLoading(false); }
  }
  React.useEffect(() => { load(); }, []);

  async function addSmtp() {
    setBusy("__add__"); setMsg(null);
    try {
      const res = await apiFetch("/api/v1/sending-accounts/smtp", { method: "POST", body: JSON.stringify(form) });
      const body = await res.json();
      if (!res.ok) { setMsg({ text: body.error?.message ?? "Could not add mailbox.", error: true }); return; }
      setMsg({ text: "Mailbox added and verified.", error: false });
      setShowForm(false);
      setForm({ fromEmail: "", fromName: "", host: "", port: 587, user: "", pass: "", secure: false, dailyCap: 35 });
      await load();
    } finally { setBusy(null); }
  }
  async function setStatus(id: string, status: string) {
    setBusy(id);
    try { await apiFetch(`/api/v1/sending-accounts/${id}/status`, { method: "POST", body: JSON.stringify({ status }) }); await load(); }
    finally { setBusy(null); }
  }
  async function remove(id: string) {
    setBusy(id);
    try { await apiFetch(`/api/v1/sending-accounts/${id}`, { method: "DELETE" }); await load(); }
    finally { setBusy(null); }
  }

  if (loading) return <section className="rounded-xl border border-border bg-card p-5 text-sm text-muted-foreground">Loading sending accounts…</section>;

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-medium">Sending accounts</h2>
        <button onClick={() => setShowForm((s) => !s)} className="rounded-md border border-border px-3 py-1.5 text-xs hover:bg-muted">
          {showForm ? "Cancel" : "Add SMTP mailbox"}
        </button>
      </div>

      {capacity && (
        <div className="rounded-md border border-border bg-card px-3 py-2 text-xs text-muted-foreground">
          <span className="font-medium text-foreground">{capacity.active}</span> active of {capacity.mailboxes} mailboxes ·{" "}
          <span className="font-medium text-foreground">~{capacity.dailyCapacity}</span> sends/day capacity ·{" "}
          <span className="font-medium text-foreground">{capacity.remaining}</span> remaining today.
          {" "}Add a Google account via the Gmail connector above, or SMTP mailboxes here.
        </div>
      )}
      {msg && (
        <p className={`rounded-md border px-3 py-2 text-xs ${msg.error ? "border-rose-500/30 bg-rose-500/[0.06] text-rose-300" : "border-emerald-500/30 bg-emerald-500/[0.06] text-emerald-300"}`}>{msg.text}</p>
      )}

      {showForm && (
        <div className="grid gap-2 rounded-xl border border-border bg-card p-4 sm:grid-cols-2">
          {([
            ["fromEmail", "From email (e.g. john@try-atlas.com)"],
            ["fromName", "From name (optional)"],
            ["host", "SMTP host (e.g. smtp.gmail.com)"],
            ["user", "SMTP username"],
            ["pass", "SMTP password / app password"],
          ] as [keyof typeof form, string][]).map(([k, label]) => (
            <input
              key={k}
              type={k === "pass" ? "password" : "text"}
              value={String(form[k])}
              onChange={(e) => setForm((f) => ({ ...f, [k]: e.target.value }))}
              placeholder={label}
              className="rounded-md border border-border bg-background px-2 py-1.5 text-sm outline-none focus:ring-1 focus:ring-ring"
            />
          ))}
          <div className="flex items-center gap-2">
            <input type="number" value={form.port} onChange={(e) => setForm((f) => ({ ...f, port: Number(e.target.value) }))}
              className="w-24 rounded-md border border-border bg-background px-2 py-1.5 text-sm outline-none focus:ring-1 focus:ring-ring" placeholder="Port" />
            <label className="flex items-center gap-1 text-xs text-muted-foreground">
              <input type="checkbox" checked={form.secure} onChange={(e) => setForm((f) => ({ ...f, secure: e.target.checked }))} /> SSL (465)
            </label>
            <label className="ml-auto flex items-center gap-1 text-xs text-muted-foreground">
              Cap/day
              <input type="number" value={form.dailyCap} onChange={(e) => setForm((f) => ({ ...f, dailyCap: Number(e.target.value) }))}
                className="w-16 rounded-md border border-border bg-background px-2 py-1 text-sm outline-none focus:ring-1 focus:ring-ring" />
            </label>
          </div>
          <div className="sm:col-span-2">
            <button onClick={addSmtp} disabled={busy === "__add__"}
              className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50">
              {busy === "__add__" ? "Verifying…" : "Add & verify mailbox"}
            </button>
            <span className="ml-2 text-[11px] text-muted-foreground">We test the connection before saving. Keep cap ≤ 35/day for deliverability.</span>
          </div>
        </div>
      )}

      <div className="space-y-2">
        {accounts.length === 0 ? (
          <p className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
            No sending mailboxes yet. Add SMTP mailboxes here, or connect a Google account via the Gmail connector. For ~250 emails/day, add ~8 mailboxes across ~3 domains.
          </p>
        ) : accounts.map((a) => (
          <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card p-3">
            <div className="flex min-w-0 items-center gap-2">
              <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] uppercase">{a.type}</span>
              <span className="truncate text-sm font-medium">{a.fromEmail}</span>
              <span className={`rounded-full px-2 py-0.5 text-[10px] ${STATUS_CLS[a.status] ?? "bg-muted"}`}>{a.status}</span>
              <span className="text-xs text-muted-foreground">{a.sentToday}/{a.dailyCap} today</span>
            </div>
            <div className="flex items-center gap-2">
              {a.status === "active" ? (
                <button onClick={() => setStatus(a.id, "paused")} disabled={busy === a.id} className="rounded border border-border px-2 py-1 text-[10px] hover:bg-muted disabled:opacity-50">Pause</button>
              ) : (
                <button onClick={() => setStatus(a.id, "active")} disabled={busy === a.id} className="rounded border border-emerald-500/40 bg-emerald-500/10 px-2 py-1 text-[10px] text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50">Activate</button>
              )}
              <button onClick={() => remove(a.id)} disabled={busy === a.id} className="rounded border border-rose-500/30 px-2 py-1 text-[10px] text-rose-400 hover:bg-rose-500/10 disabled:opacity-50">Remove</button>
            </div>
            {a.lastError && <div className="w-full text-[11px] text-rose-400/90">Last error: {a.lastError}</div>}
          </div>
        ))}
      </div>
    </section>
  );
}
