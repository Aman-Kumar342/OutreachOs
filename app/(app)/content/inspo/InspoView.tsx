"use client";

import { useMemo, useState } from "react";
import { Copy, Check, ShieldCheck, Flame, ExternalLink, Hash, Compass, Briefcase, MessageSquareQuote } from "lucide-react";
import { Card, Pill } from "@/components/ui/primitives";
import type { InspoPosts, InspoPost } from "@/lib/db/types";

function CopyBtn({ text, label = "Copy" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button className="btn btn-ghost btn-sm" onClick={() => navigator.clipboard?.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1200); })}>
      {done ? <Check size={13} /> : <Copy size={13} />} {done ? "Copied" : label}
    </button>
  );
}

function PostCard({ p }: { p: InspoPost }) {
  return (
    <div className="card" style={{ padding: 16, marginBottom: 12, borderLeft: "3px solid var(--accent-strong)" }}>
      <div className="row-between" style={{ marginBottom: 10 }}>
        <div className="row gap-8" style={{ alignItems: "center", flexWrap: "wrap" }}>
          <Pill variant="accent">{p.archetypeLabel || p.archetype}</Pill>
          {p.proofRef && <span className="cell-sub">grounded in: {p.proofRef}</span>}
          {p.verified && <Pill variant="pos">verified {p.verifyPasses}/{p.verifyTotal}</Pill>}
          {p.valuePayloadCue && <span className="pill pill-amber" style={{ fontSize: 10 }}><Flame size={11} /> {p.valuePayloadCue}</span>}
        </div>
        <CopyBtn text={`${p.hook}\n\n${p.body}\n\n${p.cta}`} label="Copy post" />
      </div>

      <div className="fs-14 fw-600" style={{ marginBottom: 8, lineHeight: 1.45 }}>{p.hook}</div>
      <div className="fs-13 text-muted" style={{ whiteSpace: "pre-wrap", lineHeight: 1.6 }}>{p.body}</div>

      <div className="card" style={{ padding: 10, marginTop: 12, background: "var(--surface-2, transparent)", borderLeft: "3px solid var(--accent)" }}>
        <div className="row gap-6" style={{ alignItems: "center", marginBottom: 4 }}>
          <MessageSquareQuote size={13} style={{ color: "var(--accent-strong)" }} />
          <span className="fs-12 fw-600">CTA</span>
        </div>
        <div className="fs-13" style={{ whiteSpace: "pre-wrap" }}>{p.cta}</div>
      </div>

      {p.modeledOnHook && (
        <div className="cell-sub" style={{ marginTop: 10, fontSize: 11 }}>
          <span className="fw-600">Modeled on outlier hook:</span> &ldquo;{p.modeledOnHook}&rdquo;
        </div>
      )}

      <div className="grid grid-2 gap-8" style={{ marginTop: 12 }}>
        <div className="row gap-6"><span className="fs-12"><span className="fw-600">Good fit:</span> {p.goodFit}</span></div>
        <div className="row gap-6"><span className="fs-12"><span className="fw-600">Not a fit:</span> {p.notAFit}</span></div>
      </div>

      {p.suggestedHashtags && p.suggestedHashtags.length > 0 && (
        <div className="row gap-6 wrap" style={{ marginTop: 10 }}>
          {p.suggestedHashtags.map((h) => <span key={h} className="pill pill-muted" style={{ fontSize: 10 }}>#{h}</span>)}
          {typeof p.chars === "number" && <span className="cell-sub mono" style={{ marginLeft: "auto" }}>{p.chars} chars</span>}
        </div>
      )}

      {p.verifyIssues && p.verifyIssues.length > 0 && (
        <details style={{ marginTop: 10 }}>
          <summary className="cell-sub" style={{ cursor: "pointer", fontSize: 11 }}>Reviewer notes ({p.verifyIssues.length})</summary>
          <ul className="fs-11 text-muted" style={{ paddingLeft: 18, marginTop: 6 }}>
            {p.verifyIssues.map((iss, i) => <li key={i}>{iss}</li>)}
          </ul>
        </details>
      )}
    </div>
  );
}

export function InspoView({ data }: { data: InspoPosts }) {
  const [tab, setTab] = useState<"posts" | "channels" | "brief">("posts");
  const [filter, setFilter] = useState<string | "All">("All");

  const archetypes = useMemo(() => {
    const set = new Set<string>();
    data.posts.forEach((p) => set.add(p.archetypeLabel || p.archetype));
    return Array.from(set);
  }, [data.posts]);

  const rows = useMemo(
    () => (filter === "All" ? data.posts : data.posts.filter((p) => (p.archetypeLabel || p.archetype) === filter)),
    [data.posts, filter]
  );

  return (
    <div>
      {/* Sub-tabs */}
      <div className="row gap-6" style={{ marginBottom: 14 }}>
        {[
          { id: "posts" as const, label: "Posts", count: data.posts.length },
          { id: "channels" as const, label: "Channels", count: 2 },
          { id: "brief" as const, label: "Brief", count: data.hookFormulas?.length ?? 0 },
        ].map((t) => (
          <button key={t.id} className={`pill ${tab === t.id ? "pill-accent" : "pill-muted"}`} onClick={() => setTab(t.id)} style={{ cursor: "pointer", border: "none" }}>
            {t.label} · {t.count}
          </button>
        ))}
      </div>

      {tab === "posts" && (
        <>
          <Card style={{ padding: 12, marginBottom: 14, borderLeft: "3px solid var(--red)" }}>
            <div className="row gap-8" style={{ alignItems: "flex-start" }}>
              <ShieldCheck size={15} style={{ color: "var(--red)", marginTop: 1, flexShrink: 0 }} />
              <span className="fs-12 text-muted">{data.approvalGate}</span>
            </div>
          </Card>

          <div className="row gap-6 wrap" style={{ marginBottom: 14 }}>
            <button className={`pill ${filter === "All" ? "pill-accent" : "pill-muted"}`} onClick={() => setFilter("All")} style={{ cursor: "pointer", border: "none" }}>
              All · {data.posts.length}
            </button>
            {archetypes.map((a) => (
              <button key={a} className={`pill ${filter === a ? "pill-accent" : "pill-muted"}`} onClick={() => setFilter(a)} style={{ cursor: "pointer", border: "none" }}>
                {a} · {data.posts.filter((p) => (p.archetypeLabel || p.archetype) === a).length}
              </button>
            ))}
          </div>

          {rows.map((p) => <PostCard key={p.id} p={p} />)}
        </>
      )}

      {tab === "channels" && (
        <div className="col gap-16">
          <Card>
            <div className="card-body">
              <div className="row gap-8" style={{ marginBottom: 8 }}>
                <Compass size={15} style={{ color: "var(--accent-strong)" }} />
                <span className="fs-14 fw-700">LinkedIn Sales Navigator</span>
                {data.channels.salesNav.icp && <span className="cell-sub">{data.channels.salesNav.icp}</span>}
              </div>

              <div className="section-title" style={{ marginTop: 12 }}>Saved searches</div>
              {data.channels.salesNav.savedSearches.map((s, i) => (
                <div key={i} className="card" style={{ padding: 12, marginBottom: 10, borderLeft: "3px solid var(--accent)" }}>
                  <div className="row-between"><span className="fw-600">{s.name}</span><CopyBtn text={s.booleanQuery} label="Copy boolean" /></div>
                  <div className="fs-12 mono" style={{ marginTop: 6, padding: "8px 10px", background: "var(--surface-2)", borderRadius: 6, whiteSpace: "pre-wrap" }}>{s.booleanQuery}</div>
                  {s.filters && <div className="cell-sub" style={{ marginTop: 6, fontSize: 11 }}>Filters: {JSON.stringify(s.filters)}</div>}
                  <div className="fs-12 text-muted" style={{ marginTop: 6 }}>{s.why}</div>
                </div>
              ))}

              {data.channels.salesNav.signalTriggers && data.channels.salesNav.signalTriggers.length > 0 && (
                <>
                  <div className="section-title" style={{ marginTop: 12 }}>Signal triggers</div>
                  <ul className="fs-13" style={{ paddingLeft: 18 }}>
                    {data.channels.salesNav.signalTriggers.map((t, i) => <li key={i} style={{ marginBottom: 4 }}>{t}</li>)}
                  </ul>
                </>
              )}

              <div className="section-title" style={{ marginTop: 12 }}>First-touch DM templates</div>
              {data.channels.salesNav.firstTouchTemplates.map((m, i) => (
                <div key={i} className="card" style={{ padding: 12, marginBottom: 10 }}>
                  <div className="row-between"><span className="fw-600 fs-12">{m.trigger}</span><CopyBtn text={m.message} label="Copy DM" /></div>
                  <div className="fs-13" style={{ whiteSpace: "pre-wrap", marginTop: 6 }}>{m.message}</div>
                </div>
              ))}

              {data.channels.salesNav.cadence && (
                <>
                  <div className="section-title" style={{ marginTop: 12 }}>Cadence</div>
                  <ol className="fs-13" style={{ paddingLeft: 18 }}>
                    {data.channels.salesNav.cadence.map((c, i) => <li key={i} style={{ marginBottom: 4 }}>{c}</li>)}
                  </ol>
                </>
              )}
            </div>
          </Card>

          <Card>
            <div className="card-body">
              <div className="row gap-8" style={{ marginBottom: 8 }}>
                <Briefcase size={15} style={{ color: "var(--accent-strong)" }} />
                <span className="fs-14 fw-700">Contractor: apply to LinkedIn job posts</span>
              </div>
              <div className="fs-13" style={{ marginBottom: 10 }}>{data.channels.jobApp.positioning}</div>

              <div className="section-title">Target job titles</div>
              <div className="row gap-6 wrap" style={{ marginBottom: 12 }}>
                {data.channels.jobApp.targetJobTitles.map((t) => <span key={t} className="pill pill-accent" style={{ fontSize: 11 }}>{t}</span>)}
              </div>

              {data.channels.jobApp.redFlagsToSkip && (
                <>
                  <div className="section-title">Red flags to skip</div>
                  <ul className="fs-13" style={{ paddingLeft: 18 }}>
                    {data.channels.jobApp.redFlagsToSkip.map((r, i) => <li key={i}>{r}</li>)}
                  </ul>
                </>
              )}

              <div className="section-title" style={{ marginTop: 12 }}>Proposal template</div>
              <div className="card" style={{ padding: 12, background: "var(--surface-2)" }}>
                <div className="row-between"><span className="fw-600 fs-12">Copy this</span><CopyBtn text={data.channels.jobApp.proposalTemplate} label="Copy proposal" /></div>
                <div className="fs-13" style={{ whiteSpace: "pre-wrap", marginTop: 6 }}>{data.channels.jobApp.proposalTemplate}</div>
              </div>

              {data.channels.jobApp.portfolioAngle && (
                <>
                  <div className="section-title" style={{ marginTop: 12 }}>Portfolio angle</div>
                  <div className="fs-13">{data.channels.jobApp.portfolioAngle}</div>
                </>
              )}

              {data.channels.jobApp.pricingScript && (
                <>
                  <div className="section-title" style={{ marginTop: 12 }}>Pricing script</div>
                  <div className="card" style={{ padding: 12, background: "var(--surface-2)" }}>
                    <div className="row-between"><span className="fw-600 fs-12">Anchor to outcome</span><CopyBtn text={data.channels.jobApp.pricingScript} label="Copy script" /></div>
                    <div className="fs-13" style={{ whiteSpace: "pre-wrap", marginTop: 6 }}>{data.channels.jobApp.pricingScript}</div>
                  </div>
                </>
              )}
            </div>
          </Card>
        </div>
      )}

      {tab === "brief" && (
        <Card>
          <div className="card-body">
            <div className="section-title">ICP</div>
            <div className="fs-13"><span className="fw-600">Primary:</span> {data.icp?.primary}</div>
            {data.icp?.secondary && <div className="fs-13"><span className="fw-600">Secondary:</span> {data.icp.secondary}</div>}
            <div className="fs-13"><span className="fw-600">Deal range:</span> {data.icp?.dealRange}</div>

            <div className="section-title" style={{ marginTop: 12 }}>Pain language buyers use</div>
            <ul className="fs-13" style={{ paddingLeft: 18 }}>
              {(data.icp?.painLanguage || []).map((p, i) => <li key={i} style={{ marginBottom: 4 }}>&ldquo;{p}&rdquo;</li>)}
            </ul>

            <div className="section-title" style={{ marginTop: 12 }}>Voice rules</div>
            <ul className="fs-13" style={{ paddingLeft: 18 }}>
              {(data.voiceRules || []).map((r, i) => <li key={i} style={{ marginBottom: 4 }}>{r}</li>)}
            </ul>

            <div className="section-title" style={{ marginTop: 12 }}>Hook formulas</div>
            <div className="col gap-8">
              {(data.hookFormulas || []).map((h, i) => (
                <div key={i} className="card" style={{ padding: 10 }}>
                  <div className="fw-600 fs-13">{h.formula}</div>
                  <div className="cell-sub fs-12" style={{ marginTop: 4 }}>Example: &ldquo;{h.example}&rdquo;</div>
                  {h.whenToUse && <div className="cell-sub fs-12" style={{ marginTop: 4 }}>When: {h.whenToUse}</div>}
                </div>
              ))}
            </div>

            {data.avoidList && data.avoidList.length > 0 && (
              <>
                <div className="section-title" style={{ marginTop: 12, color: "var(--red)" }}>Avoid list</div>
                <div className="row gap-6 wrap">
                  {data.avoidList.map((a) => <span key={a} className="pill pill-red" style={{ fontSize: 11 }}>{a}</span>)}
                </div>
              </>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}
