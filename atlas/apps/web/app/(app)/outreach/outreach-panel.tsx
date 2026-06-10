"use client";
import * as React from "react";
import type { Tier } from "@atlas/core";
import { TierBadge } from "@atlas/ui";
import { apiFetch } from "@/lib/api";

type Tab = "handoff" | "pipeline" | "sent" | "replies";

const SENTIMENT: Record<string, { label: string; cls: string }> = {
  positive: { label: "Positive", cls: "bg-emerald-500/15 text-emerald-400" },
  negative: { label: "Negative", cls: "bg-rose-500/15 text-rose-400" },
  neutral: { label: "Neutral", cls: "bg-muted text-muted-foreground" },
  auto_reply: { label: "Auto-reply", cls: "bg-muted text-muted-foreground" },
};

const OUTREACH_STATUS: Record<string, { label: string; cls: string }> = {
  preparing: { label: "Preparing…", cls: "bg-sky-500/15 text-sky-400" },
  enriching: { label: "Finding contact…", cls: "bg-sky-500/15 text-sky-400" },
  no_contact: { label: "No contact found", cls: "bg-rose-500/15 text-rose-400" },
  prep_failed: { label: "Prep failed — retry", cls: "bg-rose-500/15 text-rose-400" },
  drafts_ready: { label: "Ready to review", cls: "bg-amber-500/15 text-amber-300" },
  sequence_active: { label: "Sending…", cls: "bg-violet-500/15 text-violet-300" },
  awaiting_reply: { label: "Awaiting reply", cls: "bg-violet-500/15 text-violet-300" },
  replied: { label: "Replied", cls: "bg-emerald-500/15 text-emerald-400" },
  needs_handoff: { label: "Needs you", cls: "bg-emerald-500/20 text-emerald-300" },
  closed_lost: { label: "Closed", cls: "bg-muted text-muted-foreground" },
};

const ASSET_LABEL: Record<string, string> = {
  chatbot_demo: "AI chatbot demo",
  web_redesign_mockup: "Website redesign mockup",
  booking_automation_demo: "Booking automation demo",
  lead_capture_funnel: "Lead-capture funnel",
  crm_automation: "CRM automation",
  ai_content_engine: "AI content engine",
  proposal_deck: "Proposal deck",
};

