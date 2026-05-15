import {
  Building2, Target as TargetIcon, Users, ShieldCheck, FileText,
  Cpu, Sparkles, CalendarClock, ArrowUpRight, Info
} from "lucide-react";
import { db } from "@/lib/db";
import { PageHeader, Card, CardHead, StatCard, Pill } from "@/components/ui/primitives";
import type { PillVariant } from "@/lib/db/types";

const POLICY_LABELS: Record<string, string> = {
  pricing: "Pricing",
  guarantees: "Guarantees",
  outreachSend: "Outreach send",
  proposalSend: "Proposal send",
  publicClaims: "Public claims"
};

const QUAL_MODE: Record<string, { label: string; variant: PillVariant }> = {
  normal: { label: "Normal", variant: "pos" },
  raised: { label: "Raised", variant: "amber" },
  locked: { label: "Locked", variant: "red" }
};

const SPEC_SOURCES = [
  { name: "Revenue-Intelligence-Engine-Spec-v4.docx", path: "docs/Revenue-Intelligence-Engine-Spec-v4.docx", meta: "Source spec · v4" },
  { name: "Revenue-Intelligence-Engine-Spec-v4.md", path: "docs/parsed/Revenue-Intelligence-Engine-Spec-v4.md", meta: "Parsed markdown" },
  { name: "MASTER-BUILD-PLAN.md", path: "docs/MASTER-BUILD-PLAN.md", meta: "Build plan" }
];

function prettyMode(mode: string) {
  return QUAL_MODE[mode] ?? { label: mode, variant: "muted" as PillVariant };
}

export default async function SettingsPage() {
  const agency = await db.getAgency();
  const cap = agency.capacity;
  const qual = prettyMode(cap.qualificationMode);
  const policyEntries = Object.entries(agency.approvalPolicy);
  const humanCount = policyEntries.filter(([, v]) => v === "human_required").length;

  return (
    <div className="page">
      <PageHeader
        title="Settings"
        desc="Agency profile, goals, capacity and approval policy."
        actions={
          <>
            <button className="btn btn-ghost btn-sm">Export config</button>
            <button className="btn btn-subtle btn-sm">Edit (locked)</button>
          </>
        }
      />

      {/* Summary tiles */}
      <div className="grid grid-4" style={{ marginBottom: 16 }}>
        <StatCard
          label="Current MRR"
          value={`$${agency.currentMrr.toLocaleString("en-US")}`}
          meta={`Target $${agency.targetMrr.toLocaleString("en-US")}`}
          icon={<TargetIcon size={15} />}
          accent
        />
        <StatCard
          label="Active clients"
          value={`${cap.activeClients} / ${cap.maxActiveClients}`}
          meta={`${cap.maxActiveClients - cap.activeClients} slots open`}
          icon={<Users size={15} />}
        />
        <StatCard
          label="Onboarding"
          value={`${cap.usedOnboardingSlotsThisMonth} / ${cap.onboardingSlotsPerMonth}`}
          meta="Slots used this month"
          icon={<CalendarClock size={15} />}
        />
        <StatCard
          label="Human approvals"
          value={`${humanCount} / ${policyEntries.length}`}
          meta="Actions gated"
          icon={<ShieldCheck size={15} />}
        />
      </div>

      {/* Profile + Goals */}
      <div className="grid" style={{ gridTemplateColumns: "minmax(0,2fr) minmax(0,1fr)", marginBottom: 16 }}>
        <Card>
          <CardHead title="Agency profile" sub="Services offered and engineering capabilities" right={<Building2 size={16} className="text-faint" />} />
          <div className="card-body">
            <div className="eyebrow" style={{ marginBottom: 10 }}>Services</div>
            <div className="row wrap gap-8" style={{ marginBottom: 18 }}>
              {agency.services.map((s) => (
                <span key={s} className="pill pill-accent"><Sparkles size={11} /> {s}</span>
              ))}
            </div>
            <div className="eyebrow" style={{ marginBottom: 10 }}>Capabilities</div>
            <div className="row wrap gap-8">
              {agency.capabilities.map((c) => (
                <span key={c} className="badge"><Cpu size={11} /> {c}</span>
              ))}
            </div>
          </div>
        </Card>

        <Card>
          <CardHead title="Goals" sub="6-month revenue target" right={<TargetIcon size={16} className="text-faint" />} />
          <div className="card-body">
            <dl className="kv">
              <dt>Current MRR</dt>
              <dd className="mono">${agency.currentMrr.toLocaleString("en-US")}</dd>
              <dt>Target MRR</dt>
              <dd className="mono">${agency.targetMrr.toLocaleString("en-US")}</dd>
              <dt>Timeline</dt>
              <dd className="mono">{agency.timelineMonths} months</dd>
              <dt>Avg MRR / client</dt>
              <dd className="mono">${agency.targetAvgMrrPerClient.toLocaleString("en-US")}</dd>
            </dl>
          </div>
        </Card>
      </div>

      {/* Capacity + Approval policy */}
      <div className="grid" style={{ gridTemplateColumns: "minmax(0,1fr) minmax(0,2fr)", marginBottom: 16 }}>
        <Card>
          <CardHead title="Capacity" sub="Delivery and onboarding limits" right={<Users size={16} className="text-faint" />} />
          <div className="card-body">
            <dl className="kv">
              <dt>Engineers</dt>
              <dd className="mono">{cap.engineers}</dd>
              <dt>Max clients</dt>
              <dd className="mono">{cap.maxActiveClients}</dd>
              <dt>Onboarding / mo</dt>
              <dd className="mono">{cap.onboardingSlotsPerMonth}</dd>
              <dt>Qualification</dt>
              <dd><Pill variant={qual.variant}>{qual.label}</Pill></dd>
            </dl>
          </div>
        </Card>

        <Card>
          <CardHead title="Approval policy" sub={`${humanCount} of ${policyEntries.length} actions require a human`} right={<ShieldCheck size={16} className="text-faint" />} />
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Action</th>
                  <th className="right">Policy</th>
                </tr>
              </thead>
              <tbody>
                {policyEntries.map(([key, value]) => (
                  <tr key={key}>
                    <td className="cell-strong">{POLICY_LABELS[key] ?? key}</td>
                    <td className="right">
                      {value === "human_required"
                        ? <Pill variant="amber">Human required</Pill>
                        : <Pill variant="muted">Auto</Pill>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="card-foot">
            <div className="row gap-8" style={{ alignItems: "flex-start" }}>
              <Info size={14} className="text-faint" style={{ marginTop: 2, flexShrink: 0 }} />
              <span className="fs-12 text-muted">High-stakes actions — pricing, guarantees, outreach and public claims — always require a human, regardless of agent confidence.</span>
            </div>
          </div>
        </Card>
      </div>

      {/* Spec sources */}
      <Card>
        <CardHead title="Spec sources" sub="Grounding documents for the intelligence engine" right={<FileText size={16} className="text-faint" />} />
        <div className="card-body" style={{ paddingTop: 4, paddingBottom: 4 }}>
          {SPEC_SOURCES.map((doc) => (
            <div className="lrow" key={doc.path}>
              <span className="stat-ico"><FileText size={15} /></span>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div className="lrow-title">{doc.name}</div>
                <div className="lrow-sub mono">{doc.path}</div>
              </div>
              <div className="row gap-12">
                <span className="badge">{doc.meta}</span>
                <ArrowUpRight size={15} className="text-faint" />
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
