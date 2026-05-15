import { Megaphone, AlertTriangle, Users, Send, MessageSquare, TrendingUp } from "lucide-react";
import { PageHeader, Card, CardHead, StatCard, Pill } from "@/components/ui/primitives";
import { getCampaigns } from "@/lib/atlas/mail";

export const dynamic = "force-dynamic";

function pct(n: number) {
  return `${Math.round(n * 100)}%`;
}

function fmtAge(ts: string | null) {
  if (!ts) return "—";
  const ms = Date.now() - new Date(ts).getTime();
  const h = Math.floor(ms / 3600_000);
  if (h < 1) return "just now";
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return d < 30 ? `${d}d ago` : new Date(ts).toISOString().slice(0, 10);
}

export default async function CampaignsPage() {
  const { campaigns, error, truncated } = await getCampaigns();

  const totals = campaigns.reduce(
    (acc, c) => ({
      leads: acc.leads + c.leads,
      contacted: acc.contacted + c.contacted,
      replied: acc.replied + c.replied,
      positive: acc.positive + c.positive,
    }),
    { leads: 0, contacted: 0, replied: 0, positive: 0 },
  );
  const overallReply = totals.contacted > 0 ? totals.replied / totals.contacted : 0;

  return (
    <div className="page fade-up">
      <PageHeader
        title="Campaigns"
        desc="Every outreach campaign grouped by the discovery niche that sourced it, with live send → reply → positive funnels. Find your best-performing niches and double down."
        actions={<span className="pill pill-accent"><Megaphone size={13} /> grouped by niche</span>}
      />

      {error && (
        <Card style={{ padding: "10px 14px", marginBottom: 12, borderLeft: "3px solid var(--amber)" }}>
          <div className="row gap-8 fs-12" style={{ color: "var(--muted)" }}>
            <AlertTriangle size={13} style={{ color: "var(--amber)" }} /> {error}
          </div>
        </Card>
      )}

      <div className="grid grid-4" style={{ marginBottom: 16 }}>
        <StatCard label="Campaigns" value={String(campaigns.length)} meta="distinct niches" icon={<Megaphone size={15} />} accent />
        <StatCard label="Leads" value={totals.leads.toLocaleString("en-US")} meta={`${totals.contacted.toLocaleString("en-US")} contacted`} icon={<Users size={15} />} />
        <StatCard label="Replies" value={String(totals.replied)} meta={`${pct(overallReply)} reply rate`} icon={<MessageSquare size={15} />} />
        <StatCard label="Positive" value={String(totals.positive)} meta="interested replies" icon={<TrendingUp size={15} />} />
      </div>

      <Card>
        <CardHead
          title="By campaign"
          sub="Sorted by lead volume. Reply rate = leads that replied ÷ leads contacted."
          right={truncated ? <span className="pill pill-amber"><AlertTriangle size={12} /> top 4000 leads (counts shown are exact)</span> : <span className="pill pill-muted"><Send size={12} /> live</span>}
        />
        <div className="card-body">
          {campaigns.length === 0 && !error && (
            <div className="text-muted fs-13" style={{ padding: "24px 0", textAlign: "center" }}>
              <Megaphone size={20} style={{ opacity: 0.4, marginBottom: 6 }} />
              <div>No campaigns yet. Search for leads in a niche and start outreach — they&apos;ll group here.</div>
            </div>
          )}
          {campaigns.length > 0 && (
            <div className="tbl-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Campaign (niche)</th>
                    <th style={{ textAlign: "right" }}>Leads</th>
                    <th style={{ textAlign: "right" }}>Contacted</th>
                    <th style={{ textAlign: "right" }}>Sent</th>
                    <th style={{ textAlign: "right" }}>Replied</th>
                    <th style={{ textAlign: "right" }}>Reply rate</th>
                    <th style={{ textAlign: "right" }}>Positive</th>
                    <th style={{ textAlign: "right" }}>Handoff</th>
                    <th style={{ textAlign: "right" }}>Last activity</th>
                  </tr>
                </thead>
                <tbody>
                  {campaigns.map((c) => (
                    <tr key={c.query}>
                      <td className="fs-13 fw-600" style={{ maxWidth: 280, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={c.query}>{c.query}</td>
                      <td className="mono fs-12" style={{ textAlign: "right" }}>{c.leads}</td>
                      <td className="mono fs-12" style={{ textAlign: "right" }}>{c.contacted}</td>
                      <td className="mono fs-12" style={{ textAlign: "right" }}>{c.sent}</td>
                      <td className="mono fs-12" style={{ textAlign: "right" }}>{c.replied}</td>
                      <td style={{ textAlign: "right" }}>
                        <Pill variant={c.replyRate >= 0.1 ? "pos" : c.replyRate > 0 ? "amber" : "muted"}>{pct(c.replyRate)}</Pill>
                      </td>
                      <td className="mono fs-12" style={{ textAlign: "right", color: c.positive > 0 ? "var(--positive)" : undefined }}>{c.positive}</td>
                      <td className="mono fs-12" style={{ textAlign: "right" }}>{c.handoff || ""}</td>
                      <td className="cell-sub fs-12" style={{ textAlign: "right" }}>{fmtAge(c.lastActivityAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
