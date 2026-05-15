import { Plus, Megaphone } from "lucide-react";
import { db } from "@/lib/db";
import { PageHeader, Card, CardHead, Pill, StatCard, ProgressBar } from "@/components/ui/primitives";

export default async function GtmCampaigns() {
  const campaigns = await db.getGtmCampaigns();
  const totalBudget = campaigns.reduce((s, c) => s + c.budget, 0);
  const totalSpent = campaigns.reduce((s, c) => s + c.spent, 0);
  const totalLeads = campaigns.reduce((s, c) => s + c.leads, 0);
  const live = campaigns.filter((c) => c.stage === "Live" || c.stage === "Optimizing").length;

  return (
    <div className="page">
      <PageHeader
        title="Campaigns"
        desc="Every GTM campaign with spend, leads, CAC, and ROAS."
        actions={<button className="btn btn-accent btn-sm"><Plus size={14} /> New campaign</button>}
      />

      <div className="grid grid-4" style={{ marginBottom: 16 }}>
        <StatCard label="Active campaigns" value={String(live)} meta={`${campaigns.length} total`} icon={<Megaphone size={15} />} accent />
        <StatCard label="Budget deployed" value={`$${(totalSpent / 1000).toFixed(1)}k`} meta={`of $${(totalBudget / 1000).toFixed(0)}k`} />
        <StatCard label="Leads generated" value={String(totalLeads)} meta="all campaigns" />
        <StatCard label="Best ROAS" value="8.0x" meta="YouTube → audit funnel" delta={{ value: "+8.0x", direction: "up" }} />
      </div>

      <Card>
        <CardHead title="All campaigns" sub="performance by channel" />
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr>
              <th>Campaign</th><th>Channel</th><th>Stage</th><th>Budget</th><th>Leads</th><th>CAC</th><th>ROAS</th>
            </tr></thead>
            <tbody>
              {campaigns.map((c) => (
                <tr key={c.id}>
                  <td className="cell-strong" style={{ maxWidth: 260 }}>{c.name}</td>
                  <td className="cell-sub">{c.channel}</td>
                  <td><Pill variant={c.statusVariant}>{c.stage}</Pill></td>
                  <td style={{ minWidth: 130 }}>
                    <div className="row-between fs-11 text-faint" style={{ marginBottom: 4 }}>
                      <span className="mono">${(c.spent / 1000).toFixed(1)}k</span>
                      <span className="mono">${(c.budget / 1000).toFixed(0)}k</span>
                    </div>
                    <ProgressBar value={c.budget ? (c.spent / c.budget) * 100 : 0} />
                  </td>
                  <td className="mono cell-sub">{c.leads}</td>
                  <td className="mono cell-sub">{c.cac}</td>
                  <td><span className={`mono fw-600 ${c.roas !== "—" && parseFloat(c.roas) >= 4 ? "text-pos" : "text-muted"}`}>{c.roas}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
