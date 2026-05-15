"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Loader2, Workflow } from "lucide-react";
import { Pill } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/Toast";
import type { AutoReplyRule } from "@/lib/atlas/client";

const MATCH_TYPES = [
  { v: "keyword", label: "Keyword (any of)" },
  { v: "regex", label: "Regex" },
  { v: "sentiment", label: "Sentiment" },
  { v: "any", label: "Any reply" },
] as const;

const ACTIONS = [
  { v: "suppress", label: "Suppress + stop", hint: "Add to suppression list and close.", param: null },
  { v: "stop", label: "Stop sequence", hint: "Stop and mark closed (no suppression).", param: null },
  { v: "handoff", label: "Hand off", hint: "Flag for a human to take over.", param: "Task note (optional)" },
  { v: "reschedule", label: "Reschedule (snooze)", hint: "Pause then resume the sequence.", param: "Days (e.g. 30)" },
  { v: "draft_reply", label: "Draft a reply", hint: "Stop and queue a drafted reply for the Outbox.", param: "Note (optional)" },
] as const;

const ACTION_VARIANT: Record<string, "red" | "amber" | "pos" | "blue" | "muted"> = {
  suppress: "red", stop: "muted", handoff: "pos", reschedule: "amber", draft_reply: "blue",
};

export function RulesManager({ initial, disabled }: { initial: AutoReplyRule[]; disabled: boolean }) {
  const router = useRouter();
  const { toast } = useToast();
  // Render server data directly — router.refresh() supplies fresh props; a frozen useState copy
  // would show stale enabled-state / rows after add/toggle/delete.
  const rows = initial;
  const [name, setName] = useState("");
  const [matchType, setMatchType] = useState<AutoReplyRule["matchType"]>("keyword");
  const [matchValue, setMatchValue] = useState("");
  const [action, setAction] = useState<AutoReplyRule["action"]>("handoff");
  const [actionParam, setActionParam] = useState("");
  const [priority, setPriority] = useState(100);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<string | null>(null);

  const actionMeta = ACTIONS.find((a) => a.v === action)!;
  const matchPlaceholder =
    matchType === "keyword" ? "pricing, how much, cost" :
    matchType === "regex" ? "\\b(price|cost|budget)\\b" :
    matchType === "sentiment" ? "positive, neutral" : "(matches every reply)";

  async function add() {
    if (busy || disabled) return;
    if (matchType !== "any" && !matchValue.trim()) { toast("Add a match value", "error"); return; }
    setBusy(true);
    try {
      const r = await fetch("/api/atlas/auto-reply-rules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim() || `${action} on ${matchType}`,
          matchType, matchValue: matchValue.trim(), action,
          actionParam: actionParam.trim() || null, priority,
        }),
      }).then((x) => x.json());
      if (r.ok) {
        toast("Rule created", "success");
        setName(""); setMatchValue(""); setActionParam("");
        router.refresh();
      } else toast(r.error ?? "Failed to create rule", "error");
    } catch (e) { toast((e as Error).message, "error"); }
    finally { setBusy(false); }
  }

  async function toggle(rule: AutoReplyRule) {
    if (pending) return;
    setPending(rule.id);
    try {
      const r = await fetch(`/api/atlas/auto-reply-rules/${rule.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: !rule.enabled }),
      }).then((x) => x.json());
      if (r.ok) { toast(rule.enabled ? "Rule disabled" : "Rule enabled", "success"); router.refresh(); }
      else toast(r.error ?? "Failed", "error");
    } catch (e) { toast((e as Error).message, "error"); }
    finally { setPending(null); }
  }

  async function remove(rule: AutoReplyRule) {
    if (pending) return;
    setPending(rule.id);
    try {
      const r = await fetch(`/api/atlas/auto-reply-rules/${rule.id}`, { method: "DELETE" }).then((x) => x.json());
      if (r.ok) { toast("Rule deleted", "success"); router.refresh(); }
      else toast(r.error ?? "Failed", "error");
    } catch (e) { toast((e as Error).message, "error"); }
    finally { setPending(null); }
  }

  return (
    <div className="stack">
      {/* Add form */}
      <div className="col gap-8" style={{ background: "var(--surface-2)", borderRadius: 8, padding: 12 }}>
        <div className="row gap-8" style={{ flexWrap: "wrap" }}>
          <input className="input" style={{ flex: "2 1 200px" }} placeholder="Rule name (optional)" value={name} disabled={disabled || busy} onChange={(e) => setName(e.target.value)} />
          <input className="input" type="number" style={{ width: 110 }} title="Priority — lowest first" value={priority} disabled={disabled || busy} onChange={(e) => setPriority(Number(e.target.value) || 100)} />
        </div>
        <div className="row gap-8" style={{ flexWrap: "wrap" }}>
          <select className="input" style={{ width: 170 }} value={matchType} disabled={disabled || busy} onChange={(e) => setMatchType(e.target.value as AutoReplyRule["matchType"])}>
            {MATCH_TYPES.map((m) => <option key={m.v} value={m.v}>{m.label}</option>)}
          </select>
          <input className="input" style={{ flex: "1 1 220px" }} placeholder={matchPlaceholder} value={matchValue} disabled={disabled || busy || matchType === "any"} onChange={(e) => setMatchValue(e.target.value)} />
        </div>
        <div className="row gap-8" style={{ flexWrap: "wrap", alignItems: "center" }}>
          <select className="input" style={{ width: 180 }} value={action} disabled={disabled || busy} onChange={(e) => setAction(e.target.value as AutoReplyRule["action"])}>
            {ACTIONS.map((a) => <option key={a.v} value={a.v}>{a.label}</option>)}
          </select>
          {actionMeta.param && (
            <input className="input" style={{ flex: "1 1 160px" }} placeholder={actionMeta.param} value={actionParam} disabled={disabled || busy} onChange={(e) => setActionParam(e.target.value)} />
          )}
          <span className="cell-sub fs-11" style={{ flex: "1 1 auto" }}>{actionMeta.hint}</span>
          <button className="btn btn-accent btn-sm" disabled={disabled || busy} onClick={add}>
            {busy ? <Loader2 size={13} className="spin" /> : <Plus size={13} />} Add rule
          </button>
        </div>
      </div>

      {/* Table */}
      {rows.length === 0 ? (
        <div className="text-muted fs-13" style={{ padding: "24px 0", textAlign: "center" }}>
          <Workflow size={20} style={{ opacity: 0.4, marginBottom: 6 }} />
          <div>No custom rules yet. The built-in hard opt-out rule still runs on every reply.</div>
        </div>
      ) : (
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th style={{ width: 60 }}>Pri</th>
                <th>Rule</th>
                <th>Match</th>
                <th>Action</th>
                <th style={{ width: 90 }}>Enabled</th>
                <th style={{ width: 44 }}></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} style={{ opacity: r.enabled ? 1 : 0.55 }}>
                  <td className="mono fs-12">{r.priority}</td>
                  <td className="fs-13 fw-600">{r.name}</td>
                  <td className="fs-12">
                    <span className="cell-sub">{r.matchType}</span>
                    {r.matchValue && <span className="mono" style={{ marginLeft: 6 }}>{r.matchValue.slice(0, 40)}</span>}
                  </td>
                  <td>
                    <Pill variant={ACTION_VARIANT[r.action] ?? "muted"}>{r.action.replace(/_/g, " ")}</Pill>
                    {r.actionParam && <span className="cell-sub fs-11" style={{ marginLeft: 6 }}>{r.actionParam}</span>}
                  </td>
                  <td>
                    <button className="btn btn-ghost btn-sm" disabled={!!pending} onClick={() => toggle(r)}>
                      {pending === r.id ? <Loader2 size={12} className="spin" /> : (r.enabled ? "On" : "Off")}
                    </button>
                  </td>
                  <td>
                    <button className="btn btn-ghost btn-icon btn-sm" title="Delete rule" disabled={!!pending} onClick={() => remove(r)}>
                      {pending === r.id ? <Loader2 size={13} className="spin" /> : <Trash2 size={13} />}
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
