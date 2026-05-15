"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Target, Package, Mail, Send, Check, Loader2, ChevronDown, ChevronRight,
  Sparkles, Pencil, X, DollarSign, CheckSquare, Square,
} from "lucide-react";
import { Card, Pill, StatCard } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/Toast";
import type { LeadOffer } from "@/lib/db/types";
import type { OutreachDraft as AtlasDraft } from "@/lib/atlas/client";

export type OutboxRow = {
  leadId: string;
  company: string;
  contactName: string | null;
  contactEmail: string | null;
  tier: string;
  outreachStatus: string | null;
  suggestedAsset: { title?: string; description?: string; type?: string } | null;
  drafts: AtlasDraft[];
  offer: LeadOffer | null;
};

const STATUS_VARIANT: Record<string, "pos" | "accent" | "amber" | "red" | "blue" | "muted"> = {
  drafts_ready: "accent", preparing: "amber", enriching: "amber", sequence_active: "blue",
  awaiting_reply: "blue", replied: "pos", needs_handoff: "pos", no_contact: "red",
  prep_failed: "red", closed_lost: "muted", handed_off: "pos",
};

function rowState(r: OutboxRow): { label: string; variant: "pos" | "accent" | "amber" | "red" | "muted"; canSend: boolean } {
  if (r.outreachStatus === "sequence_active" || r.outreachStatus === "awaiting_reply") return { label: "sent / active", variant: "blue" as any, canSend: false };
  const hasDraft = r.drafts.length > 0;
  const hasEmail = !!r.contactEmail;
  if (!r.offer) return { label: "needs offer", variant: "muted", canSend: false };
  if (!hasDraft) return { label: "needs draft", variant: "amber", canSend: false };
  if (!hasEmail) return { label: "no contact email", variant: "red", canSend: false };
  return { label: "ready to send", variant: "pos", canSend: true };
}

function fmtUsd(n: number) {
  return `$${n.toLocaleString("en-US")}`;
}

