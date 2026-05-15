"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Loader2, Mail, Globe, ShieldBan } from "lucide-react";
import { Pill } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/Toast";
import type { Suppression } from "@/lib/atlas/client";

const REASON_VARIANT: Record<string, "red" | "amber" | "muted"> = {
  unsubscribe: "red", complaint: "red", bounce: "amber", manual: "muted",
};

const REASONS = ["manual", "unsubscribe", "bounce", "complaint"] as const;

function fmtAge(ts: string) {
  const ms = Date.now() - new Date(ts).getTime();
  const h = Math.floor(ms / 3600_000);
  if (h < 1) return "just now";
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return d < 30 ? `${d}d ago` : new Date(ts).toISOString().slice(0, 10);
}

export function SuppressionManager({ initial, disabled }: { initial: Suppression[]; disabled: boolean }) {
  const router = useRouter();
  const { toast } = useToast();
  // Render server data directly — router.refresh() re-renders this with fresh props, so a frozen
  // useState copy would never reflect adds/removes.
  const rows = initial;
  const [value, setValue] = useState("");
  const [reason, setReason] = useState<(typeof REASONS)[number]>("manual");
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);

  const trimmed = value.trim().toLowerCase();
  const kind: "email" | "domain" = trimmed.includes("@") ? "email" : "domain";

  async function add() {
    if (!trimmed || busy) return;
    setBusy(true);
    try {
      const r = await fetch("/api/atlas/suppressions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ value: trimmed, kind, reason }),
      }).then((x) => x.json());
      if (r.ok) {
        toast(`Suppressed ${kind} "${trimmed}"`, "success");
        setValue("");
        router.refresh();
      } else toast(r.error ?? "Failed to suppress", "error");
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string, v: string) {
    if (removing) return;
    setRemoving(id);
    try {
      const r = await fetch(`/api/atlas/suppressions/${id}`, { method: "DELETE" }).then((x) => x.json());
      if (r.ok) {
        toast(`Removed "${v}" — contact re-allowed`, "success");
        router.refresh();
      } else toast(r.error ?? "Failed to remove", "error");
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setRemoving(null);
    }
  }

  return (
    <div className="stack">
      {/* Add form */}
      <div className="row gap-8" style={{ flexWrap: "wrap", alignItems: "center" }}>
        <div className="row gap-6" style={{ flex: "1 1 280px", alignItems: "center", position: "relative" }}>
          {kind === "email" ? <Mail size={14} style={{ color: "var(--muted)" }} /> : <Globe size={14} style={{ color: "var(--muted)" }} />}
          <input
            className="input"
            style={{ flex: 1 }}
            placeholder="email@company.com  or  company.com"
            value={value}
            disabled={disabled || busy}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") add(); }}
          />
        </div>
        <select className="input" style={{ width: 140 }} value={reason} disabled={disabled || busy} onChange={(e) => setReason(e.target.value as typeof reason)}>
          {REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
        <button className="btn btn-accent btn-sm" disabled={disabled || busy || !trimmed} onClick={add}>
          {busy ? <Loader2 size={13} className="spin" /> : <Plus size={13} />} Suppress {trimmed ? kind : ""}
        </button>
      </div>

      {/* Table */}
      {rows.length === 0 ? (
        <div className="text-muted fs-13" style={{ padding: "24px 0", textAlign: "center" }}>
          <ShieldBan size={20} style={{ opacity: 0.4, marginBottom: 6 }} />
          <div>Nothing suppressed yet. Negative replies and bounces land here automatically.</div>
        </div>
      ) : (
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Value</th>
                <th>Type</th>
                <th>Reason</th>
                <th>Added</th>
                <th style={{ width: 44 }}></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="mono fs-12">{r.value}</td>
                  <td>
                    <span className="row gap-4 fs-12">
                      {r.kind === "email" ? <Mail size={12} /> : <Globe size={12} />}{r.kind}
                    </span>
                  </td>
                  <td><Pill variant={REASON_VARIANT[r.reason ?? "manual"] ?? "muted"}>{r.reason ?? "manual"}</Pill></td>
                  <td className="cell-sub fs-12">{fmtAge(r.createdAt)}</td>
                  <td>
                    <button
                      className="btn btn-ghost btn-icon btn-sm"
                      title="Remove (re-allow contact)"
                      disabled={!!removing}
                      onClick={() => remove(r.id, r.value)}
                    >
                      {removing === r.id ? <Loader2 size={13} className="spin" /> : <Trash2 size={13} />}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
