"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Send, Loader2, Save, Plus, Trash2, ExternalLink, MessageSquarePlus, UserCheck } from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import { Pill } from "@/components/ui/primitives";
import type { LinkedinEligibleLead } from "@/lib/atlas/client";

const TIER_VARIANT: Record<string, "pos" | "amber" | "muted"> = { A: "pos", B: "amber", C: "muted" };
const STEP_LABELS = ["Opener (sent on accept)", "Follow-up 1", "Follow-up 2", "Follow-up 3", "Follow-up 4"];

function seedOpener(person: string | null): string {
  const first = (person ?? "").trim().split(/\s+/)[0] || "there";
  return `Hi ${first} — `;
}

export function OutreachPanel({ leads }: { leads: LinkedinEligibleLead[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [sel, setSel] = useState<LinkedinEligibleLead | null>(null);
  const [steps, setSteps] = useState<string[]>([]);
  const [busy, setBusy] = useState<"" | "load" | "save" | "start">("");

  async function select(lead: LinkedinEligibleLead) {
    setSel(lead);
    setBusy("load");
    setSteps([]);
    try {
      const r = await fetch(`/api/atlas/linkedin/drafts?leadId=${encodeURIComponent(lead.leadId)}`).then((x) => x.json());
      const existing = (r.ok ? (r.result?.data ?? r.result ?? []) : []) as Array<{ step: number; body: string }>;
      setSteps(existing.length ? existing.sort((a, b) => a.step - b.step).map((d) => d.body) : [seedOpener(lead.person)]);
    } catch {
      setSteps([seedOpener(lead.person)]);
    } finally {
      setBusy("");
    }
  }

  const setStep = (i: number, v: string) => setSteps((s) => s.map((x, j) => (j === i ? v : x)));
  const addStep = () => setSteps((s) => (s.length < 5 ? [...s, ""] : s));
  const removeStep = (i: number) => setSteps((s) => s.filter((_, j) => j !== i));

  async function saveDrafts(): Promise<boolean> {
    const messages = steps.map((b, i) => ({ step: i + 1, body: b })).filter((m) => m.body.trim());
    if (!messages.length) { toast("Write at least the opener", "error"); return false; }
    const r = await fetch("/api/atlas/linkedin/drafts", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ leadId: sel!.leadId, messages }),
    }).then((x) => x.json());
    const d = r.ok ? (r.result?.data ?? r.result ?? {}) : null;
    if (!r.ok || d?.reason) { toast(d?.reason ?? r.error ?? "Save failed", "error"); return false; }
    return true;
  }

  async function save() {
    if (busy || !sel) return;
    setBusy("save");
    try { if (await saveDrafts()) toast("Drafts saved", "success"); } finally { setBusy(""); }
  }

  async function start() {
    if (busy || !sel) return;
    setBusy("start");
    try {
      if (!(await saveDrafts())) return;
      const r = await fetch("/api/atlas/linkedin/approve", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ leadId: sel.leadId }),
      }).then((x) => x.json());
      const d = r.ok ? (r.result?.data ?? r.result ?? {}) : null;
      if (r.ok && d?.started) {
        toast("Outreach started — connection request sent", "success");
        setSel(null);
        router.refresh();
      } else {
        toast(d?.reason ? `Couldn't start: ${d.reason}` : (r.error ?? "Could not start"), "error");
      }
    } finally { setBusy(""); }
  }

  if (!leads.length) {
    return (
      <div className="text-muted fs-13" style={{ padding: "28px 0", textAlign: "center", lineHeight: 1.6 }}>
        No LinkedIn leads ready for outreach.<br />
        Promote a lead that has a LinkedIn handle from <a href="/leads/qualified">Leads → Qualified</a> (or find new ones in <a href="/linkedin-studio/discover">Discover</a>).
      </div>
    );
  }

  return (
    <div className="grid" style={{ gridTemplateColumns: "minmax(220px, 300px) 1fr", gap: 16, alignItems: "start" }}>
      {/* Lead picker */}
      <div className="stack" style={{ gap: 6 }}>
        <span className="eyebrow">Eligible leads ({leads.length})</span>
        <div className="stack" style={{ gap: 4, maxHeight: 460, overflowY: "auto" }}>
          {leads.map((l) => (
            <button
              key={l.leadId}
              onClick={() => select(l)}
              className="card"
              style={{
                padding: "8px 10px", textAlign: "left", cursor: "pointer", border: "1px solid var(--border)",
                borderColor: sel?.leadId === l.leadId ? "var(--accent-strong)" : "var(--border)", background: sel?.leadId === l.leadId ? "var(--accent-soft)" : undefined,
              }}
            >
              <div className="row gap-6" style={{ alignItems: "center" }}>
                <Pill variant={TIER_VARIANT[l.tier ?? "C"] ?? "muted"}>{l.tier ?? "—"}</Pill>
                <span className="fs-13 fw-600" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{l.person ?? l.handle ?? "—"}</span>
              </div>
              <div className="cell-sub fs-11" style={{ marginTop: 2 }}>{l.company ?? ""}{l.draftCount > 0 ? ` · ${l.draftCount} draft${l.draftCount > 1 ? "s" : ""}` : ""}{l.seqStatus ? ` · ${l.seqStatus}` : ""}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Draft editor */}
      <div className="stack" style={{ gap: 12 }}>
        {!sel ? (
          <div className="text-muted fs-13" style={{ padding: "28px 0", textAlign: "center" }}>
            <UserCheck size={18} style={{ opacity: 0.5 }} /><br />Pick a lead to draft their connection + follow-up messages.
          </div>
        ) : busy === "load" ? (
          <div className="row gap-8 fs-13 text-muted" style={{ padding: "20px 0" }}><Loader2 size={14} className="spin" /> Loading drafts…</div>
        ) : (
          <>
            <div className="row gap-8" style={{ alignItems: "center" }}>
              <span className="fs-14 fw-600">{sel.person ?? sel.handle}</span>
              {sel.company && <span className="cell-sub fs-12">· {sel.company}</span>}
              <a className="cell-sub fs-11" href={sel.profileUrl ?? `https://www.linkedin.com/in/${sel.handle}`} target="_blank" rel="noreferrer" style={{ marginLeft: "auto" }}>
                {sel.handle} <ExternalLink size={9} />
              </a>
            </div>

            <div className="stack" style={{ gap: 10 }}>
              {steps.map((body, i) => (
                <div key={i} className="stack" style={{ gap: 4 }}>
                  <div className="row gap-6" style={{ alignItems: "center" }}>
                    <span className="eyebrow">{STEP_LABELS[i] ?? `Follow-up ${i}`}</span>
                    {i > 0 && (
                      <button className="btn btn-ghost btn-icon btn-sm" title="Remove step" onClick={() => removeStep(i)} style={{ marginLeft: "auto" }}>
                        <Trash2 size={12} />
                      </button>
                    )}
                  </div>
                  <textarea
                    className="input"
                    rows={i === 0 ? 3 : 2}
                    placeholder={i === 0 ? "Short, personal opener — sent as the first DM once they accept" : "Follow-up message"}
                    value={body}
                    onChange={(e) => setStep(i, e.target.value)}
                    style={{ resize: "vertical", fontFamily: "inherit" }}
                  />
                  <span className="cell-sub fs-11">{body.length} chars{body.includes("\n") ? " · line breaks become spaces when sent" : ""}</span>
                </div>
              ))}
              {steps.length < 5 && (
                <button className="btn btn-ghost btn-sm" onClick={addStep} style={{ alignSelf: "flex-start" }}>
                  <Plus size={13} /> Add follow-up
                </button>
              )}
            </div>

            <div className="row gap-8" style={{ justifyContent: "flex-end", borderTop: "1px solid var(--border)", paddingTop: 10 }}>
              <button className="btn btn-ghost" disabled={!!busy} onClick={save}>
                {busy === "save" ? <Loader2 size={14} className="spin" /> : <Save size={14} />} Save drafts
              </button>
              <button className="btn btn-accent" disabled={!!busy} onClick={start}>
                {busy === "start" ? <Loader2 size={14} className="spin" /> : <Send size={14} />} Start outreach
              </button>
            </div>
            <div className="row gap-6 fs-11" style={{ color: "var(--muted)" }}>
              <MessageSquarePlus size={12} /> “Start” sends the connection request now, then drips the opener on accept and the follow-ups on the guardrail schedule. Watch it on the <a href="/linkedin-studio">Dashboard</a>.
            </div>
          </>
        )}
      </div>
    </div>
  );
}
