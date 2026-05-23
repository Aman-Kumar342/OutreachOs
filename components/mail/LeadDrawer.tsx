"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Target, Package, Mail, Activity as ActivityIcon, Loader2, Check, Square,
  DollarSign, Clock, CheckCircle2,
} from "lucide-react";
import { Drawer } from "@/components/ui/Drawer";
import { Pill } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/Toast";
import type { LeadDetail } from "@/lib/atlas/mail";
import type { LeadOffer } from "@/lib/db/types";

type Ctx = { openLead: (leadId: string) => void };
const LeadDrawerCtx = createContext<Ctx | null>(null);

export function useLeadDrawer(): Ctx {
  const ctx = useContext(LeadDrawerCtx);
  if (!ctx) return { openLead: () => {} };
  return ctx;
}

const SENTIMENT_VARIANT: Record<string, "pos" | "red" | "muted" | "amber"> = {
  positive: "pos", negative: "red", neutral: "muted", auto_reply: "amber",
};
const STATUS_VARIANT: Record<string, "pos" | "accent" | "amber" | "red" | "blue" | "muted"> = {
  drafts_ready: "accent", preparing: "amber", enriching: "amber", sequence_active: "blue",
  awaiting_reply: "blue", replied: "pos", needs_handoff: "pos", no_contact: "red",
  prep_failed: "red", closed_lost: "muted", handed_off: "pos",
};

function fmtTime(ts: string | null) {
  if (!ts) return "";
  const ms = Date.now() - new Date(ts).getTime();
  const h = Math.floor(ms / 3600_000);
  if (h < 1) return "just now";
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return d < 30 ? `${d}d ago` : new Date(ts).toISOString().slice(0, 10);
}

