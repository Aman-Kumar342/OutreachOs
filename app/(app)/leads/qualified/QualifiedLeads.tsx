"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Trophy, Inbox, Archive, ChevronDown, ChevronRight, Loader2, ArrowUpRight,
  CheckCircle2, Target, ExternalLink,
} from "lucide-react";
import { Card, CardHead, Pill } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/Toast";
import type { LeadTierEntry } from "@/lib/db/types";

const BUDGET_VARIANT: Record<string, "pos" | "amber" | "muted"> = { observed: "pos", inferred: "amber", none: "muted" };

function toPromotePayload(e: LeadTierEntry, niche: string | null) {
  return {
    candidateId: e.candidateId, name: e.name, domain: e.domain ?? null,
    sourceType: (e.sources ?? [])[0], niche, tier: e.tier,
    composite: e.composite, fit: e.fit, intent: e.intent, budget: e.budget,
    gapToPromote: e.gapToPromote, fitReasons: e.fitReasons, intentReasons: e.intentReasons, sources: e.sources,
    meta: e.meta, // carries the LinkedIn person handle through to the promoted lead (for L3 outreach)
  };
}

export function QualifiedLeads({ niche, A, B, C }: { niche: string | null; A: LeadTierEntry[]; B: LeadTierEntry[]; C: LeadTierEntry[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [showC, setShowC] = useState(false);
  const [cLimit, setCLimit] = useState(100);

  async function jsonPost(path: string, body: unknown): Promise<any> {
    const res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok && !data?.error) return { ok: false, error: `Request failed (${res.status})` };
    return data;
  }

  async function promote(e: LeadTierEntry, deepen: boolean) {
    if (busy) return;
    setBusy(e.candidateId);
    try {
      const r = await jsonPost("/api/atlas/promote", { candidates: [toPromotePayload(e, niche)] });
      if (!r.ok) { toast(r.error ?? "Promote failed", "error"); return; }
      const res = r.result?.results?.[0];
      if (res?.error || !res?.leadId) { toast(res?.error ?? "Promote failed", "error"); return; }
      toast(`${e.name} → pipeline`, "success");
      // Stamp atlasLeadId into the tier store so the "in pipeline" badge shows + blocks re-promote.
      await jsonPost("/api/leads/tiers/mark-promoted", { candidateId: e.candidateId, atlasLeadId: res.leadId });
      if (deepen) {
        const d = await jsonPost("/api/atlas/deepen", { leadId: res.leadId });
        if (d.ok) toast(d.result?.found ? `Found contact: ${d.result.email ?? "(no email)"}` : "Enriched — no decision-maker email found yet", d.result?.found ? "success" : "warning");
        else toast(d.error ?? "Enrichment failed", "error");
      }
      router.refresh();
    } catch (err) {
      toast((err as Error).message, "error");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="stack" style={{ gap: 16 }}>
      {/* Tier A */}
      {A.length > 0 && (
        <Card>
          <CardHead title={`Tier A — outreach-ready (${A.length})`} sub="High-value, observed budget. Promote into the pipeline, then deepen to find the decision-maker." right={<span className="pill pill-pos"><Trophy size={12} /> ready</span>} />
          <div className="card-body stack" style={{ gap: 8 }}>
            {A.map((e) => (
              <LeadRow key={e.candidateId} e={e}>
                {e.atlasLeadId ? (
                  <span className="pill pill-pos"><CheckCircle2 size={12} /> in pipeline</span>
                ) : (
                  <button className="btn btn-accent btn-sm" disabled={!!busy} onClick={() => promote(e, true)}>
                    {busy === e.candidateId ? <Loader2 size={13} className="spin" /> : <ArrowUpRight size={13} />} Promote + deepen
                  </button>
                )}
              </LeadRow>
            ))}
          </div>
        </Card>
      )}

      {/* Tier B — review/maybe */}
      {B.length > 0 && (
        <Card>
          <CardHead title={`Tier B — review / maybe (${B.length})`} sub="Decent fit, one proof short of A. Each shows what would promote it — confirm it, then promote." right={<span className="pill pill-amber"><Inbox size={12} /> your call</span>} />
          <div className="card-body stack" style={{ gap: 8 }}>
            {B.map((e) => (
              <LeadRow key={e.candidateId} e={e} gap>
                <button className="btn btn-ghost btn-sm" disabled={!!busy} onClick={() => promote(e, true)}>
                  {busy === e.candidateId ? <Loader2 size={13} className="spin" /> : <ArrowUpRight size={13} />} Promote
                </button>
              </LeadRow>
            ))}
          </div>
        </Card>
      )}

      {/* Tier C — archived (collapsed) */}
      {C.length > 0 && (
        <Card>
          <button className="card-head" style={{ width: "100%", background: "none", border: "none", cursor: "pointer", textAlign: "left" }} onClick={() => setShowC((s) => !s)}>
            <div className="row gap-8" style={{ alignItems: "center" }}>
              {showC ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
              <Archive size={14} style={{ color: "var(--muted)" }} />
              <span className="card-title">Tier C — archived ({C.length})</span>
              <span className="cell-sub fs-12">rejected by the qualifier — kept for inspection</span>
            </div>
          </button>
          {showC && (
            <div className="card-body stack" style={{ gap: 6 }}>
              {/* Cap the rendered rows — C can hold thousands of archived candidates. */}
              {C.slice(0, cLimit).map((e) => (
                <div key={e.candidateId} className="row gap-8" style={{ alignItems: "center", opacity: 0.7, flexWrap: "wrap" }}>
                  <span className="fs-12 fw-600">{e.name}</span>
                  {e.domain && <a className="cell-sub fs-11" href={`https://${e.domain}`} target="_blank" rel="noreferrer">{e.domain} <ExternalLink size={9} /></a>}
                  <span className="mono fs-11">{e.composite}</span>
                  {e.disqualifierReason && <span className="cell-sub fs-11" style={{ flex: "1 1 auto" }}>— {e.disqualifierReason}</span>}
                  <button className="btn btn-ghost btn-sm" disabled={!!busy} onClick={() => promote(e, false)} title="Override: promote anyway">
                    {busy === e.candidateId ? <Loader2 size={12} className="spin" /> : "Promote anyway"}
                  </button>
                </div>
              ))}
              {C.length > cLimit && (
                <button className="btn btn-ghost btn-sm" style={{ alignSelf: "center" }} onClick={() => setCLimit((n) => n + 100)}>
                  Show more ({C.length - cLimit} hidden)
                </button>
              )}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}

function LeadRow({ e, gap, children }: { e: LeadTierEntry; gap?: boolean; children: React.ReactNode }) {
  return (
    <div className="row gap-10" style={{ alignItems: "flex-start", flexWrap: "wrap", padding: "8px 0", borderBottom: "1px solid var(--border)" }}>
      <div style={{ flex: "1 1 320px", minWidth: 0 }}>
        <div className="row gap-8" style={{ alignItems: "center", flexWrap: "wrap" }}>
          <span className="fs-13 fw-600">{e.name}</span>
          {e.domain && <a className="cell-sub fs-11" href={`https://${e.domain}`} target="_blank" rel="noreferrer">{e.domain} <ExternalLink size={9} /></a>}
          <Pill variant={e.composite >= 75 ? "pos" : e.composite >= 60 ? "amber" : "muted"}>{e.composite}</Pill>
          <Pill variant={BUDGET_VARIANT[e.budget] ?? "muted"}>{e.budget} budget</Pill>
          {(e.sources ?? []).map((s) => <span key={s} className="pill pill-muted" style={{ fontSize: 10 }}>{s}</span>)}
        </div>
        {(e.fitReasons ?? []).length > 0 && (
          <div className="fs-12 text-muted" style={{ marginTop: 3 }}>{(e.fitReasons ?? [])[0]}</div>
        )}
        {gap && e.gapToPromote && (
          <div className="row gap-4 fs-12" style={{ marginTop: 4, color: "var(--accent-strong)" }}>
            <Target size={12} /> <span>{e.gapToPromote}</span>
          </div>
        )}
      </div>
      <div className="row gap-6" style={{ alignItems: "center" }}>{children}</div>
    </div>
  );
}
