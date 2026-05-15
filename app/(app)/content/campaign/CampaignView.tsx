"use client";

import { useState } from "react";
import {
  Copy, Check, ShieldCheck, Heart, Linkedin, Twitter, MessageCircle,
  Mail, Filter, Sparkles, ChevronDown, Clapperboard,
} from "lucide-react";
import { Pill } from "@/components/ui/primitives";
import type {
  CampaignSocial, CampaignEmails, CampaignOffers, CampaignPlaybook, CampaignCompliance,
  CampaignPost, CampaignSegment, CampaignSequence, CampaignOffer, PillVariant,
} from "@/lib/db/types";

const TIER_VARIANT: Record<string, PillVariant> = { T1: "blue", T2: "accent", T3: "pos", T4: "amber" };

const CHANNEL_ICON: Record<string, React.ReactNode> = {
  linkedin: <Linkedin size={11} />, x: <Twitter size={11} />, reddit: <MessageCircle size={11} />,
};

function CopyBtn({ text, label = "Copy" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button className="btn btn-ghost btn-sm" onClick={() => navigator.clipboard?.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1200); })}>
      {done ? <Check size={13} /> : <Copy size={13} />} {done ? "Copied" : label}
    </button>
  );
}

function GateBanner({ text }: { text: string }) {
  return (
    <div className="card" style={{ padding: 12, marginBottom: 16, borderLeft: "3px solid var(--red)" }}>
      <div className="row gap-8" style={{ alignItems: "flex-start" }}>
        <ShieldCheck size={15} style={{ color: "var(--red)", marginTop: 1, flexShrink: 0 }} />
        <span className="fs-12 text-muted">{text}</span>
      </div>
    </div>
  );
}

function PostCard({ p }: { p: CampaignPost }) {
  return (
    <div className="card" style={{ padding: 16, marginBottom: 12, borderLeft: "3px solid var(--amber)" }}>
      <div className="row-between" style={{ marginBottom: 10 }}>
        <div className="row gap-8" style={{ alignItems: "center", flexWrap: "wrap" }}>
          <span className="pill pill-muted" style={{ fontSize: 10, textTransform: "capitalize" }}>{CHANNEL_ICON[p.channel]} {p.channel}</span>
          <span className="pill pill-muted" style={{ fontSize: 10 }}>{p.format}</span>
          <span className="pill pill-blue" style={{ fontSize: 10 }}>{p.angle}</span>
          {p.needsApproval && <Pill variant="amber">draft</Pill>}
        </div>
        <CopyBtn text={p.body} label="Copy post" />
      </div>
      <div className="fs-14 fw-600" style={{ marginBottom: 8, lineHeight: 1.45 }}>{p.hook}</div>
      <div className="fs-13 text-muted" style={{ whiteSpace: "pre-wrap", lineHeight: 1.55 }}>{p.body}</div>
      <div style={{ marginTop: 12, padding: "10px 12px", background: "var(--surface-2, rgba(255,255,255,0.02))", borderRadius: 8 }}>
        <div className="row gap-6 fs-12" style={{ alignItems: "flex-start", color: "var(--pink, #e879a7)" }}>
          <Heart size={13} style={{ marginTop: 1, flexShrink: 0 }} />
          <span><span className="fw-600">Emotional core:</span> {p.emotionalCore}</span>
        </div>
      </div>
      <div className="row gap-6 fs-12" style={{ marginTop: 10, flexWrap: "wrap" }}>
        <span><span className="fw-600 text-pos">Good fit:</span> <span className="text-muted">{p.goodFit}</span></span>
      </div>
      <div className="row gap-6 fs-12" style={{ marginTop: 4, flexWrap: "wrap" }}>
        <span><span className="fw-600 text-muted">Not a fit:</span> <span className="text-muted">{p.notAFit}</span></span>
      </div>
    </div>
  );
}