export function LeadDrawerProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { toast } = useToast();
  const [leadId, setLeadId] = useState<string | null>(null);
  const [detail, setDetail] = useState<LeadDetail | null>(null);
  const [offer, setOffer] = useState<LeadOffer | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);

  const openLead = useCallback((id: string) => setLeadId(id), []);
  const close = useCallback(() => { setLeadId(null); setDetail(null); setOffer(null); }, []);

  useEffect(() => {
    if (!leadId) return;
    setLoading(true);
    fetch(`/api/mail/lead/${encodeURIComponent(leadId)}`)
      .then((r) => r.json())
      .then((d) => { setDetail(d.detail); setOffer(d.offer ?? null); })
      .catch(() => setDetail(null))
      .finally(() => setLoading(false));
  }, [leadId]);

  async function act(path: string, msg: string) {
    if (!detail || busy) return;
    setBusy(true);
    try {
      const r = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ leadId: detail.leadId }) }).then((x) => x.json());
      if (r.ok) { toast(msg, "success"); router.refresh(); close(); }
      else toast(r.error ?? "Action failed", "error");
    } catch (e) { toast((e as Error).message, "error"); }
    finally { setBusy(false); }
  }

  const d = detail;

  return (
    <LeadDrawerCtx.Provider value={{ openLead }}>
      {children}
      <Drawer
        open={!!leadId}
        onClose={close}
        title={d?.company ?? (loading ? "Loading…" : "Lead")}
        sub={d ? [d.contactName, d.contactEmail].filter(Boolean).join(" · ") : undefined}
        footer={
          d ? (
            <>
              <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => act("/api/atlas/stop", "Sequence stopped.")}>
                {busy ? <Loader2 size={13} className="spin" /> : <Square size={13} />} Stop sequence
              </button>
              <button className="btn btn-accent btn-sm" disabled={busy} onClick={() => act("/api/atlas/mark-handled", "Marked handled.")}>
                {busy ? <Loader2 size={13} className="spin" /> : <Check size={13} />} Mark handled
              </button>
            </>
          ) : undefined
        }
      >
        {loading && <div className="text-muted fs-13" style={{ padding: "30px 0", textAlign: "center" }}><Loader2 size={22} className="spin" style={{ opacity: 0.5 }} /></div>}
        {!loading && d && (
          <div className="stack">
            <div className="row gap-8" style={{ flexWrap: "wrap" }}>
              {d.tier && <Pill variant="muted">{d.tier}</Pill>}
              {d.outreachStatus && <Pill variant={STATUS_VARIANT[d.outreachStatus] ?? "muted"}>{d.outreachStatus.replace(/_/g, " ")}</Pill>}
              {d.title && <span className="cell-sub">{d.title}</span>}
            </div>

            {/* Gap */}
            <Section icon={<Target size={13} />} label="Gap">
              {d.suggestedAsset?.title || d.suggestedAsset?.description || d.topOpportunities.length > 0 ? (
                <div className="fs-13">
                  {d.suggestedAsset?.title && <div className="fw-600">{d.suggestedAsset.title}</div>}
                  {d.suggestedAsset?.description && <div className="text-muted" style={{ marginTop: 3 }}>{d.suggestedAsset.description}</div>}
                  {d.topOpportunities.slice(0, 3).map((o: any, i) => (
                    <div key={i} className="text-muted" style={{ marginTop: 3 }}>• {o?.title ?? o?.painPoint ?? o?.recommendedService ?? JSON.stringify(o).slice(0, 80)}</div>
                  ))}
                </div>
              ) : <Empty>No gap analysis yet. Ask Claude Code to <span className="mono">find gaps</span>.</Empty>}
            </Section>

            {/* Offer */}
            <Section icon={<Package size={13} />} label="Offer">
              {offer ? (
                <div className="fs-13">
                  <div className="fw-600">{offer.name}</div>
                  <div className="text-muted" style={{ marginTop: 3 }}>{offer.scope}</div>
                  <div className="row gap-10 mono fs-12" style={{ marginTop: 5 }}>
                    <span className="row gap-4"><DollarSign size={12} /> {offer.setup.toLocaleString("en-US")} setup</span>
                    {offer.monthly > 0 && <span>{offer.monthly.toLocaleString("en-US")}/mo</span>}
                    {offer.proofRef && <span className="pill pill-muted" style={{ fontSize: 10 }}>{offer.proofRef}</span>}
                  </div>
                </div>
              ) : <Empty>No offer yet. Ask Claude Code to <span className="mono">generate offers</span>.</Empty>}
            </Section>

            {/* Conversation */}
            <Section icon={<Mail size={13} />} label={`Conversation (${d.emails.length})`}>
              {d.emails.length === 0 && <Empty>No emails yet.</Empty>}
              <div className="col gap-8">
                {d.emails.map((m) => (
                  <div key={m.id} style={{ paddingLeft: 10, borderLeft: m.direction === "inbound" ? "2px solid var(--accent)" : "2px solid var(--border)" }}>
                    <div className="row gap-8" style={{ alignItems: "center", flexWrap: "wrap", marginBottom: 2 }}>
                      <span className="fs-11 fw-600">{m.direction === "outbound" ? "→ You" : `← ${m.contactName ?? "Them"}`}</span>
                      {m.sentiment && <Pill variant={SENTIMENT_VARIANT[m.sentiment] ?? "muted"}>{m.sentiment}</Pill>}
                      {m.status && <span className="pill pill-muted" style={{ fontSize: 10 }}>{m.status}</span>}
                      <span className="cell-sub fs-11">{fmtTime(m.sentAt ?? m.createdAt)}</span>
                    </div>
                    {m.subject && <div className="fs-12 fw-600">{m.subject}</div>}
                    <div className="fs-12 text-muted" style={{ whiteSpace: "pre-wrap", lineHeight: 1.5 }}>{(m.body ?? "").slice(0, 600)}</div>
                  </div>
                ))}
              </div>
            </Section>

            {/* Activity */}
            <Section icon={<ActivityIcon size={13} />} label="Activity">
              {d.activities.length === 0 && <Empty>No activity recorded.</Empty>}
              <div className="col gap-4">
                {d.activities.map((a) => (
                  <div key={a.id} className="row gap-6 fs-12" style={{ alignItems: "center" }}>
                    {a.verb.includes("sent") ? <CheckCircle2 size={11} style={{ color: "var(--positive)" }} /> : <Clock size={11} style={{ color: "var(--muted)" }} />}
                    <span className="fw-600">{a.verb.replace(/_/g, " ")}</span>
                    <span className="cell-sub" style={{ marginLeft: "auto" }}>{fmtTime(a.createdAt)}</span>
                  </div>
                ))}
              </div>
            </Section>

            <div className="cell-sub fs-11" style={{ marginTop: 4 }}>
              Offers + drafts are generated by Claude Code on request. Use the Outbox to review and send.
            </div>
          </div>
        )}
        {!loading && !d && <div className="text-muted fs-13" style={{ padding: "20px 0" }}>Couldn&apos;t load this lead.</div>}
      </Drawer>
    </LeadDrawerCtx.Provider>
  );
}

function Section({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="row gap-6" style={{ marginBottom: 6, color: "var(--accent-strong)" }}>
        {icon}<span className="eyebrow">{label}</span>
      </div>
      {children}
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <div className="fs-12 text-faint">{children}</div>;
}