export function OutboxView({ rows }: { rows: OutboxRow[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "ready" | "needs-work">("all");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);

  const enriched = useMemo(() => rows.map((r) => ({ r, st: rowState(r) })), [rows]);
  const filtered = useMemo(() => {
    if (filter === "ready") return enriched.filter((x) => x.st.canSend);
    if (filter === "needs-work") return enriched.filter((x) => !x.st.canSend && x.r.outreachStatus !== "sequence_active" && x.r.outreachStatus !== "awaiting_reply");
    return enriched;
  }, [enriched, filter]);

  const counts = useMemo(() => ({
    ready: enriched.filter((x) => x.st.canSend).length,
    needsOffer: enriched.filter((x) => !x.r.offer).length,
    needsDraft: enriched.filter((x) => x.r.offer && x.r.drafts.length === 0).length,
    total: enriched.length,
  }), [enriched]);

  // Ready-to-send leadIds (for "select all ready").
  const readyIds = useMemo(() => enriched.filter((x) => x.st.canSend).map((x) => x.r.leadId), [enriched]);
  const selectedReady = useMemo(() => Array.from(selected).filter((id) => readyIds.includes(id)), [selected, readyIds]);

  function toggleSelect(id: string) {
    setSelected((p) => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n; });
  }
  function selectAllReady() {
    setSelected((p) => (selectedReady.length === readyIds.length ? new Set() : new Set(readyIds)));
  }

  async function call(path: string, body: object, id: string, msg: string) {
    if (busyId) return;
    setBusyId(id);
    let res: Response;
    try {
      res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    } catch (e) { toast((e as Error).message, "error"); setBusyId(null); return; }
    const ct = res.headers.get("content-type") ?? "";
    const json = ct.includes("application/json") ? await res.json().catch(() => ({})) : { ok: false, error: `HTTP ${res.status}` };
    if (!res.ok || json.ok === false) { toast(json.error ?? `HTTP ${res.status}`, "error"); setBusyId(null); return; }
    toast(msg, "success");
    router.refresh();
    setBusyId(null);
  }

  async function sendSelected() {
    if (selectedReady.length === 0 || bulkBusy) return;
    setBulkBusy(true);
    try {
      const r = await fetch("/api/atlas/approve-bulk", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leadIds: selectedReady }),
      }).then((x) => x.json());
      if (r.ok) {
        toast(r.message ?? `Sent ${selectedReady.length}`, "success");
        setSelected(new Set());
        router.refresh();
      } else {
        toast(r.error ?? "Bulk send failed", "error");
      }
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBulkBusy(false);
    }
  }

  return (
    <div>
      <div className="grid grid-4" style={{ marginBottom: 16 }}>
        <StatCard label="In outbox" value={String(counts.total)} meta="leads with an offer or draft" icon={<Mail size={15} />} accent />
        <StatCard label="Ready to send" value={String(counts.ready)} meta="offer + draft + email" icon={<Send size={15} />} delta={{ value: counts.ready > 0 ? "go" : "—", direction: counts.ready > 0 ? "up" : "flat" }} />
        <StatCard label="Needs offer" value={String(counts.needsOffer)} meta="ask Claude Code to generate" icon={<Package size={15} />} />
        <StatCard label="Needs draft" value={String(counts.needsDraft)} meta="ask Claude Code to personalize" icon={<Pencil size={15} />} />
      </div>

      <div className="row gap-6" style={{ marginBottom: 14, alignItems: "center", flexWrap: "wrap" }}>
        {(["all", "ready", "needs-work"] as const).map((f) => (
          <button key={f} className={`pill ${filter === f ? "pill-accent" : "pill-muted"}`} onClick={() => setFilter(f)} style={{ cursor: "pointer", border: "none" }}>
            {f === "all" ? "All" : f === "ready" ? "Ready" : "Needs work"} · {f === "all" ? counts.total : f === "ready" ? counts.ready : counts.total - counts.ready}
          </button>
        ))}
        {readyIds.length > 0 && (
          <div className="row gap-6" style={{ marginLeft: "auto", alignItems: "center" }}>
            <button className="btn btn-ghost btn-sm" onClick={selectAllReady} title="Select all ready-to-send">
              {selectedReady.length === readyIds.length ? <CheckSquare size={14} /> : <Square size={14} />} Select ready ({readyIds.length})
            </button>
            <button className="btn btn-accent btn-sm" onClick={sendSelected} disabled={selectedReady.length === 0 || bulkBusy}>
              {bulkBusy ? <Loader2 size={14} className="spin" /> : <Send size={14} />} Send selected ({selectedReady.length})
            </button>
          </div>
        )}
      </div>

      {filtered.length === 0 && (
        <Card>
          <div className="card-body" style={{ textAlign: "center", padding: "40px 20px", color: "var(--muted)" }}>
            <Mail size={26} style={{ opacity: 0.4, marginBottom: 8 }} />
            <div className="fw-600">Nothing here yet</div>
            <div className="fs-13" style={{ marginTop: 4 }}>
              Ask Claude Code to <span className="mono">generate leads</span>, then <span className="mono">find gaps + generate offers</span>, then <span className="mono">personalize drafts</span>. They&apos;ll appear here for review.
            </div>
          </div>
        </Card>
      )}

      {filtered.map(({ r, st }) => (
        <OutboxCard
          key={r.leadId} r={r} st={st}
          busy={busyId === `row-${r.leadId}`} disableAll={busyId !== null && busyId !== `row-${r.leadId}`}
          selected={selected.has(r.leadId)} onToggleSelect={() => toggleSelect(r.leadId)}
          onCall={call}
        />
      ))}
    </div>
  );
}

