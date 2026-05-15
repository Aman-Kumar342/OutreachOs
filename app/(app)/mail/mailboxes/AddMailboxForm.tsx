"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Loader2, Check, X, AlertTriangle } from "lucide-react";

// Add a Smartlead (or any) SMTP mailbox. Atlas verifies the SMTP connection
// before saving. IMAP fields are optional (default imap.<host>, 993, TLS) and
// power reply detection.
export function AddMailboxForm() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [f, setF] = useState({
    fromEmail: "", fromName: "", host: "", port: "587", user: "", pass: "",
    dailyCap: "35", imapHost: "", imapPort: "993",
  });

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((p) => ({ ...p, [k]: e.target.value }));

  async function submit() {
    setBusy(true);
    setMsg(null);
    try {
      const body = {
        fromEmail: f.fromEmail.trim(),
        fromName: f.fromName.trim() || undefined,
        host: f.host.trim(),
        port: Number(f.port),
        user: f.user.trim() || f.fromEmail.trim(),
        pass: f.pass,
        dailyCap: Number(f.dailyCap) || 35,
        imapHost: f.imapHost.trim() || undefined,
        imapPort: Number(f.imapPort) || 993,
      };
      const r = await fetch("/api/atlas/add-mailbox", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then((x) => x.json());
      if (r.ok) {
        setMsg({ ok: true, text: `Added ${body.fromEmail}` });
        setF({ fromEmail: "", fromName: "", host: "", port: "587", user: "", pass: "", dailyCap: "35", imapHost: "", imapPort: "993" });
        router.refresh();
        setTimeout(() => setOpen(false), 1200);
      } else {
        setMsg({ ok: false, text: r.error ?? "Failed" });
      }
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return <button className="btn btn-accent btn-sm" onClick={() => setOpen(true)}><Plus size={14} /> Add Smartlead mailbox</button>;
  }

  const input = (label: string, k: keyof typeof f, placeholder: string, type = "text") => (
    <label className="col gap-4" style={{ minWidth: 0 }}>
      <span className="eyebrow">{label}</span>
      <input
        type={type} value={f[k]} onChange={set(k)} placeholder={placeholder}
        className="fs-13"
        style={{ background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: 6, padding: "6px 8px" }}
      />
    </label>
  );

  return (
    <div className="card" style={{ padding: 14, border: "1px solid var(--accent)", borderRadius: 10, marginBottom: 14 }}>
      <div className="row-between" style={{ marginBottom: 12 }}>
        <span className="fw-700 fs-14">Add Smartlead SMTP mailbox</span>
        <button className="btn btn-ghost btn-sm" onClick={() => setOpen(false)}><X size={13} /></button>
      </div>
      <div className="grid grid-2 gap-10" style={{ marginBottom: 10 }}>
        {input("From email", "fromEmail", "you@yourdomain.com")}
        {input("From name", "fromName", "Adarsh Kumar")}
        {input("SMTP host", "host", "smtp.smartlead.ai")}
        {input("SMTP port", "port", "587", "number")}
        {input("Username", "user", "(defaults to from email)")}
        {input("Password", "pass", "SMTP password", "password")}
        {input("Daily cap", "dailyCap", "35", "number")}
        {input("IMAP host", "imapHost", "(defaults to imap.<host>)")}
        {input("IMAP port", "imapPort", "993", "number")}
      </div>
      <div className="fs-11 text-muted" style={{ marginBottom: 10 }}>
        Smartlead gives SMTP + IMAP creds per mailbox. SMTP sends; IMAP powers reply detection. Atlas verifies the SMTP connection before saving.
      </div>
      <div className="row gap-8" style={{ alignItems: "center" }}>
        <button className="btn btn-accent btn-sm" onClick={submit} disabled={busy || !f.fromEmail || !f.host || !f.pass}>
          {busy ? <Loader2 size={13} className="spin" /> : <Check size={13} />} Verify &amp; add
        </button>
        {msg && (
          <span className="fs-12 row gap-4" style={{ color: msg.ok ? "var(--positive)" : "var(--red)" }}>
            {msg.ok ? <Check size={12} /> : <AlertTriangle size={12} />} {msg.text}
          </span>
        )}
      </div>
    </div>
  );
}