function SegmentBlock({ s }: { s: CampaignSegment }) {
  return (
    <div style={{ marginBottom: 26 }}>
      <div className="row-between" style={{ marginBottom: 12 }}>
        <div className="row gap-8" style={{ alignItems: "center", flexWrap: "wrap" }}>
          <span className="section-title" style={{ textTransform: "capitalize" }}>{s.segment.replace(/-/g, " ")}</span>
          <Pill variant={TIER_VARIANT[s.tier] ?? "muted"}>{s.tier}</Pill>
          <span className="cell-sub">proof: {s.proofRef === "NONE" ? "none (empathy-led)" : s.proofRef}</span>
        </div>
      </div>
      {s.posts.map((p) => <PostCard key={p.id} p={p} />)}
      <details className="card" style={{ padding: 14 }}>
        <summary className="row gap-8 fs-13 fw-600" style={{ cursor: "pointer", alignItems: "center" }}>
          <Clapperboard size={14} /> {s.videoScript.title} <span className="cell-sub">({s.videoScript.durationSec}s {s.videoScript.platform})</span>
        </summary>
        <div style={{ marginTop: 12 }}>
          {s.videoScript.scenes.map((sc, i) => (
            <div key={i} className="row gap-8" style={{ marginBottom: 10, alignItems: "flex-start" }}>
              <span className="pill pill-muted" style={{ fontSize: 10, flexShrink: 0, minWidth: 96 }}>{sc.beat}</span>
              <div style={{ minWidth: 0 }}>
                <div className="fs-13" style={{ lineHeight: 1.5 }}>{sc.voiceover}</div>
                <div className="cell-sub" style={{ marginTop: 2 }}>on-screen: {sc.onScreen}</div>
              </div>
            </div>
          ))}
        </div>
      </details>
    </div>
  );
}

function SequenceCard({ q }: { q: CampaignSequence }) {
  return (
    <div className="card" style={{ padding: 18, marginBottom: 16 }}>
      <div className="row-between" style={{ marginBottom: 6 }}>
        <div className="row gap-8" style={{ alignItems: "center", flexWrap: "wrap" }}>
          <Mail size={14} />
          <span className="fs-14 fw-650">{q.sequenceName}</span>
          <Pill variant={TIER_VARIANT[q.tier] ?? "muted"}>{q.tier}</Pill>
          <span className="pill pill-muted" style={{ fontSize: 10 }}>{q.channel}</span>
          {q.needsApproval && <Pill variant="amber">draft</Pill>}
        </div>
      </div>
      <div className="cell-sub" style={{ marginBottom: 14 }}><span className="fw-600 text-accent">Trigger:</span> {q.trigger}</div>

      <div style={{ borderLeft: "2px solid var(--border, rgba(255,255,255,0.08))", paddingLeft: 16, marginLeft: 4 }}>
        {q.touches.map((t) => (
          <div key={t.step} style={{ marginBottom: 16, position: "relative" }}>
            <span style={{ position: "absolute", left: -22, top: 2, width: 10, height: 10, borderRadius: "50%", background: "var(--accent)" }} />
            <div className="row gap-8" style={{ alignItems: "center", marginBottom: 4, flexWrap: "wrap" }}>
              <span className="pill pill-accent" style={{ fontSize: 10 }}>Step {t.step}</span>
              <span className="cell-sub">Day {t.day} · {t.channel}</span>
              <span className="cell-sub">· {t.purpose}</span>
              <span style={{ marginLeft: "auto" }}><CopyBtn text={(t.subject ? `Subject: ${t.subject}\n\n` : "") + t.body} label="Copy" /></span>
            </div>
            {t.subject && <div className="fs-13 fw-600" style={{ marginBottom: 4 }}>Subject: {t.subject}</div>}
            <div className="fs-13 text-muted" style={{ whiteSpace: "pre-wrap", lineHeight: 1.55 }}>{t.body}</div>
            <div className="fs-12" style={{ marginTop: 6 }}><span className="fw-600 text-pos">CTA:</span> {t.cta}</div>
          </div>
        ))}
      </div>

      <details style={{ marginTop: 8 }}>
        <summary className="fs-12 fw-600" style={{ cursor: "pointer" }}>Reply handlers ({q.replyHandlers.length})</summary>
        <div style={{ marginTop: 10 }}>
          {q.replyHandlers.map((r, i) => (
            <div key={i} style={{ marginBottom: 10 }}>
              <div className="fs-12 fw-600 text-muted">“{r.objection}”</div>
              <div className="fs-13" style={{ lineHeight: 1.5 }}>{r.response}</div>
            </div>
          ))}
        </div>
      </details>
    </div>
  );
}