function OutboxCard({
  r, st, busy, disableAll, selected, onToggleSelect, onCall,
}: {
  r: OutboxRow;
  st: { label: string; variant: string; canSend: boolean };
  busy: boolean;
  disableAll: boolean;
  selected: boolean;
  onToggleSelect: () => void;
  onCall: (path: string, body: object, id: string, msg: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const firstDraft = r.drafts[0];

  return (
    <Card style={{ padding: 0, marginBottom: 12, borderLeft: `3px solid ${selected ? "var(--accent-strong)" : st.canSend ? "var(--positive)" : "var(--border)"}` }}>
      {/* Header */}
      <div className="row-between" style={{ padding: "14px 16px", cursor: "pointer", alignItems: "flex-start" }} onClick={() => setOpen((o) => !o)}>
        <div className="row gap-10" style={{ minWidth: 0, alignItems: "flex-start" }}>
          {st.canSend && (
            <input
              type="checkbox" checked={selected} onChange={onToggleSelect} onClick={(e) => e.stopPropagation()}
              style={{ marginTop: 3 }} title="Select for bulk send"
            />
          )}
          {open ? <ChevronDown size={16} style={{ marginTop: 2 }} /> : <ChevronRight size={16} style={{ marginTop: 2 }} />}
          <div style={{ minWidth: 0 }}>
            <div className="row gap-8" style={{ alignItems: "center", flexWrap: "wrap" }}>
              <span className="cell-strong">{r.company}</span>
              {r.contactName && <span className="cell-sub">· {r.contactName}</span>}
              {r.contactEmail && <span className="cell-sub mono fs-11">{r.contactEmail}</span>}
            </div>
            {r.offer && <div className="cell-sub fs-12" style={{ marginTop: 2 }}>{r.offer.name}</div>}
          </div>
        </div>
        <div className="row gap-6" style={{ flexShrink: 0, alignItems: "center" }}>
          <Pill variant="muted">{r.tier}</Pill>
          {r.outreachStatus && <Pill variant={STATUS_VARIANT[r.outreachStatus] ?? "muted"}>{r.outreachStatus.replace(/_/g, " ")}</Pill>}
          <Pill variant={st.variant as any}>{st.label}</Pill>
        </div>
      </div>

      {open && (
        <div style={{ borderTop: "1px solid var(--border)", padding: "14px 16px" }}>
          <div className="grid" style={{ gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 14 }}>
            {/* GAP */}
            <div>
              <div className="row gap-6" style={{ marginBottom: 6 }}><Target size={13} style={{ color: "var(--accent-strong)" }} /><span className="eyebrow">Gap</span></div>
              {r.suggestedAsset?.title || r.suggestedAsset?.description ? (
                <div className="fs-13">
                  {r.suggestedAsset.title && <div className="fw-600">{r.suggestedAsset.title}</div>}
                  {r.suggestedAsset.description && <div className="text-muted" style={{ marginTop: 4 }}>{r.suggestedAsset.description}</div>}
                  {r.offer?.gapSummary && <div className="text-muted" style={{ marginTop: 4 }}>{r.offer.gapSummary}</div>}
                </div>
              ) : r.offer?.gapSummary ? (
                <div className="fs-13 text-muted">{r.offer.gapSummary}</div>
              ) : (
                <div className="fs-12 text-faint">No gap analysis yet. Ask Claude Code to <span className="mono">find gaps</span>.</div>
              )}
            </div>

            {/* OFFER */}
            <div>
              <div className="row gap-6" style={{ marginBottom: 6 }}><Package size={13} style={{ color: "var(--accent-strong)" }} /><span className="eyebrow">Offer</span></div>
              {r.offer ? (
                <div className="fs-13">
                  <div className="fw-600">{r.offer.name}</div>
                  <div className="text-muted" style={{ marginTop: 4 }}>{r.offer.scope}</div>
                  <div className="row gap-10 mono fs-12" style={{ marginTop: 6 }}>
                    <span className="row gap-4"><DollarSign size={12} /> {fmtUsd(r.offer.setup)} setup</span>
                    {r.offer.monthly > 0 && <span>{fmtUsd(r.offer.monthly)}/mo</span>}
                    {r.offer.proofRef && <span className="pill pill-muted" style={{ fontSize: 10 }}>{r.offer.proofRef}</span>}
                  </div>
                  {r.offer.pitch && <div className="text-muted fs-12" style={{ marginTop: 6, fontStyle: "italic" }}>{r.offer.pitch}</div>}
                </div>
              ) : (
                <div className="fs-12 text-faint">No offer yet. Ask Claude Code to <span className="mono">generate offers</span>.</div>
              )}
            </div>
          </div>

          {/* DRAFT */}
          <div>
            <div className="row gap-6" style={{ marginBottom: 6 }}>
              <Mail size={13} style={{ color: "var(--accent-strong)" }} />
              <span className="eyebrow">Personalized draft</span>
              {firstDraft && <span className="pill pill-accent" style={{ fontSize: 10 }}><Sparkles size={10} /> via Claude Code</span>}
            </div>
            {firstDraft ? (
              <DraftEditor draft={firstDraft} busy={busy} disableAll={disableAll} onCall={onCall} rowId={`row-${r.leadId}`} />
            ) : (
              <div className="fs-12 text-faint">No draft yet. Ask Claude Code to <span className="mono">draft cold emails for these leads</span> (it writes the copy — no DeepSeek).</div>
            )}
            {r.drafts.length > 1 && <div className="cell-sub fs-11" style={{ marginTop: 6 }}>+{r.drafts.length - 1} follow-up step(s) in the sequence</div>}
          </div>

          {/* ACTIONS */}
          <div className="row gap-8" style={{ marginTop: 14, borderTop: "1px solid var(--border)", paddingTop: 12, flexWrap: "wrap", alignItems: "center" }}>
            {st.canSend ? (
              <button className="btn btn-accent btn-sm" disabled={busy || disableAll} onClick={() => onCall("/api/atlas/approve", { leadId: r.leadId }, `row-${r.leadId}`, "Approved + sequence started.")}>
                {busy ? <Loader2 size={14} className="spin" /> : <Send size={14} />} Approve &amp; send
              </button>
            ) : (
              <span className="fs-12" style={{ color: "var(--amber)" }}>
                {st.label === "needs offer" && "Generate an offer first (ask Claude Code)."}
                {st.label === "needs draft" && "Personalize a draft first (ask Claude Code)."}
                {st.label === "no contact email" && "No contact email — enrich the lead first."}
                {st.label === "sent / active" && "Already sending — see Inbox for the conversation."}
              </span>
            )}
            <Link href="/outreach" className="btn btn-ghost btn-sm" style={{ marginLeft: "auto" }}>Full sequence in Outreach</Link>
          </div>
        </div>
      )}
    </Card>
  );
}

function DraftEditor({
  draft, busy, disableAll, onCall, rowId,
}: {
  draft: AtlasDraft; busy: boolean; disableAll: boolean;
  onCall: (path: string, body: object, id: string, msg: string) => void;
  rowId: string;
}) {
  const [editing, setEditing] = useState(false);
  const [subject, setSubject] = useState(draft.subject ?? "");
  const [body, setBody] = useState(draft.body ?? "");

  if (!editing) {
    return (
      <div style={{ border: "1px solid var(--border)", borderRadius: 8, padding: "10px 12px", background: "var(--surface-2)" }}>
        <div className="fw-600 fs-13" style={{ marginBottom: 6 }}>{draft.subject || "(no subject)"}</div>
        <div className="fs-13" style={{ whiteSpace: "pre-wrap", lineHeight: 1.55 }}>{draft.body || "(empty)"}</div>
        <button className="btn btn-ghost btn-sm" style={{ marginTop: 8 }} disabled={disableAll} onClick={() => setEditing(true)}>
          <Pencil size={12} /> Edit
        </button>
      </div>
    );
  }

  return (
    <div style={{ border: "1px solid var(--accent)", borderRadius: 8, padding: "10px 12px" }}>
      <input
        className="fs-13 fw-600" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject"
        style={{ width: "100%", background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: 6, padding: "6px 8px", marginBottom: 8 }}
      />
      <textarea
        className="fs-13" value={body} onChange={(e) => setBody(e.target.value)} rows={7}
        style={{ width: "100%", background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: 6, padding: "6px 8px", lineHeight: 1.55, resize: "vertical" }}
      />
      <div className="row gap-6" style={{ marginTop: 8 }}>
        <button className="btn btn-accent btn-sm" disabled={busy} onClick={() => { onCall("/api/atlas/draft-edit", { draftId: draft.id, subject, body }, rowId, "Draft saved."); setEditing(false); }}>
          {busy ? <Loader2 size={12} className="spin" /> : <Check size={12} />} Save
        </button>
        <button className="btn btn-ghost btn-sm" onClick={() => { setSubject(draft.subject ?? ""); setBody(draft.body ?? ""); setEditing(false); }}>
          <X size={12} /> Cancel
        </button>
      </div>
    </div>
  );
}