export function OutreachPanel() {
  const [tab, setTab] = React.useState<Tab>("pipeline");
  const [pipeline, setPipeline] = React.useState<any[]>([]);
  const [handoff, setHandoff] = React.useState<any[]>([]);
  const [sent, setSent] = React.useState<any[]>([]);
  const [replies, setReplies] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [busy, setBusy] = React.useState<Set<string>>(new Set());
  const [msg, setMsg] = React.useState<{ text: string; error: boolean } | null>(null);
  const [gmailConnected, setGmailConnected] = React.useState<boolean | null>(null);
  // Inline draft editing.
  const [editing, setEditing] = React.useState<string | null>(null);
  const [editSubject, setEditSubject] = React.useState("");
  const [editBody, setEditBody] = React.useState("");
  // Collapsible lead cards + ad-hoc lead search.
  const [expanded, setExpanded] = React.useState<Set<string>>(new Set());
  const [searchQ, setSearchQ] = React.useState("");
  const [searchResults, setSearchResults] = React.useState<any[]>([]);
  const [searching, setSearching] = React.useState(false);

  const toggleExpanded = (id: string) =>
    setExpanded((p) => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n; });

  async function runSearch(q: string) {
    setSearchQ(q);
    if (!q.trim()) { setSearchResults([]); return; }
    setSearching(true);
    try {
      const res = await apiFetch(`/api/v1/outreach/search-leads?q=${encodeURIComponent(q.trim())}`);
      setSearchResults((await res.json()).data ?? []);
    } finally { setSearching(false); }
  }

  // Prepare (or retry) outreach for a single lead.
  async function prepareLead(leadId: string) {
    setBusyKey(`prep:${leadId}`, true);
    try {
      await apiFetch(`/api/v1/outreach/leads/${leadId}/prepare`, { method: "POST" });
      setMsg({ text: "Preparing outreach — enriching contact, picking an asset, and drafting…", error: false });
      await load("pipeline");
      if (searchQ) await runSearch(searchQ);
    } finally { setBusyKey(`prep:${leadId}`, false); }
  }

  // Load the handoff count + Gmail connection status on mount.
  React.useEffect(() => {
    apiFetch("/api/v1/outreach/handoff").then((r) => r.json()).then((b) => setHandoff(b.data ?? [])).catch(() => {});
    apiFetch("/api/v1/connectors").then((r) => r.json()).then((b) => {
      const g = (b.data ?? []).find((c: any) => c.id === "gmail");
      setGmailConnected(Boolean(g?.connected));
    }).catch(() => setGmailConnected(null));
  }, []);

  async function load(t: Tab) {
    setLoading(true);
    try {
      if (t === "handoff") {
        const res = await apiFetch("/api/v1/outreach/handoff");
        setHandoff((await res.json()).data ?? []);
      } else if (t === "pipeline") {
        const res = await apiFetch("/api/v1/outreach/pipeline");
        setPipeline((await res.json()).data ?? []);
      } else if (t === "sent") {
        const res = await apiFetch("/api/v1/outreach/sent");
        setSent((await res.json()).data ?? []);
      } else {
        const res = await apiFetch("/api/v1/outreach/replies");
        setReplies((await res.json()).data ?? []);
      }
    } finally {
      setLoading(false);
    }
  }

  React.useEffect(() => { load(tab); /* eslint-disable-next-line */ }, [tab]);

  const setBusyKey = (k: string, on: boolean) =>
    setBusy((p) => { const n = new Set(p); on ? n.add(k) : n.delete(k); return n; });

  async function approve(leadId: string) {
    setBusyKey(leadId, true); setMsg(null);
    try {
      const res = await apiFetch(`/api/v1/outreach/leads/${leadId}/approve`, { method: "POST" });
      const body = await res.json();
      if (!res.ok) setMsg({ text: body.message ?? body.error?.message ?? "Could not send.", error: true });
      else { setMsg({ text: "Approved — step 1 sent, follow-ups scheduled.", error: false }); await load("pipeline"); }
    } finally { setBusyKey(leadId, false); }
  }

  function startEdit(d: any) { setEditing(d.id); setEditSubject(d.subject ?? ""); setEditBody(d.body ?? ""); }
  async function saveEdit() {
    if (!editing) return;
    const id = editing;
    setBusyKey(id, true);
    try {
      await apiFetch(`/api/v1/outreach/drafts/${id}/edit`, { method: "POST", body: JSON.stringify({ subject: editSubject, body: editBody }) });
      setEditing(null);
      await load("pipeline");
    } finally { setBusyKey(id, false); }
  }
  function scheduleLabel(offsetDays: number | null | undefined): string {
    if (!offsetDays) return "sends immediately on approval";
    return `sends in ${offsetDays} day${offsetDays === 1 ? "" : "s"} (if no reply yet)`;
  }
  async function stop(leadId: string) {
    setBusyKey(leadId, true);
    try {
      await apiFetch(`/api/v1/outreach/leads/${leadId}/stop`, { method: "POST" });
      await load("pipeline");
    } finally { setBusyKey(leadId, false); }
  }
  async function copyText(key: string, text: string) {
    try { await navigator.clipboard.writeText(text ?? ""); setMsg({ text: "DM copied — paste it into LinkedIn.", error: false }); }
    catch { setMsg({ text: "Couldn't copy — select the text manually.", error: true }); }
  }
  async function markLinkedinSent(leadId: string, draftId: string) {
    setBusyKey(`li:${draftId}`, true);
    try {
      await apiFetch(`/api/v1/outreach/leads/${leadId}/linkedin/mark-sent`, { method: "POST", body: JSON.stringify({ draftId }) });
      setMsg({ text: "Marked as sent on LinkedIn.", error: false });
      await load("pipeline");
    } finally { setBusyKey(`li:${draftId}`, false); }
  }
  async function approveAllReady() {
    const ids = pipeline.filter((l) => l.outreachStatus === "drafts_ready" && l.contactEmail).map((l) => l.leadId);
    if (ids.length === 0) return;
    if (gmailConnected === false) { setMsg({ text: "Gmail isn't connected — connect it in Settings before sending.", error: true }); return; }
    setBusyKey("__bulk__", true); setMsg(null);
    try {
      const res = await apiFetch("/api/v1/outreach/approve-bulk", { method: "POST", body: JSON.stringify({ leadIds: ids }) });
      const body = await res.json();
      setMsg({ text: `Approved ${body.data?.approved ?? 0} of ${body.data?.total ?? ids.length}.`, error: false });
      await load("pipeline");
    } finally { setBusyKey("__bulk__", false); }
  }

  async function markHandled(leadId: string) {
    setBusyKey(leadId, true);
    try {
      await apiFetch(`/api/v1/outreach/leads/${leadId}/handled`, { method: "POST" });
      await load("handoff");
    } finally { setBusyKey(leadId, false); }
  }
  async function pollNow() {
    setBusyKey("__poll__", true);
    try {
      await apiFetch("/api/v1/outreach/poll-replies", { method: "POST" });
      await load(tab === "handoff" ? "handoff" : "replies");
    } finally { setBusyKey("__poll__", false); }
  }

  const ready = pipeline.filter((l) => l.outreachStatus === "drafts_ready");
  // The search box filters the prepared pipeline (so already-generated leads are findable),
  // and the server lookup below surfaces NOT-yet-prepared leads you can prepare.
  const pipelineQuery = searchQ.trim().toLowerCase();
  const visiblePipeline = pipelineQuery
    ? pipeline.filter((l: any) =>
        (l.companyName ?? "").toLowerCase().includes(pipelineQuery) ||
        (l.domain ?? "").toLowerCase().includes(pipelineQuery),
      )
    : pipeline;
  const pipelineIds = new Set(pipeline.map((l: any) => l.leadId));
  const TABS: { key: Tab; label: string; count?: number }[] = [
    { key: "handoff", label: "Needs you", count: handoff.length },
    { key: "pipeline", label: "Pipeline", count: pipeline.length },
    { key: "sent", label: "Sent" },
    { key: "replies", label: "Replies" },
  ];

  return (
    <div className="space-y-4">
      <nav className="flex items-center gap-1 border-b border-border">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`border-b-2 px-4 py-2 text-sm transition-colors ${
              tab === t.key ? "border-foreground text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {t.label}
            {t.count ? <span className="ml-1.5 rounded-full bg-muted px-1.5 py-0.5 text-[10px]">{t.count}</span> : null}
          </button>
        ))}
        {tab === "pipeline" && ready.length > 0 && (
          <button
            onClick={approveAllReady}
            disabled={busy.has("__bulk__")}
            className="ml-auto rounded-md border border-emerald-500/40 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50"
          >
            {busy.has("__bulk__") ? "Approving…" : `Approve & send all ready (${ready.filter((l) => l.contactEmail).length})`}
          </button>
        )}
        {(tab === "handoff" || tab === "replies") && (
          <button
            onClick={pollNow}
            disabled={busy.has("__poll__")}
            title="Check Gmail for new replies now (otherwise auto every 10 min)"
            className="ml-auto rounded-md border border-sky-500/40 bg-sky-500/10 px-3 py-1 text-xs font-medium text-sky-300 hover:bg-sky-500/20 disabled:opacity-50"
          >
            {busy.has("__poll__") ? "Checking…" : "Check for replies"}
          </button>
        )}
      </nav>

      {gmailConnected === false && (
        <div className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
          Gmail isn't connected — you can prepare & review drafts, but “Approve & send” won't work until you
          connect a Gmail account in <a href="/settings" className="underline">Settings Connectors</a>.
        </div>
      )}
      {msg && (
        <p className={`rounded-md border px-3 py-2 text-xs ${msg.error ? "border-rose-500/30 bg-rose-500/[0.06] text-rose-300" : "border-emerald-500/30 bg-emerald-500/[0.06] text-emerald-300"}`}>
          {msg.text}
        </p>
      )}

      {loading && <div className="py-12 text-center text-sm text-muted-foreground">Loading…</div>}

      {!loading && tab === "handoff" && (
        <div className="space-y-3">
          {handoff.length === 0 ? (
            <p className="py-12 text-center text-sm text-muted-foreground">
              No handoffs yet. When a prospect replies positively, the sequence stops and they appear here for you to take over.
            </p>
          ) : handoff.map((l: any) => (
            <div key={l.leadId} className="rounded-xl border border-emerald-500/30 bg-emerald-500/[0.05] p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <TierBadge tier={l.tier as Tier} />
                  <span className="text-sm font-medium">{l.companyName}</span>
                  {l.contactEmail && <span className="text-xs text-muted-foreground">{l.contactEmail}</span>}
                </div>
                <button onClick={() => markHandled(l.leadId)} disabled={busy.has(l.leadId)}
                  className="rounded-md bg-primary px-3 py-1 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50">
                  {busy.has(l.leadId) ? "…" : "Mark handled"}
                </button>
              </div>
              {l.reply && (
                <div className="mt-3 rounded-lg border border-border bg-card p-3">
                  <div className="flex items-center gap-2">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] ${SENTIMENT[l.reply.sentiment]?.cls ?? ""}`}>
                      {SENTIMENT[l.reply.sentiment]?.label ?? l.reply.sentiment}
                    </span>
                    {l.reply.subject && <span className="text-xs font-medium">{l.reply.subject}</span>}
                  </div>
                  {l.reply.summary && <div className="mt-1 text-xs text-emerald-400/80">{l.reply.summary}</div>}
                  <div className="mt-1 line-clamp-4 whitespace-pre-wrap text-sm text-muted-foreground">{l.reply.body}</div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {!loading && tab === "pipeline" && (
        <div className="space-y-3">
          {/* Search any analyzed lead and prepare outreach for it */}
          <div className="relative">
            <input
              value={searchQ}
              onChange={(e) => runSearch(e.target.value)}
              placeholder="Search outreach by company or domain (filters the list below)…"
              className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
            />
            {searchQ && (
              <button onClick={() => runSearch("")} className="absolute right-2 top-1/2 -translate-y-1/2 rounded px-2 py-0.5 text-xs text-muted-foreground hover:bg-muted">
                Clear
              </button>
            )}
          </div>
          {searchQ && (() => {
            // Lookup is only for leads NOT already in the pipeline (those show as filtered cards below).
            const toPrepare = searchResults.filter((r: any) => !pipelineIds.has(r.leadId));
            if (searching) return <div className="rounded-lg border border-border bg-card p-2 px-2 py-2 text-xs text-muted-foreground">Searching…</div>;
            if (toPrepare.length === 0) return null;
            return (
              <div className="space-y-1 rounded-lg border border-border bg-card p-2">
                <div className="px-2 pb-1 text-[10px] uppercase tracking-wide text-muted-foreground">Not in outreach yet — prepare:</div>
                {toPrepare.map((r: any) => (
                  <div key={r.leadId} className="flex items-center justify-between gap-2 rounded px-2 py-1.5 hover:bg-muted/30">
                    <div className="flex min-w-0 items-center gap-2 text-sm">
                      <TierBadge tier={r.tier as Tier} />
                      <span className="truncate font-medium">{r.companyName}</span>
                    </div>
                    {r.analysisStatus !== "done" ? (
                      <span className="text-[10px] text-muted-foreground">analyze first</span>
                    ) : (
                      <button onClick={() => prepareLead(r.leadId)} disabled={busy.has(`prep:${r.leadId}`)}
                        className="shrink-0 rounded-md border border-violet-500/40 bg-violet-500/10 px-2 py-1 text-[10px] font-medium text-violet-300 hover:bg-violet-500/20 disabled:opacity-50">
                        {busy.has(`prep:${r.leadId}`) ? "…" : "Prepare outreach"}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            );
          })()}

          {pipeline.length === 0 ? (
            <p className="py-12 text-center text-sm text-muted-foreground">
              No outreach yet. Analyze leads, then use “Prepare outreach” on the Leads page (qualified leads are auto-prepared).
            </p>
          ) : visiblePipeline.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No prepared lead matches “{searchQ}”. {pipelineQuery ? "If it hasn't been prepared yet, use the list above to prepare it." : ""}
            </p>
          ) : visiblePipeline.map((l: any) => {
            const st = OUTREACH_STATUS[l.outreachStatus] ?? { label: l.outreachStatus, cls: "bg-muted text-muted-foreground" };
            const asset = l.suggestedAsset;
            const canApprove = l.outreachStatus === "drafts_ready" && l.contactEmail;
            const inSequence = ["sequence_active", "awaiting_reply"].includes(l.outreachStatus);
            const failed = l.outreachStatus === "prep_failed" || l.outreachStatus === "no_contact";
            // Auto-expand matches when actively searching a small result set, so drafts are visible.
            const isOpen = expanded.has(l.leadId) || (!!pipelineQuery && visiblePipeline.length <= 8);
            return (
              <div key={l.leadId} className="rounded-xl border border-border bg-card p-4">
                <div className="flex cursor-pointer items-center justify-between gap-2" onClick={() => toggleExpanded(l.leadId)}>
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="font-mono text-muted-foreground" style={{ display: "inline-block", width: 12 }}>{isOpen ? "-" : "+"}</span>
                    <TierBadge tier={l.tier as Tier} />
                    <span className="truncate text-sm font-medium">{l.companyName}</span>
                    {l.contactEmail ? (
                      <span className="hidden truncate text-xs text-muted-foreground sm:inline">{l.contactEmail}{l.emailStatus === "risky" && " (guessed)"}</span>
                    ) : (
                      <span className="text-xs text-rose-400">no email</span>
                    )}
                    {!isOpen && asset && (
                      <span className="hidden truncate text-[10px] text-violet-300/80 lg:inline">· {ASSET_LABEL[asset.type] ?? asset.title}</span>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] ${st.cls}`}>{st.label}</span>
                    {failed && (
                      <button onClick={(e) => { e.stopPropagation(); prepareLead(l.leadId); }} disabled={busy.has(`prep:${l.leadId}`)}
                        className="rounded-md border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-[10px] font-medium text-amber-300 hover:bg-amber-500/20 disabled:opacity-50">
                        {busy.has(`prep:${l.leadId}`) ? "…" : "Retry"}
                      </button>
                    )}
                    {canApprove && (
                      <button onClick={(e) => { e.stopPropagation(); approve(l.leadId); }} disabled={busy.has(l.leadId)}
                        className="rounded-md bg-primary px-3 py-1 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50">
                        {busy.has(l.leadId) ? "Starting…" : "Approve & send"}
                      </button>
                    )}
                    {inSequence && (
                      <button onClick={(e) => { e.stopPropagation(); stop(l.leadId); }} disabled={busy.has(l.leadId)}
                        className="rounded-md border border-rose-500/40 bg-rose-500/10 px-2 py-1 text-[10px] text-rose-300 hover:bg-rose-500/20 disabled:opacity-50">
                        Stop
                      </button>
                    )}
                  </div>
                </div>

                {/* Asset suggestion — what we should build to win them */}
                {isOpen && asset && (
                  <div className="mt-3 rounded-lg border border-violet-500/30 bg-violet-500/[0.06] px-3 py-2">
                    <div className="text-xs font-medium text-violet-300">
                      Build to win: {ASSET_LABEL[asset.type] ?? asset.title ?? asset.type}
                      {asset.effort && <span className="ml-2 text-[10px] text-muted-foreground">({asset.effort} effort)</span>}
                    </div>
                    {asset.why && <div className="mt-0.5 text-xs text-muted-foreground">{asset.why}</div>}
                  </div>
                )}

                {/* Sequence plan — one multi-channel timeline (auto emails + manual LinkedIn) */}
                {isOpen && (l.drafts ?? []).length > 0 && (() => {
                  const ordered = [...l.drafts].sort(
                    (a: any, b: any) => (a.sendOffsetDays ?? 0) - (b.sendOffsetDays ?? 0) || (a.channel === "email" ? 0 : 1) - (b.channel === "email" ? 0 : 1) || a.step - b.step,
                  );
                  const emailCount = ordered.filter((d: any) => d.channel === "email").length;
                  const liCount = ordered.length - emailCount;
                  return (
                    <div className="mt-3 space-y-2">
                      <div className="text-[11px] uppercase tracking-wide text-muted-foreground">
                        Plan: {emailCount} email{emailCount === 1 ? "" : "s"}{liCount ? ` + ${liCount} LinkedIn` : ""} over one timeline — emails auto-send, LinkedIn you send yourself
                      </div>
                      {ordered.map((d: any) => {
                        const isLi = d.channel !== "email";
                        return (
                        <div key={d.id} className={`rounded-lg border p-3 ${isLi ? "border-sky-500/30 bg-sky-500/[0.04]" : "border-border/60"}`}>
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] uppercase">{isLi ? "LinkedIn" : "email"}</span>
                              <span className="rounded bg-muted/60 px-1.5 py-0.5 text-[10px] text-muted-foreground">Day {d.sendOffsetDays ?? 0}</span>
                              {isLi && d.variant === "connect" && <span className="text-[10px] text-sky-300/80">connection request</span>}
                              {isLi && d.variant === "dm" && <span className="text-[10px] text-sky-300/80">direct message</span>}
                              {!isLi && <span className="text-muted-foreground">Step {d.step}</span>}
                              {!isLi && (
                                d.status === "sent" ? (
                                  <span className="rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] text-emerald-400">
                                    Sent{d.sentAt ? ` ${new Date(d.sentAt).toLocaleDateString()}` : ""}
                                  </span>
                                ) : d.status === "scheduled" ? (
                                  <span className="rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-300">
                                    Scheduled{d.sendAt ? ` ${new Date(d.sendAt).toLocaleDateString()}` : ""}
                                  </span>
                                ) : (
                                  <span className="text-muted-foreground">{scheduleLabel(d.sendOffsetDays)}</span>
                                )
                              )}
                              {isLi && (
                                d.status === "sent" ? (
                                  <span className="rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] text-emerald-400">
                                    Sent{d.sentAt ? ` ${new Date(d.sentAt).toLocaleDateString()}` : ""}
                                  </span>
                                ) : (
                                  <span className="rounded-full bg-sky-500/15 px-1.5 py-0.5 text-[10px] text-sky-300">Manual — you send</span>
                                )
                              )}
                            </div>
                            {d.status !== "sent" && editing !== d.id && (
                              <button onClick={() => startEdit(d)} className="text-[10px] text-sky-300 hover:underline">Edit</button>
                            )}
                          </div>

                          {editing === d.id ? (
                            <div className="mt-2 space-y-2">
                              {d.channel === "email" && (
                                <input
                                  value={editSubject}
                                  onChange={(e) => setEditSubject(e.target.value)}
                                  placeholder="Subject"
                                  className="block w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm outline-none focus:ring-1 focus:ring-ring"
                                />
                              )}
                              <textarea
                                value={editBody}
                                onChange={(e) => setEditBody(e.target.value)}
                                rows={7}
                                className="block w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm outline-none focus:ring-1 focus:ring-ring"
                              />
                              <div className="flex gap-2">
                                <button onClick={saveEdit} disabled={busy.has(d.id)}
                                  className="rounded-md bg-primary px-3 py-1 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50">
                                  {busy.has(d.id) ? "Saving…" : "Save"}
                                </button>
                                <button onClick={() => setEditing(null)} className="rounded-md border border-border px-3 py-1 text-xs hover:bg-muted">
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            <>
                              {d.subject && <div className="mt-1 text-sm font-medium">{d.subject}</div>}
                              <div className="mt-1 line-clamp-3 whitespace-pre-wrap text-sm text-muted-foreground">{d.body}</div>
                              {d.evidence && <div className="mt-1 text-[11px] text-emerald-400/80">Personalization: {d.evidence}</div>}
                              {isLi && d.status !== "sent" && (
                                <div className="mt-2 flex flex-wrap items-center gap-2">
                                  {l.linkedinUrl ? (
                                    <a href={l.linkedinUrl} target="_blank" rel="noreferrer"
                                      className="rounded-md border border-sky-500/40 bg-sky-500/10 px-2 py-1 text-[10px] font-medium text-sky-300 hover:bg-sky-500/20">
                                      Open profile ↗
                                    </a>
                                  ) : (
                                    <span className="text-[10px] text-rose-400">No LinkedIn URL — run “Find contact details” on the lead</span>
                                  )}
                                  <a href="https://www.linkedin.com/messaging/" target="_blank" rel="noreferrer"
                                    className="rounded-md border border-border px-2 py-1 text-[10px] hover:bg-muted">
                                    Open messaging ↗
                                  </a>
                                  <button onClick={() => copyText(d.id, d.body)}
                                    className="rounded-md border border-border px-2 py-1 text-[10px] hover:bg-muted">
                                    Copy text
                                  </button>
                                  <button onClick={() => markLinkedinSent(l.leadId, d.id)} disabled={busy.has(`li:${d.id}`)}
                                    className="rounded-md bg-primary px-2 py-1 text-[10px] font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50">
                                    {busy.has(`li:${d.id}`) ? "…" : "Mark as sent"}
                                  </button>
                                </div>
                              )}
                            </>
                          )}
                        </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>
            );
          })}
        </div>
      )}

      {!loading && tab === "sent" && (
        <div className="space-y-3">
          {sent.length === 0 ? (
            <p className="py-12 text-center text-sm text-muted-foreground">No emails sent yet.</p>
          ) : sent.map((e: any) => (
            <div key={e.id} className="rounded-xl border border-border bg-card p-4">
              <div className="flex items-center justify-between">
                <div className="text-sm font-medium">{e.subject ?? "(no subject)"}</div>
                <span className={`rounded-full px-2 py-0.5 text-[10px] ${
                  e.status === "sent" ? "bg-emerald-500/15 text-emerald-400" :
                  e.status === "replied" ? "bg-sky-500/15 text-sky-400" :
                  "bg-rose-500/15 text-rose-400"
                }`}>{e.status}</span>
              </div>
              <div className="mt-1 text-xs text-muted-foreground">{e.sentAt ? new Date(e.sentAt).toLocaleString() : "—"}</div>
              <div className="mt-2 line-clamp-2 text-sm text-muted-foreground">{e.body}</div>
            </div>
          ))}
        </div>
      )}

      {!loading && tab === "replies" && (
        <div className="space-y-3">
          {replies.length === 0 ? (
            <p className="py-12 text-center text-sm text-muted-foreground">No replies yet.</p>
          ) : replies.map((e: any) => (
            <div key={e.id} className="rounded-xl border border-border bg-card p-4">
              <div className="flex items-center gap-2">
                {e.sentiment && (
                  <span className={`rounded-full px-2 py-0.5 text-[10px] ${SENTIMENT[e.sentiment]?.cls ?? ""}`}>
                    {SENTIMENT[e.sentiment]?.label ?? e.sentiment}
                  </span>
                )}
                <span className="text-sm font-medium">{e.subject ?? "(no subject)"}</span>
              </div>
              {e.intentSummary && <div className="mt-1 text-xs text-muted-foreground">{e.intentSummary}</div>}
              <div className="mt-1 text-xs text-muted-foreground">{e.createdAt ? new Date(e.createdAt).toLocaleString() : "—"}</div>
              <div className="mt-2 text-sm text-muted-foreground">{e.body}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
