"use client";
import * as React from "react";
import type { Tier } from "@atlas/core";
import { TierBadge, ScorePill } from "@atlas/ui";
import { apiFetch } from "@/lib/api";

interface Lead {
  id: string;
  tier: Tier;
  pipeline_stage: string;
  overall_score: number | null;
  ai_opportunity_score: number | null;
  budget_score: number | null;
  priority_score: number | null;
  est_monthly_value_cents: number | null;
  top_opportunities: any[];
  outreach_status: string | null;
  suggested_asset: any | null;
  companies: {
    id: string;
    name: string;
    domain: string | null;
    industry: string | null;
    country: string | null;
    city: string | null;
    employee_count: number | null;
    has_website: boolean;
    website_url: string | null;
    phone: string | null;
    socials: Record<string, string | null>;
  };
  contacts: Array<{
    id: string;
    full_name: string | null;
    title: string | null;
    email: string | null;
    phone: string | null;
    is_decision_maker: boolean;
  }>;
}

type Tab = "overview" | "audit" | "opportunities" | "outreach" | "activity";

export function LeadDetail({ lead, orgId }: { lead: Lead; orgId: string }) {
  const [tab, setTab] = React.useState<Tab>("overview");
  const [audit, setAudit] = React.useState<any>(null);
  const [drafts, setDrafts] = React.useState<any[]>([]);
  const [activities, setActivities] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [outreachStatus, setOutreachStatus] = React.useState<string | null>(lead.outreach_status);
  const [asset, setAsset] = React.useState<any>(lead.suggested_asset);
  const [outreachBusy, setOutreachBusy] = React.useState(false);
  const [outreachMsg, setOutreachMsg] = React.useState<string | null>(null);

  const [dossier, setDossier] = React.useState<any>(null);
  const [findingContacts, setFindingContacts] = React.useState(false);
  const [contactMsg, setContactMsg] = React.useState<string | null>(null);

  const company = lead.companies;
  const contact = lead.contacts?.[0];

  // Load the contact dossier on mount.
  React.useEffect(() => {
    apiFetch(`/api/v1/leads/${lead.id}/contact`).then((r) => r.json()).then((b) => setDossier(b.data)).catch(() => {});
  }, [lead.id]);

  // Search the web + sources for this lead's contact details, then poll for results.
  async function findContacts() {
    setFindingContacts(true);
    setContactMsg("Searching the web for emails, phone, LinkedIn & socials (~30–60s)…");
    try {
      await apiFetch(`/api/v1/leads/${lead.id}/enrich`, { method: "POST" });
      for (let i = 0; i < 18; i++) {
        await new Promise((r) => setTimeout(r, 5000));
        const res = await apiFetch(`/api/v1/leads/${lead.id}/contact`);
        const d = (await res.json()).data;
        const hits = (d?.allEmails?.length ?? 0) + (d?.people?.length ?? 0) + Object.keys(d?.socials ?? {}).length;
        const prevHits = (dossier?.allEmails?.length ?? 0) + (dossier?.people?.length ?? 0) + Object.keys(dossier?.socials ?? {}).length;
        if (d && hits > prevHits) { setDossier(d); setContactMsg(null); return; }
        if (d) setDossier(d);
      }
      setContactMsg("Done searching — anything found is shown below.");
    } finally {
      setFindingContacts(false);
    }
  }

  const [editingDraft, setEditingDraft] = React.useState<string | null>(null);
  const [editSubject, setEditSubject] = React.useState("");
  const [editBody, setEditBody] = React.useState("");

  async function reloadDrafts() {
    const res = await apiFetch(`/api/v1/leads/${lead.id}/outreach`);
    const body = await res.json();
    setDrafts(body.data ?? []);
  }

  function startEditDraft(d: any) { setEditingDraft(d.id); setEditSubject(d.subject ?? ""); setEditBody(d.body ?? ""); }
  async function saveDraftEdit() {
    if (!editingDraft) return;
    await apiFetch(`/api/v1/outreach/drafts/${editingDraft}/edit`, {
      method: "POST",
      body: JSON.stringify({ subject: editSubject, body: editBody }),
    });
    setEditingDraft(null);
    await reloadDrafts();
  }
  // Cumulative send schedule for email drafts (matches the engine's cadence).
  const STEP_GAP_DAYS = [0, 3, 5, 7, 7];

  // Prepare outreach for THIS lead: enrich contacts pick asset draft. Polls for results.
  async function prepareOutreach() {
    setOutreachBusy(true);
    setOutreachMsg("Preparing — finding contact, picking an asset, and drafting (~30–60s)…");
    try {
      await apiFetch(`/api/v1/leads/${lead.id}/outreach`, { method: "POST" });
      setOutreachStatus("preparing");
      // Poll up to ~90s for drafts to appear.
      for (let i = 0; i < 18; i++) {
        await new Promise((r) => setTimeout(r, 5000));
        const res = await apiFetch(`/api/v1/leads/${lead.id}/outreach`);
        const ds = (await res.json()).data ?? [];
        if (ds.length > 0) {
          setDrafts(ds);
          // Refresh the lead's asset + status from the pipeline view.
          const p = await apiFetch(`/api/v1/outreach/pipeline`);
          const item = ((await p.json()).data ?? []).find((x: any) => x.leadId === lead.id);
          if (item) { setAsset(item.suggestedAsset); setOutreachStatus(item.outreachStatus); }
          setOutreachMsg(null);
          return;
        }
      }
      setOutreachMsg("Still working — check back shortly (NVIDIA free tier can be slow).");
    } finally {
      setOutreachBusy(false);
    }
  }

  async function approveAndSend() {
    setOutreachBusy(true);
    try {
      const res = await apiFetch(`/api/v1/outreach/leads/${lead.id}/approve`, { method: "POST" });
      const body = await res.json();
      setOutreachMsg(res.ok ? "Approved — step 1 sent, follow-ups scheduled." : `Error: ${body.message ?? body.error?.message ?? "could not send"}`);
      if (res.ok) { setOutreachStatus("sequence_active"); await reloadDrafts(); }
    } finally {
      setOutreachBusy(false);
    }
  }

  async function stopSequence() {
    setOutreachBusy(true);
    try {
      await apiFetch(`/api/v1/outreach/leads/${lead.id}/stop`, { method: "POST" });
      setOutreachStatus("drafts_ready");
      setOutreachMsg("Sequence stopped.");
      await reloadDrafts();
    } finally {
      setOutreachBusy(false);
    }
  }

  // Manual LinkedIn: open the profile / copy the DM, then record the touch.
  const [liBusy, setLiBusy] = React.useState<string | null>(null);
  const linkedinUrl = ((dossier?.socials?.linkedin as string) || (company.socials?.linkedin as string) || "") || null;
  async function copyDm(text: string) {
    try { await navigator.clipboard.writeText(text ?? ""); setOutreachMsg("DM copied — paste it into LinkedIn."); }
    catch { setOutreachMsg("Couldn't copy — select the text manually."); }
  }
  async function markLinkedinSent(draftId: string) {
    setLiBusy(draftId);
    try {
      await apiFetch(`/api/v1/outreach/leads/${lead.id}/linkedin/mark-sent`, { method: "POST", body: JSON.stringify({ draftId }) });
      setOutreachMsg("Marked as sent on LinkedIn.");
      await reloadDrafts();
    } finally { setLiBusy(null); }
  }

  async function loadTab(t: Tab) {
    setTab(t);
    setLoading(true);
    try {
      if (t === "audit" && !audit) {
        const res = await apiFetch(`/api/v1/leads/${lead.id}/audit`);
        const body = await res.json();
        setAudit(body.data);
      }
      if (t === "outreach" && drafts.length === 0) {
        const res = await apiFetch(`/api/v1/leads/${lead.id}/outreach`);
        const body = await res.json();
        setDrafts(body.data ?? []);
      }
      if (t === "activity" && activities.length === 0) {
        const res = await apiFetch(`/api/v1/leads/${lead.id}/activities`);
        const body = await res.json();
        setActivities(body.data ?? []);
      }
    } finally {
      setLoading(false);
    }
  }

  async function triggerAgent(endpoint: string) {
    setLoading(true);
    try {
      await apiFetch(`/api/v1/leads/${lead.id}/${endpoint}`, { method: "POST" });
    } finally {
      setLoading(false);
    }
  }

  const TABS: { key: Tab; label: string }[] = [
    { key: "overview", label: "Overview" },
    { key: "audit", label: "Audit" },
    { key: "opportunities", label: "Opportunities" },
    { key: "outreach", label: "Outreach" },
    { key: "activity", label: "Activity" },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-3">
            <TierBadge tier={lead.tier} />
            <h1 className="text-2xl font-semibold tracking-tight">{company.name}</h1>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {[company.city, company.country].filter(Boolean).join(", ")}
            {company.industry && ` · ${company.industry}`}
            {company.employee_count && ` · ${company.employee_count} employees`}
          </p>
          {company.domain && (
            <p className="text-xs text-muted-foreground">{company.domain}</p>
          )}
          {!company.has_website && (
            <span className="mt-1 inline-block rounded bg-orange-500/15 px-2 py-0.5 text-xs text-orange-400">
              No website — website + AI bundle opportunity
            </span>
          )}
        </div>
        <div className="text-right">
          {lead.overall_score != null && (
            <ScorePill score={Number(lead.overall_score)} />
          )}
          <div className="mt-2 rounded-md bg-muted px-2 py-1 text-xs">
            {lead.pipeline_stage.replace(/_/g, " ")}
          </div>
        </div>
      </header>

      {/* Tab bar */}
      <nav className="flex gap-1 border-b border-border">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => loadTab(t.key)}
            className={`border-b-2 px-4 py-2 text-sm transition-colors ${
              tab === t.key
                ? "border-foreground text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {/* Tab content */}
      {loading && <div className="py-8 text-center text-sm text-muted-foreground">Loading...</div>}

      {!loading && tab === "overview" && (
        <div className="grid gap-6 md:grid-cols-2">
          <section className="rounded-xl border border-border bg-card p-5">
            <h2 className="text-sm font-medium">Scores</h2>
            <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
              {([
                ["Overall", lead.overall_score],
                ["AI Opportunity", lead.ai_opportunity_score],
                ["Budget", lead.budget_score],
                ["Priority", lead.priority_score],
              ] as [string, number | null][]).map(([label, val]) => (
                <div key={label}>
                  <dt className="text-xs text-muted-foreground">{label}</dt>
                  <dd className="text-lg font-semibold tabular-nums">
                    {val != null ? Number(val).toFixed(0) : "—"}
                  </dd>
                </div>
              ))}
            </dl>
            {lead.est_monthly_value_cents && (
              <div className="mt-3 text-sm">
                Est. value: <span className="font-semibold">${(Number(lead.est_monthly_value_cents) / 100).toLocaleString()}/mo</span>
              </div>
            )}
          </section>

          <section className="rounded-xl border border-border bg-card p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-medium">Contact details</h2>
              <button
                onClick={findContacts}
                disabled={findingContacts}
                className="rounded-md border border-violet-500/40 bg-violet-500/10 px-2.5 py-1 text-xs font-medium text-violet-300 hover:bg-violet-500/20 disabled:opacity-50"
              >
                {findingContacts ? "Searching…" : dossier?.contact ? "Re-search" : "Find contact details"}
              </button>
            </div>
            {contactMsg && <p className="mt-2 text-xs text-muted-foreground">{contactMsg}</p>}

            {dossier?.contact?.fullName || dossier?.contact?.title ? (
              <div className="mt-3">
                <div className="text-sm font-medium">{dossier.contact.fullName ?? "—"}</div>
                {dossier.contact.title && <div className="text-xs text-muted-foreground">{dossier.contact.title}</div>}
              </div>
            ) : null}

            {/* Emails */}
            {(dossier?.allEmails ?? []).length > 0 && (
              <div className="mt-3">
                <div className="text-xs text-muted-foreground">Emails</div>
                <ul className="mt-1 space-y-1">
                  {dossier.allEmails.map((e: any, i: number) => (
                    <li key={i} className="flex items-center gap-2 text-sm">
                      <a href={`mailto:${e.value}`} className="hover:underline">{e.value}</a>
                      <span className={`rounded-full px-1.5 py-0.5 text-[9px] ${
                        e.status === "valid" ? "bg-emerald-500/15 text-emerald-400" :
                        e.status === "risky" ? "bg-amber-500/15 text-amber-300" : "bg-muted text-muted-foreground"
                      }`}>{e.status}</span>
                      <span className="text-[10px] text-muted-foreground">{e.source}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Phone */}
            {dossier?.phone && (
              <div className="mt-3 text-sm">
                <span className="text-xs text-muted-foreground">Phone: </span>
                <a href={`tel:${dossier.phone}`} className="hover:underline">{dossier.phone}</a>
              </div>
            )}

            {/* Socials */}
            {Object.keys(dossier?.socials ?? {}).length > 0 && (
              <div className="mt-3">
                <div className="text-xs text-muted-foreground">Profiles</div>
                <div className="mt-1 flex flex-wrap gap-2">
                  {Object.entries(dossier.socials).map(([k, url]: [string, any]) => (
                    <a key={k} href={url} target="_blank" rel="noreferrer"
                      className="rounded-md border border-border px-2 py-0.5 text-xs capitalize text-sky-300 hover:bg-muted">
                      {k} 
                    </a>
                  ))}
                </div>
              </div>
            )}

            {/* Other people discovered */}
            {(dossier?.people ?? []).filter((p: any) => p.name).length > 0 && (
              <div className="mt-3">
                <div className="text-xs text-muted-foreground">People found</div>
                <ul className="mt-1 space-y-1 text-sm">
                  {dossier.people.filter((p: any) => p.name).map((p: any, i: number) => (
                    <li key={i} className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{p.name}</span>
                      {p.title && <span className="text-xs text-muted-foreground">{p.title}</span>}
                      {p.linkedin && <a href={p.linkedin} target="_blank" rel="noreferrer" className="text-xs text-sky-300 hover:underline">LinkedIn </a>}
                      {p.email && <a href={`mailto:${p.email}`} className="text-xs hover:underline">{p.email}</a>}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {dossier?.sources?.length > 0 && (
              <div className="mt-3 text-[10px] text-muted-foreground">Sources: {dossier.sources.join(", ")}</div>
            )}

            {!findingContacts && !dossier?.contact && (dossier?.allEmails ?? []).length === 0 && (
              <p className="mt-3 text-sm text-muted-foreground">
                No contact details yet. Click <span className="text-violet-300">Find contact details</span> to search
                the web, the site, and connected data providers.
              </p>
            )}
          </section>

          {(lead.top_opportunities ?? []).length > 0 && (
            <section className="col-span-full rounded-xl border border-border bg-card p-5">
              <h2 className="text-sm font-medium">Top Opportunities</h2>
              <ul className="mt-3 space-y-2">
                {(lead.top_opportunities as any[]).slice(0, 5).map((opp: any, i: number) => (
                  <li key={i} className="flex items-start gap-2 text-sm">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-muted text-xs">
                      {i + 1}
                    </span>
                    <div>
                      <div className="font-medium">{opp.title}</div>
                      <div className="text-xs text-muted-foreground">{opp.description}</div>
                      {opp.revenueImpactCentsPerMonth && (
                        <div className="text-xs text-emerald-400">
                          ~${(opp.revenueImpactCentsPerMonth / 100).toLocaleString()}/mo impact
                        </div>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      {!loading && tab === "audit" && (
        <div className="space-y-4">
          {audit ? (
            <>
              <div className="grid gap-4 sm:grid-cols-5">
                {([
                  ["Health", audit.health_score ?? audit.healthScore],
                  ["SEO", audit.seo_score ?? audit.seoScore],
                  ["Conversion", audit.conversion_score ?? audit.conversionScore],
                  ["Mobile", audit.mobile_score ?? audit.mobileScore],
                  ["AI Opp", audit.ai_opportunity_score ?? audit.aiOpportunityScore],
                ] as [string, number | null][]).map(([label, val]) => (
                  <div key={label} className="rounded-xl border border-border bg-card p-4 text-center">
                    <div className="text-xs text-muted-foreground">{label}</div>
                    <div className="mt-1 text-2xl font-semibold tabular-nums">
                      {val != null ? Number(val).toFixed(0) : "—"}
                    </div>
                  </div>
                ))}
              </div>
              {audit.findings && (
                <section className="rounded-xl border border-border bg-card p-5">
                  <h3 className="text-sm font-medium">Findings</h3>
                  <pre className="mt-2 max-h-60 overflow-auto text-xs text-muted-foreground">
                    {JSON.stringify(audit.findings, null, 2)}
                  </pre>
                </section>
              )}
            </>
          ) : (
            <div className="rounded-xl border border-border bg-card p-8 text-center">
              <p className="text-sm text-muted-foreground">No audit yet.</p>
              <button
                onClick={() => triggerAgent("audit")}
                className="mt-3 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
              >
                Run website analysis
              </button>
            </div>
          )}
        </div>
      )}

      {!loading && tab === "opportunities" && (
        <div className="space-y-4">
          {(lead.top_opportunities ?? []).length > 0 ? (
            (lead.top_opportunities as any[]).map((opp: any, i: number) => (
              <div key={i} className="rounded-xl border border-border bg-card p-5">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-medium">{opp.title}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">{opp.description}</p>
                  </div>
                  {opp.revenueImpactCentsPerMonth && (
                    <div className="text-right">
                      <div className="text-lg font-semibold text-emerald-400 tabular-nums">
                        ${(opp.revenueImpactCentsPerMonth / 100).toLocaleString()}
                      </div>
                      <div className="text-xs text-muted-foreground">per month</div>
                    </div>
                  )}
                </div>
                <div className="mt-2 flex gap-3 text-xs text-muted-foreground">
                  {opp.effort && <span>Effort: {opp.effort}</span>}
                  {opp.confidence && <span>Confidence: {(opp.confidence * 100).toFixed(0)}%</span>}
                  {opp.recommendedService && <span>Service: {opp.recommendedService}</span>}
                </div>
              </div>
            ))
          ) : (
            <div className="rounded-xl border border-border bg-card p-8 text-center">
              <p className="text-sm text-muted-foreground">No opportunities detected yet.</p>
              <button
                onClick={() => triggerAgent("opportunities")}
                className="mt-3 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
              >
                Detect AI opportunities
              </button>
            </div>
          )}
        </div>
      )}

      {!loading && tab === "outreach" && (
        <div className="space-y-4">
          {/* Action bar */}
          <div className="flex flex-wrap items-center gap-3">
            {outreachStatus && (
              <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">
                {outreachStatus.replace(/_/g, " ")}
              </span>
            )}
            <button
              onClick={prepareOutreach}
              disabled={outreachBusy}
              className="rounded-md border border-violet-500/40 bg-violet-500/10 px-3 py-1.5 text-sm font-medium text-violet-300 hover:bg-violet-500/20 disabled:opacity-50"
            >
              {outreachBusy ? "Preparing…" : drafts.length > 0 ? "Re-prepare outreach" : "Prepare outreach"}
            </button>
            {(() => {
              const hasUnsentEmail = drafts.some((d: any) => d.channel === "email" && d.status !== "sent");
              const inSequence = ["sequence_active", "awaiting_reply"].includes(outreachStatus ?? "");
              return (
                <>
                  {hasUnsentEmail && !inSequence && (
                    <button
                      onClick={approveAndSend}
                      disabled={outreachBusy}
                      title={contact?.email ? "Send step 1 now + schedule the email follow-ups" : "No contact email yet — Find contact details first"}
                      className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                    >
                      {outreachBusy ? "Sending…" : "Approve & send emails"}
                    </button>
                  )}
                  {inSequence && (
                    <button
                      onClick={stopSequence}
                      disabled={outreachBusy}
                      className="rounded-md border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-sm font-medium text-rose-300 hover:bg-rose-500/20 disabled:opacity-50"
                    >
                      Stop sequence
                    </button>
                  )}
                </>
              );
            })()}
          </div>
          {outreachMsg && <p className="text-xs text-muted-foreground">{outreachMsg}</p>}

          {/* Asset suggestion */}
          {asset && (
            <div className="rounded-xl border border-violet-500/30 bg-violet-500/[0.06] p-4">
              <div className="text-sm font-medium text-violet-300">
                Build to win: {asset.title ?? asset.type}
                {asset.effort && <span className="ml-2 text-[10px] text-muted-foreground">({asset.effort} effort)</span>}
              </div>
              {asset.description && <div className="mt-1 text-sm text-muted-foreground">{asset.description}</div>}
              {asset.why && <div className="mt-1 text-xs text-emerald-400/80">Why: {asset.why}</div>}
            </div>
          )}

          {/* Sequence plan — one multi-channel timeline (auto emails + manual LinkedIn) */}
          {drafts.length > 0 ? (
            (() => {
              // Email days follow the engine's cadence; LinkedIn uses the agent's planned offset.
              const emailDrafts = [...drafts].filter((d: any) => d.channel === "email").sort((a, b) => a.step - b.step);
              const emailDay = new Map<string, number>();
              let cum = 0;
              emailDrafts.forEach((d: any, i: number) => { cum += STEP_GAP_DAYS[i] ?? 7; emailDay.set(d.id, cum); });
              const dayOf = (d: any) => (d.channel === "email" ? (emailDay.get(d.id) ?? 0) : (d.sendOffsetDays ?? 0));
              const ordered = [...drafts].sort(
                (a, b) => dayOf(a) - dayOf(b) || (a.channel === "email" ? 0 : 1) - (b.channel === "email" ? 0 : 1) || a.step - b.step,
              );
              return ordered.map((draft: any) => {
                const isEmail = draft.channel === "email";
                const isLi = !isEmail;
                const day = dayOf(draft);
                return (
                  <div key={draft.id} className={`rounded-xl border p-5 ${isLi ? "border-sky-500/30 bg-sky-500/[0.04]" : "border-border bg-card"}`}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] uppercase">{isLi ? "LinkedIn" : "email"}</span>
                        <span className="rounded bg-muted/60 px-1.5 py-0.5 text-[10px] text-muted-foreground">Day {day}</span>
                        {isLi && draft.variant === "connect" && <span className="text-[10px] text-sky-300/80">connection request</span>}
                        {isLi && draft.variant === "dm" && <span className="text-[10px] text-sky-300/80">direct message</span>}
                        {isEmail && <span className="text-xs text-muted-foreground">Step {draft.step}</span>}
                        {isEmail && (draft.status === "pending" || draft.status === "approved") && (
                          <span className="text-xs text-muted-foreground">· {day === 0 ? "sends immediately on approval" : `sends day ${day} (if no reply yet)`}</span>
                        )}
                        {isEmail && (draft.status === "sent" || draft.status === "scheduled") && (
                          <span className="rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] text-emerald-400">{draft.status}{draft.sentAt ? ` ${new Date(draft.sentAt).toLocaleDateString()}` : ""}</span>
                        )}
                        {isLi && (draft.status === "sent"
                          ? <span className="rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] text-emerald-400">Sent{draft.sentAt ? ` ${new Date(draft.sentAt).toLocaleDateString()}` : ""}</span>
                          : <span className="rounded-full bg-sky-500/15 px-1.5 py-0.5 text-[10px] text-sky-300">Manual — you send</span>)}
                      </div>
                      {draft.status !== "sent" && editingDraft !== draft.id && (
                        <button onClick={() => startEditDraft(draft)} className="text-[11px] text-sky-300 hover:underline">Edit</button>
                      )}
                    </div>

                    {editingDraft === draft.id ? (
                      <div className="mt-3 space-y-2">
                        {isEmail && (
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
                          rows={8}
                          className="block w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm outline-none focus:ring-1 focus:ring-ring"
                        />
                        <div className="flex gap-2">
                          <button onClick={saveDraftEdit}
                            className="rounded-md bg-primary px-3 py-1 text-xs font-medium text-primary-foreground hover:opacity-90">Save</button>
                          <button onClick={() => setEditingDraft(null)}
                            className="rounded-md border border-border px-3 py-1 text-xs hover:bg-muted">Cancel</button>
                        </div>
                      </div>
                    ) : (
                      <>
                        {draft.subject && <div className="mt-2 font-medium">{draft.subject}</div>}
                        <div className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">{draft.body}</div>
                        {isLi && draft.status !== "sent" && (
                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            {linkedinUrl ? (
                              <a href={linkedinUrl} target="_blank" rel="noreferrer"
                                className="rounded-md border border-sky-500/40 bg-sky-500/10 px-2 py-1 text-[11px] font-medium text-sky-300 hover:bg-sky-500/20">Open profile ↗</a>
                            ) : (
                              <span className="text-[11px] text-rose-400">No LinkedIn URL — use “Find contact details” above</span>
                            )}
                            <a href="https://www.linkedin.com/messaging/" target="_blank" rel="noreferrer"
                              className="rounded-md border border-border px-2 py-1 text-[11px] hover:bg-muted">Open messaging ↗</a>
                            <button onClick={() => copyDm(draft.body)}
                              className="rounded-md border border-border px-2 py-1 text-[11px] hover:bg-muted">Copy text</button>
                            <button onClick={() => markLinkedinSent(draft.id)} disabled={liBusy === draft.id}
                              className="rounded-md bg-primary px-2 py-1 text-[11px] font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50">{liBusy === draft.id ? "…" : "Mark as sent"}</button>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                );
              });
            })()
          ) : (
            !outreachBusy && (
              <div className="rounded-xl border border-border bg-card p-8 text-center">
                <p className="text-sm text-muted-foreground">
                  No outreach drafts yet. Click <span className="text-violet-300">Prepare outreach</span> to enrich the
                  contact, pick an asset to build, and draft a personalized sequence.
                </p>
              </div>
            )
          )}
        </div>
      )}

      {!loading && tab === "activity" && (
        <div className="space-y-2">
          {activities.length > 0 ? (
            activities.map((a: any, i: number) => (
              <div key={i} className="flex items-start gap-3 rounded-lg px-3 py-2 text-sm hover:bg-muted/20">
                <div className="mt-0.5 h-2 w-2 shrink-0 rounded-full bg-muted-foreground/40" />
                <div className="flex-1">
                  <span className="font-medium">{a.verb?.replace(/_/g, " ")}</span>
                  <span className="ml-2 text-xs text-muted-foreground">
                    by {a.actor_type} · {new Date(a.created_at).toLocaleString()}
                  </span>
                  {a.meta && Object.keys(a.meta).length > 0 && (
                    <div className="mt-0.5 text-xs text-muted-foreground">
                      {JSON.stringify(a.meta)}
                    </div>
                  )}
                </div>
              </div>
            ))
          ) : (
            <p className="py-8 text-center text-sm text-muted-foreground">No activity yet.</p>
          )}
        </div>
      )}
    </div>
  );
}
