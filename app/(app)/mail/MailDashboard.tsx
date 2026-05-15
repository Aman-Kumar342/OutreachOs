"use client";

import { useMemo, useState, useEffect, useRef, useCallback, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Inbox, AlertCircle, MailWarning, Pause, FileEdit, UserX, ChevronRight, ChevronDown,
  Loader2, Square, Reply as ReplyIcon, Search, ArrowUpRight, ShieldCheck, Check,
  AlertTriangle, ThumbsDown, MessageCircle, Lightbulb, Wrench, RefreshCw, Keyboard,
  type LucideIcon,
} from "lucide-react";
import { Card, CardHead, Pill, StatCard } from "@/components/ui/primitives";
import { useLeadDrawer } from "@/components/mail/LeadDrawer";
import { useToast } from "@/components/ui/Toast";
import type { MailEmail, MailLead, MailOverview } from "@/lib/atlas/mail";
import type { ActionItem, ActionKind } from "./action-board";
import { buildActionBoard, groupByThread } from "./action-board";

type Sentiment = NonNullable<MailEmail["sentiment"]>;

const SENTIMENT_VARIANT: Record<Sentiment, "pos" | "red" | "muted" | "amber"> = {
  positive: "pos",
  negative: "red",
  neutral: "muted",
  auto_reply: "amber",
};

const KIND_ICON: Record<ActionKind, LucideIcon> = {
  handoff: AlertCircle,
  negative_reply: ThumbsDown,
  neutral_reply: MessageCircle,
  bounce: MailWarning,
  drafts_ready: FileEdit,
  prep_failed: AlertTriangle,
  no_contact: UserX,
  stalled: Pause,
};

const KIND_TONE: Record<ActionKind, string> = {
  handoff: "var(--positive)",
  negative_reply: "var(--red)",
  neutral_reply: "var(--accent-strong)",
  bounce: "var(--red)",
  drafts_ready: "var(--accent-strong)",
  prep_failed: "var(--red)",
  no_contact: "var(--muted)",
  stalled: "var(--amber)",
};

const KIND_LABEL: Record<ActionKind, string> = {
  handoff: "Handoff",
  negative_reply: "Negative",
  neutral_reply: "Neutral",
  bounce: "Bounce",
  drafts_ready: "Drafts ready",
  prep_failed: "Prep failed",
  no_contact: "No contact",
  stalled: "Stalled",
};

const SENTIMENT_FILTERS: { v: Sentiment | "all"; label: string }[] = [
  { v: "all", label: "All" },
  { v: "positive", label: "Positive" },
  { v: "negative", label: "Negative" },
  { v: "neutral", label: "Neutral" },
  { v: "auto_reply", label: "Auto-reply" },
];