function OfferBlock({ o }: { o: CampaignOffer }) {
  return (
    <div className="card" style={{ padding: 18, marginBottom: 16 }}>
      <div className="fs-14 fw-650" style={{ marginBottom: 14 }}>{o.title}</div>
      <div className="row gap-8" style={{ flexWrap: "wrap", marginBottom: 16 }}>
        {o.funnelStages.map((st, i) => (
          <div key={st.offerId} className="card" style={{ padding: 12, flex: "1 1 180px", minWidth: 180, borderTop: "2px solid var(--accent)" }}>
            <div className="row gap-6" style={{ alignItems: "center", marginBottom: 4 }}>
              <span className="pill pill-accent" style={{ fontSize: 10 }}>{i + 1}</span>
              <span className="fs-13 fw-600">{st.name}</span>
            </div>
            <div className="mono fs-12 text-pos" style={{ marginBottom: 6 }}>{st.price}</div>
            <div className="cell-sub" style={{ marginBottom: 6 }}>{st.goal}</div>
            <div className="fs-11 text-muted"><span className="fw-600">CTA:</span> {st.cta}</div>
            <div className="fs-11 text-muted" style={{ marginTop: 2 }}><span className="fw-600">Asset:</span> {st.asset}</div>
          </div>
        ))}
      </div>

      <div className="card" style={{ padding: 12, marginBottom: 14, borderLeft: "3px solid var(--amber)" }}>
        <div className="fs-12 fw-600" style={{ marginBottom: 4 }}>Scarcity (real, stated plainly)</div>
        <div className="fs-12 text-muted" style={{ lineHeight: 1.5 }}>{o.scarcityMechanic}</div>
      </div>

      {o.perTierPath?.length > 0 && (
        <div style={{ marginBottom: 12 }}>
          <div className="section-title" style={{ marginBottom: 8 }}>Per-tier path</div>
          {o.perTierPath.map((pt) => (
            <div key={pt.tier} className="row gap-8" style={{ marginBottom: 8, alignItems: "flex-start" }}>
              <Pill variant={TIER_VARIANT[pt.tier] ?? "muted"}>{pt.tier}</Pill>
              <span className="fs-12 text-muted" style={{ lineHeight: 1.5 }}>{pt.path}</span>
            </div>
          ))}
        </div>
      )}

      {o.salesScripts?.length > 0 && (
        <details>
          <summary className="fs-12 fw-600" style={{ cursor: "pointer" }}>Sales scripts ({o.salesScripts.length})</summary>
          <div style={{ marginTop: 10 }}>
            {o.salesScripts.map((s, i) => (
              <div key={i} className="card" style={{ padding: 12, marginBottom: 10 }}>
                <div className="row-between" style={{ marginBottom: 6 }}>
                  <span className="fs-13 fw-600">{s.name} <span className="cell-sub">· {s.stage}</span></span>
                  <CopyBtn text={s.script} label="Copy script" />
                </div>
                <div className="fs-13 text-muted" style={{ whiteSpace: "pre-wrap", lineHeight: 1.55 }}>{s.script}</div>
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}

const TABS = [
  { id: "spine", label: "Emotional spine", icon: <Heart size={14} /> },
  { id: "posts", label: "Social posts", icon: <Sparkles size={14} /> },
  { id: "emails", label: "Email sequences", icon: <Mail size={14} /> },
  { id: "funnel", label: "Offers & funnel", icon: <Filter size={14} /> },
  { id: "audit", label: "Compliance", icon: <ShieldCheck size={14} /> },
] as const;

export function CampaignView({ social, emails, offers, playbook, compliance }: {
  social: CampaignSocial; emails: CampaignEmails; offers: CampaignOffers;
  playbook: CampaignPlaybook; compliance: CampaignCompliance;
}) {
  const [tab, setTab] = useState<string>("spine");

  return (
    <div>
      <div className="row gap-6" style={{ marginBottom: 18, flexWrap: "wrap" }}>
        {TABS.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`btn btn-sm ${tab === t.id ? "btn-accent" : "btn-ghost"}`}>
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {tab === "spine" && (
        <div>
          <GateBanner text={playbook.note} />
          <div className="section-title" style={{ marginBottom: 12 }}>Pain → feeling → relief (per ICP tier)</div>
          {playbook.playbook.painToEmotion.map((pe, i) => (
            <div key={i} className="card" style={{ padding: 16, marginBottom: 12 }}>
              <div className="row gap-8" style={{ alignItems: "center", marginBottom: 10 }}>
                <Pill variant={TIER_VARIANT[pe.tier] ?? "muted"}>{pe.tier}</Pill>
                <span className="fs-13 fw-600">{pe.icp}</span>
              </div>
              <div className="grid grid-3" style={{ gap: 12 }}>
                <div><div className="cell-sub" style={{ marginBottom: 3 }}>Surface pain</div><div className="fs-13">{pe.surfacePain}</div></div>
                <div><div className="cell-sub" style={{ marginBottom: 3 }}>Deeper feeling</div><div className="fs-13" style={{ color: "var(--pink, #e879a7)" }}>{pe.deeperFeeling}</div></div>
                <div><div className="cell-sub" style={{ marginBottom: 3 }}>Relief we sell</div><div className="fs-13 text-pos">{pe.reliefWeSell}</div></div>
              </div>
              <div className="fs-12 text-muted" style={{ marginTop: 10 }}><span className="fw-600 text-accent">Message angle:</span> {pe.messageAngle}</div>
            </div>
          ))}
          <details className="card" style={{ padding: 14, marginTop: 8 }}>
            <summary className="fs-13 fw-600" style={{ cursor: "pointer" }}>Universal hook kit ({playbook.playbook.universalHookKit.length}) & resonance principles</summary>
            <div style={{ marginTop: 12 }}>
              <div className="section-title" style={{ marginBottom: 6 }}>Hook kit</div>
              <ul className="fs-13 text-muted" style={{ lineHeight: 1.7, paddingLeft: 18 }}>
                {playbook.playbook.universalHookKit.map((h, i) => <li key={i}>{h}</li>)}
              </ul>
              <div className="section-title" style={{ margin: "12px 0 6px" }}>Resonance principles</div>
              <ul className="fs-13 text-muted" style={{ lineHeight: 1.7, paddingLeft: 18 }}>
                {playbook.playbook.resonancePrinciples.map((h, i) => <li key={i}>{h}</li>)}
              </ul>
            </div>
          </details>
        </div>
      )}

      {tab === "posts" && (
        <div>
          <GateBanner text={social.approvalGate} />
          {social.segments.map((s) => <SegmentBlock key={s.segment} s={s} />)}
          <div className="cell-sub"><span className="fw-600">Style rules applied:</span> {social.styleRules}</div>
        </div>
      )}

      {tab === "emails" && (
        <div>
          <GateBanner text={emails.approvalGate} />
          {emails.sequences.map((q) => <SequenceCard key={q.id} q={q} />)}
        </div>
      )}

      {tab === "funnel" && (
        <div>
          <GateBanner text={offers.approvalGate} />
          {offers.offers.map((o) => <OfferBlock key={o.id} o={o} />)}
        </div>
      )}

      {tab === "audit" && (
        <div>
          <div className="grid grid-4" style={{ marginBottom: 16 }}>
            <div className="card stat-card"><span className="stat-label">Em dashes</span><div className="stat-value text-pos">{compliance.headline.emDashes}</div><div className="stat-meta">across all artifacts</div></div>
            <div className="card stat-card"><span className="stat-label">Hype words</span><div className="stat-value text-pos">{compliance.headline.hypeWords}</div><div className="stat-meta">banned vocab</div></div>
            <div className="card stat-card"><span className="stat-label">Gate breaches</span><div className="stat-value text-pos">{compliance.headline.approvalGateBreaches}</div><div className="stat-meta">approval integrity</div></div>
            <div className="card stat-card"><span className="stat-label">Artifacts audited</span><div className="stat-value">{compliance.headline.artifactsAudited}</div><div className="stat-meta">{compliance.headline.initialFails} initial fails, all patched</div></div>
          </div>
          <div className="card" style={{ padding: 16, marginBottom: 14, borderLeft: "3px solid var(--positive)" }}>
            <div className="fs-13 fw-600" style={{ marginBottom: 4 }}>Final status</div>
            <div className="fs-13 text-muted" style={{ lineHeight: 1.55 }}>{compliance.headline.finalStatus}</div>
            <div className="fs-12 text-muted" style={{ marginTop: 8 }}><span className="fw-600">Resolution:</span> {compliance.headline.resolution}</div>
          </div>
          <details className="card" style={{ padding: 14 }}>
            <summary className="fs-13 fw-600" style={{ cursor: "pointer" }}>Applied fixes ({compliance.appliedFixes.length})</summary>
            <ul className="fs-13 text-muted" style={{ lineHeight: 1.7, paddingLeft: 18, marginTop: 10 }}>
              {compliance.appliedFixes.map((f, i) => <li key={i}>{f}</li>)}
            </ul>
          </details>
        </div>
      )}
    </div>
  );
}
