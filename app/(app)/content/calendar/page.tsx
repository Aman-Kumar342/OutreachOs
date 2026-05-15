import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { db } from "@/lib/db";
import type { ContentStatus, PillVariant } from "@/lib/db";
import { PageHeader, Card, CardHead, Pill } from "@/components/ui/primitives";
import { Heatmap } from "@/components/ui/charts";

const STATUS_VARIANT: Record<ContentStatus, PillVariant> = {
  idea: "muted", brief: "blue", draft: "amber", review: "amber", scheduled: "accent", published: "pos",
};

const CHANNEL_COLORS: Record<string, string> = {
  Blog: "var(--accent)", LinkedIn: "var(--blue)", X: "var(--text)", Newsletter: "var(--amber)",
  YouTube: "var(--red)", Instagram: "var(--positive)", TikTok: "var(--muted)",
};

export default async function ContentCalendar() {
  const [pieces, calendar] = await Promise.all([db.getContentPieces(), db.getContentCalendar()]);

  const scheduled = pieces
    .filter((p) => p.status === "scheduled" || p.status === "review" || p.status === "draft")
    .sort((a, b) => a.due.localeCompare(b.due));

  return (
    <div className="page">
      <PageHeader
        title="Content Calendar"
        desc="Cadence heatmap and everything scheduled across channels."
        actions={<Link href="/content/ideas" className="btn btn-accent btn-sm">Schedule from ideas <ArrowUpRight size={14} /></Link>}
      />

      <Card className="card-pad" style={{ marginBottom: 16 }}>
        <div className="row-between" style={{ marginBottom: 14 }}>
          <span className="section-title">June 2026 — posting cadence</span>
          <div className="row gap-12">
            {Object.entries(CHANNEL_COLORS).slice(0, 5).map(([c, col]) => (
              <span key={c} className="row gap-6" style={{ fontSize: 11.5, color: "var(--muted)" }}>
                <span className="legend-dot" style={{ background: col }} /> {c}
              </span>
            ))}
          </div>
        </div>
        <Heatmap days={calendar} columns={10} />
      </Card>

      <Card>
        <CardHead title="Scheduled & upcoming" sub={`${scheduled.length} pieces queued`} />
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr>
              <th>Due</th><th>Title</th><th>Channel</th><th>Pillar</th><th>Owner</th><th>Words</th><th>Status</th>
            </tr></thead>
            <tbody>
              {scheduled.map((p) => (
                <tr key={p.id}>
                  <td className="cell-sub mono">{p.due}</td>
                  <td className="cell-strong" style={{ maxWidth: 300 }}>{p.title}</td>
                  <td><span className="row gap-6"><span className="legend-dot" style={{ background: CHANNEL_COLORS[p.channel] }} />{p.channel}</span></td>
                  <td className="cell-sub">{p.pillar}</td>
                  <td className="cell-sub">{p.owner}</td>
                  <td className="cell-sub mono">{p.wordCount || "—"}</td>
                  <td><Pill variant={STATUS_VARIANT[p.status]}>{p.status}</Pill></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