function fmtAge(ts: string | null) {
  if (!ts) return "—";
  const ms = Date.now() - new Date(ts).getTime();
  if (!Number.isFinite(ms)) return "—";
  const h = Math.floor(ms / 3600_000);
  if (h < 1) return "just now";
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d ago`;
  return new Date(ts).toISOString().slice(0, 10);
}

function ActionIcon({ kind }: { kind: ActionKind }) {
  const Cmp = KIND_ICON[kind] ?? AlertCircle;
  return <Cmp size={14} style={{ color: KIND_TONE[kind] ?? "var(--muted)", flexShrink: 0 }} />;
}

function latestInbound(messages: MailEmail[]): MailEmail | undefined {
  for (let i = messages.length - 1; i >= 0; i--) if (messages[i].direction === "inbound") return messages[i];
  return undefined;
}

export function MailDashboard({
  initialEmails, initialLeads, initialOverview, truncated = false,
}: {
  initialEmails: MailEmail[];
  initialLeads: MailLead[];
  initialOverview: MailOverview;
  truncated?: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const { openLead } = useLeadDrawer();
  const [isPending, startTransition] = useTransition();
  const [tab, setTab] = useState<"action" | "inbox">("action");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [kindFilter, setKindFilter] = useState<ActionKind | "all">("all");
  const [sentimentFilter, setSentimentFilter] = useState<Sentiment | "all">("all");

  const actionItems = useMemo(() => buildActionBoard(initialEmails, initialLeads), [initialEmails, initialLeads]);
  const threads = useMemo(() => groupByThread(initialEmails), [initialEmails]);

  const counts = useMemo(() => {
    const c: Record<ActionKind, number> = {
      handoff: 0, negative_reply: 0, neutral_reply: 0, bounce: 0,
      drafts_ready: 0, prep_failed: 0, no_contact: 0, stalled: 0,
    };
    for (const a of actionItems) c[a.kind] += 1;
    return c;
  }, [actionItems]);

  const visibleActions = useMemo(
    () => (kindFilter === "all" ? actionItems : actionItems.filter((a) => a.kind === kindFilter)),
    [actionItems, kindFilter],
  );

  const filteredThreads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return threads.filter((t) => {
      if (sentimentFilter !== "all" && latestInbound(t.messages)?.sentiment !== sentimentFilter) return false;
      if (!q) return true;
      return (
        (t.latest.company ?? "").toLowerCase().includes(q) ||
        (t.latest.contactName ?? "").toLowerCase().includes(q) ||
        (t.latest.contactEmail ?? "").toLowerCase().includes(q) ||
        t.messages.some((m) => (m.subject ?? "").toLowerCase().includes(q) || (m.body ?? "").toLowerCase().includes(q))
      );
    });
  }, [threads, search, sentimentFilter]);

  // ---- inbox: parent-controlled expand + keyboard selection ----------------
  const [expanded, setExpanded] = useState<Set<string>>(
    () => new Set(threads.filter((t) => {
      const s = latestInbound(t.messages)?.sentiment;
      return s === "positive" || s === "negative";
    }).map((t) => t.threadId)),
  );
  const [selectedIdx, setSelectedIdx] = useState(-1);
  const rowRefs = useRef<(HTMLDivElement | null)[]>([]);

  const toggleThread = useCallback((id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }, []);

  // Reset/clamp selection when the visible list changes.
  useEffect(() => { setSelectedIdx((i) => (i >= filteredThreads.length ? filteredThreads.length - 1 : i)); }, [filteredThreads.length]);

  // Auto-expand newly-arrived positive/negative threads after a refresh (matches fresh-load
  // behavior) without collapsing what the user has already toggled.
  const seenThreads = useRef<Set<string>>(new Set(threads.map((t) => t.threadId)));
  useEffect(() => {
    const fresh: string[] = [];
    for (const t of threads) {
      if (seenThreads.current.has(t.threadId)) continue;
      seenThreads.current.add(t.threadId);
      const s = latestInbound(t.messages)?.sentiment;
      if (s === "positive" || s === "negative") fresh.push(t.threadId);
    }
    if (fresh.length) setExpanded((prev) => new Set([...Array.from(prev), ...fresh]));
  }, [threads]);

  useEffect(() => {
    if (tab !== "inbox") return;
    function onKey(e: KeyboardEvent) {
      const el = document.activeElement as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable)) return;
      const n = filteredThreads.length;
      if (n === 0) return;
      if (e.key === "j" || e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIdx((i) => Math.min(n - 1, i + 1));
      } else if (e.key === "k" || e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIdx((i) => Math.max(0, (i < 0 ? 1 : i) - 1));
      } else if (e.key === "Enter" || e.key === " ") {
        if (selectedIdx >= 0 && selectedIdx < n) { e.preventDefault(); toggleThread(filteredThreads[selectedIdx].threadId); }
      } else if (e.key === "o") {
        if (selectedIdx >= 0 && selectedIdx < n) {
          const lid = filteredThreads[selectedIdx].latest.leadId;
          if (lid) { e.preventDefault(); openLead(lid); }
        }
      } else if (e.key === "Escape") {
        setSelectedIdx(-1);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tab, filteredThreads, selectedIdx, toggleThread, openLead]);

  useEffect(() => {
    if (selectedIdx >= 0) rowRefs.current[selectedIdx]?.scrollIntoView({ block: "nearest" });
  }, [selectedIdx]);

  // Robust action runner: only refresh on success; surface results via toast.
  async function act(path: string, body: object, rowId: string, successMessage?: string) {
    if (busyId) return; // don't allow concurrent actions
    setBusyId(rowId);
    let res: Response;
    try {
      res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    } catch (e) {
      toast((e as Error).message, "error");
      setBusyId(null);
      return;
    }
    const ct = res.headers.get("content-type") ?? "";
    const json = ct.includes("application/json") ? await res.json().catch(() => ({})) : { ok: false, error: `HTTP ${res.status}` };
    if (!res.ok || json.ok === false) {
      toast(json.error ?? `HTTP ${res.status}`, "error");
      setBusyId(null);
      return;
    }
    if (successMessage) toast(successMessage, "success");
    startTransition(() => router.refresh());
    setBusyId(null);
  }

  return (
    <div>
      {truncated && (
        <div className="card" style={{ padding: "8px 12px", marginBottom: 12, borderLeft: "3px solid var(--amber)" }}>
          <div className="row gap-8 fs-12" style={{ color: "var(--muted)" }}>
            <AlertTriangle size={13} style={{ color: "var(--amber)" }} />
            Showing most recent results only. Atlas has more data than fits one dashboard view.
          </div>
        </div>
      )}
      {initialOverview.error && (
        <div className="card" style={{ padding: "8px 12px", marginBottom: 12, borderLeft: "3px solid var(--red)" }}>
          <div className="row gap-8 fs-12" style={{ color: "var(--muted)" }}>
            <AlertTriangle size={13} style={{ color: "var(--red)" }} /> {initialOverview.error}
          </div>
        </div>
      )}

      {/* Top stat row */}
      <div className="grid grid-4" style={{ marginBottom: 16 }}>
        <StatCard label="Open conversations" value={String(initialOverview.openConversations)} meta={`${initialOverview.sentLast7Days} sent last 7d`} icon={<Inbox size={15} />} accent />
        <StatCard label="Needs you" value={String(initialOverview.needsYou)} meta="positive replies + bounces + handoffs" icon={<AlertCircle size={15} />} delta={{ value: counts.handoff > 0 ? "act" : "ok", direction: counts.handoff > 0 ? "up" : "flat" }} />
        <StatCard label="Awaiting reply" value={String(initialOverview.awaitingReply)} meta="sequence active, no response yet" icon={<Pause size={15} />} />
        <StatCard label="Drafts ready" value={String(counts.drafts_ready)} meta="review & approve to send" icon={<FileEdit size={15} />} />
      </div>

      {/* Tabs + refresh indicator */}
      <div className="row gap-6" style={{ marginBottom: 14, alignItems: "center", flexWrap: "wrap" }}>
        <button className={`pill ${tab === "action" ? "pill-accent" : "pill-muted"}`} onClick={() => setTab("action")} style={{ cursor: "pointer", border: "none" }}>
          Action Board · {actionItems.length}
        </button>
        <button className={`pill ${tab === "inbox" ? "pill-accent" : "pill-muted"}`} onClick={() => setTab("inbox")} style={{ cursor: "pointer", border: "none" }}>
          Inbox · {threads.length}
        </button>
        {isPending && <span className="fs-12 row gap-4" style={{ color: "var(--muted)" }}><RefreshCw size={12} className="spin" /> refreshing…</span>}
      </div>

      {tab === "action" && (
        <Card>
          <CardHead title="Action Board" sub="Grouped per lead. Highest-priority bucket shows first; other open items appear as sub-rows." right={<span className="pill pill-amber"><ShieldCheck size={12} /> One-click on top of Atlas</span>} />
          <div className="card-body">
            {/* Kind filter chips */}
            {actionItems.length > 0 && (
              <div className="row gap-6" style={{ flexWrap: "wrap", marginBottom: 10 }}>
                <FilterChip active={kindFilter === "all"} onClick={() => setKindFilter("all")}>All · {actionItems.length}</FilterChip>
                {(Object.keys(counts) as ActionKind[]).filter((k) => counts[k] > 0 || k === kindFilter).map((k) => (
                  <FilterChip key={k} active={kindFilter === k} tone={KIND_TONE[k]} onClick={() => setKindFilter((f) => (f === k ? "all" : k))}>
                    {KIND_LABEL[k]} · {counts[k]}
                  </FilterChip>
                ))}
              </div>
            )}
            {actionItems.length === 0 && (
              <div className="text-muted fs-13" style={{ padding: "24px 0", textAlign: "center" }}>
                Nothing in the queue. <Link href="/leads" className="text-accent">Find leads</Link> to start a sequence.
              </div>
            )}
            {actionItems.length > 0 && visibleActions.length === 0 && (
              <div className="text-muted fs-13" style={{ padding: "20px 0", textAlign: "center" }}>No items match this filter.</div>
            )}
            {visibleActions.map((a) => (
              <ActionRow key={a.id} a={a} busy={busyId === a.id} disableAll={busyId !== null && busyId !== a.id} onAct={(path, body, msg) => act(path, body, a.id, msg)} />
            ))}
          </div>
        </Card>
      )}

      {tab === "inbox" && (
        <Card>
          <CardHead
            title="Inbox"
            sub={`${filteredThreads.length} of ${threads.length} conversation${threads.length === 1 ? "" : "s"} · j/k to move, Enter to expand, o to open`}
            right={
              <div className="row gap-6" style={{ alignItems: "center" }}>
                <Search size={13} style={{ color: "var(--muted)" }} />
                <input
                  className="fs-12" placeholder="Search…" value={search} onChange={(e) => setSearch(e.target.value)}
                  style={{ background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: 6, padding: "4px 8px", width: 220 }}
                />
              </div>
            }
          />
          <div className="card-body">
            {/* Sentiment filter chips */}
            <div className="row gap-6" style={{ flexWrap: "wrap", marginBottom: 10, alignItems: "center" }}>
              {SENTIMENT_FILTERS.map((f) => (
                <FilterChip key={f.v} active={sentimentFilter === f.v} onClick={() => setSentimentFilter(f.v)}>{f.label}</FilterChip>
              ))}
              <span className="cell-sub fs-11 row gap-4" style={{ marginLeft: "auto" }}><Keyboard size={12} /> keyboard ready</span>
            </div>
            {filteredThreads.length === 0 && (
              <div className="text-muted fs-13" style={{ padding: "24px 0", textAlign: "center" }}>
                No conversations match. Approve drafts in <Link href="/outreach" className="text-accent">Outreach</Link> to send the first message.
              </div>
            )}
            {filteredThreads.map((t, i) => (
              <ThreadCard
                key={t.threadId}
                t={t}
                busyId={busyId}
                onAct={act}
                expanded={expanded.has(t.threadId)}
                onToggle={() => toggleThread(t.threadId)}
                selected={selectedIdx === i}
                onSelect={() => setSelectedIdx(i)}
                rowRef={(el) => { rowRefs.current[i] = el; }}
              />
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

function FilterChip({ active, tone, onClick, children }: { active: boolean; tone?: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      className={`pill ${active ? "pill-accent" : "pill-muted"}`}
      onClick={onClick}
      style={{ cursor: "pointer", border: tone && active ? `1px solid ${tone}` : "none", fontSize: 11 }}
    >
      {children}
    </button>
  );
}

function ActionRow({
  a, busy, disableAll, onAct,
}: {
  a: ActionItem; busy: boolean; disableAll: boolean;
  onAct: (path: string, body: object, msg?: string) => void;
}) {
  const { openLead } = useLeadDrawer();
  const stopBtn = (label = "Stop sequence") => (
    <button className="btn btn-ghost btn-sm" disabled={busy || disableAll} onClick={() => onAct("/api/atlas/stop", { leadId: a.leadId }, "Sequence stopped.")}>
      {busy ? <Loader2 size={13} className="spin" /> : <Square size={13} />} {label}
    </button>
  );

  return (
    <div className="row" style={{ alignItems: "flex-start", gap: 12, padding: "10px 0", borderBottom: "1px solid var(--border)" }}>
      <div style={{ marginTop: 4 }}><ActionIcon kind={a.kind} /></div>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div className="row gap-8" style={{ alignItems: "center", flexWrap: "wrap" }}>
          <span className="fw-600 fs-13">{a.title}</span>
          <span className="cell-sub">{a.company}{a.contactName ? ` · ${a.contactName}` : ""}</span>
          {a.contactEmail && <span className="cell-sub mono">{a.contactEmail}</span>}
        </div>
        <div className="fs-13 text-muted" style={{ marginTop: 4, lineHeight: 1.5 }}>{a.detail}</div>
        {a.secondary && a.secondary.length > 0 && (
          <div className="row gap-6 wrap" style={{ marginTop: 6 }}>
            {a.secondary.map((s, i) => (
              <span key={i} className="pill pill-muted" style={{ fontSize: 10 }}>
                also: {s.title.toLowerCase()}
              </span>
            ))}
          </div>
        )}
        <div className="cell-sub fs-11" style={{ marginTop: 4 }}>{fmtAge(a.ts)}</div>
      </div>
      <div className="row gap-6" style={{ flexShrink: 0, flexWrap: "wrap", justifyContent: "flex-end" }}>
        {a.leadId && (
          <button className="btn btn-subtle btn-sm" disabled={disableAll} onClick={() => openLead(a.leadId)}>View</button>
        )}
        {a.kind === "handoff" && (
          <>
            <Link href="/outreach" className="btn btn-accent btn-sm">Open in Outreach <ArrowUpRight size={13} /></Link>
            <button className="btn btn-ghost btn-sm" disabled={busy || disableAll} onClick={() => onAct("/api/atlas/mark-handled", { leadId: a.leadId }, "Marked handled.")}>
              {busy ? <Loader2 size={13} className="spin" /> : <Check size={13} />} Mark handled
            </button>
          </>
        )}
        {a.kind === "negative_reply" && (
          <>
            {stopBtn("Stop sequence")}
            <button className="btn btn-ghost btn-sm" disabled={busy || disableAll} onClick={() => onAct("/api/atlas/mark-handled", { leadId: a.leadId }, "Closed.")}>
              {busy ? <Loader2 size={13} className="spin" /> : <Check size={13} />} Mark handled
            </button>
          </>
        )}
        {a.kind === "neutral_reply" && (
          <>
            <Link href="/outreach" className="btn btn-accent btn-sm">Reply in Outreach <ArrowUpRight size={13} /></Link>
            <button className="btn btn-ghost btn-sm" disabled={busy || disableAll} onClick={() => onAct("/api/atlas/mark-handled", { leadId: a.leadId }, "Marked handled.")}>
              {busy ? <Loader2 size={13} className="spin" /> : <Check size={13} />} Mark handled
            </button>
          </>
        )}
        {a.kind === "bounce" && (
          <>
            <Link href="/leads" className="btn btn-accent btn-sm"><Wrench size={13} /> Fix contact</Link>
            {stopBtn()}
          </>
        )}
        {a.kind === "drafts_ready" && (
          <Link href="/outreach" className="btn btn-accent btn-sm">Review & approve <ArrowUpRight size={13} /></Link>
        )}
        {a.kind === "prep_failed" && (
          <>
            <button className="btn btn-accent btn-sm" disabled={busy || disableAll} onClick={() => onAct("/api/atlas/prepare", { leadIds: [a.leadId] }, "Re-prep queued.")}>
              {busy ? <Loader2 size={13} className="spin" /> : <FileEdit size={13} />} Re-prep
            </button>
            {stopBtn("Skip")}
          </>
        )}
        {a.kind === "no_contact" && (
          <>
            <Link href="/leads" className="btn btn-accent btn-sm">Enrich <ArrowUpRight size={13} /></Link>
            {stopBtn("Skip")}
          </>
        )}
        {a.kind === "stalled" && stopBtn()}
      </div>
    </div>
  );
}

function ThreadCard({
  t, busyId, onAct, expanded, onToggle, selected, onSelect, rowRef,
}: {
  t: ReturnType<typeof groupByThread>[number];
  busyId: string | null;
  onAct: (p: string, b: object, id: string, msg?: string) => void;
  expanded: boolean;
  onToggle: () => void;
  selected: boolean;
  onSelect: () => void;
  rowRef: (el: HTMLDivElement | null) => void;
}) {
  const { openLead } = useLeadDrawer();
  const lastInbound = useMemo(() => latestInbound(t.messages), [t.messages]);
  const last = t.messages[t.messages.length - 1];
  const aId = `thread-${t.threadId}`;
  const busy = busyId === aId;

  return (
    <div
      ref={rowRef}
      className="card"
      style={{
        padding: 0, marginBottom: 10,
        borderLeft: lastInbound?.sentiment === "positive" ? "3px solid var(--positive)" : lastInbound?.sentiment === "negative" ? "3px solid var(--red)" : "3px solid var(--border)",
        outline: selected ? "2px solid var(--accent)" : "none", outlineOffset: 1,
      }}
    >
      <div className="row-between" style={{ padding: "12px 14px", cursor: "pointer", alignItems: "flex-start" }} onClick={() => { onSelect(); onToggle(); }}>
        <div className="row gap-10" style={{ alignItems: "flex-start", minWidth: 0 }}>
          {expanded ? <ChevronDown size={16} style={{ marginTop: 2 }} /> : <ChevronRight size={16} style={{ marginTop: 2 }} />}
          <div style={{ minWidth: 0 }}>
            <div className="row gap-8" style={{ alignItems: "center", flexWrap: "wrap" }}>
              <span className="cell-strong">{last.company ?? "(unknown)"}</span>
              {last.contactName && <span className="cell-sub">· {last.contactName}</span>}
              {last.contactEmail && <span className="cell-sub mono fs-11">{last.contactEmail}</span>}
            </div>
            <div className="cell-sub fs-12" style={{ marginTop: 2 }}>{last.subject ?? "(no subject)"}</div>
            {lastInbound?.intentSummary && (
              <div className="fs-12 row gap-6" style={{ marginTop: 6, padding: "6px 8px", background: "var(--surface-2)", borderRadius: 6, color: "var(--text)" }}>
                <Lightbulb size={12} style={{ color: "var(--accent-strong)", flexShrink: 0, marginTop: 2 }} />
                {lastInbound.intentSummary}
              </div>
            )}
          </div>
        </div>
        <div className="row gap-6" style={{ flexShrink: 0, alignItems: "center" }}>
          {lastInbound?.sentiment && <Pill variant={SENTIMENT_VARIANT[lastInbound.sentiment]}>{lastInbound.sentiment.replace("_", " ")}</Pill>}
          <span className="cell-sub fs-11">{fmtAge(t.newestAt)}</span>
          <span className="pill pill-muted" style={{ fontSize: 10 }}>{t.messages.length} msg</span>
        </div>
      </div>

      {expanded && (
        <div style={{ borderTop: "1px solid var(--border)", padding: "10px 14px" }}>
          {t.messages.map((m) => (
            <div key={m.id} style={{ marginBottom: 12, paddingLeft: 12, borderLeft: m.direction === "inbound" ? "2px solid var(--accent)" : "2px solid var(--border)" }}>
              <div className="row gap-8" style={{ alignItems: "center", marginBottom: 4, flexWrap: "wrap" }}>
                <span className="fs-11 fw-600">{m.direction === "outbound" ? "→ You" : `← ${m.contactName ?? m.contactEmail ?? "Them"}`}</span>
                {m.status && <span className="pill pill-muted" style={{ fontSize: 10 }}>{m.status}</span>}
                {m.sentiment && <Pill variant={SENTIMENT_VARIANT[m.sentiment]}>{m.sentiment}</Pill>}
                <span className="cell-sub fs-11">{fmtAge(m.sentAt ?? m.createdAt)}</span>
              </div>
              {m.subject && m.subject !== last.subject && <div className="fs-12 fw-600" style={{ marginBottom: 4 }}>{m.subject}</div>}
              <div className="fs-13" style={{ whiteSpace: "pre-wrap", lineHeight: 1.55, color: "var(--text)" }}>{m.body ?? "(no body)"}</div>
            </div>
          ))}

          <div className="row gap-8" style={{ marginTop: 8, flexWrap: "wrap" }}>
            {lastInbound && (
              <button className="btn btn-accent btn-sm" onClick={() => last.leadId && openLead(last.leadId)}>
                <ReplyIcon size={13} /> View lead
              </button>
            )}
            {lastInbound && last.leadId && (
              <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => onAct("/api/atlas/mark-handled", { leadId: last.leadId }, aId, "Marked handled.")}>
                {busy ? <Loader2 size={13} className="spin" /> : <Check size={13} />} Mark handled
              </button>
            )}
            {last.leadId && (
              <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => onAct("/api/atlas/stop", { leadId: last.leadId }, aId, "Sequence stopped.")}>
                {busy ? <Loader2 size={13} className="spin" /> : <Square size={13} />} Stop sequence
              </button>
            )}
            <Link href="/outreach" className="btn btn-ghost btn-sm" style={{ marginLeft: "auto" }}>
              Open in Outreach <ArrowUpRight size={13} />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
