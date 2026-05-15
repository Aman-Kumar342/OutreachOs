import { Lightbulb, Check, Sparkles } from "lucide-react";
import { db } from "@/lib/db";
import type { PillVariant } from "@/lib/db";
import { PageHeader, Card, CardHead, ScoreBar, Pill, StatCard } from "@/components/ui/primitives";

const STATUS_VARIANT: Record<string, PillVariant> = { new: "blue", approved: "pos", parked: "muted" };

export default async function ContentIdeas() {
  const ideas = await db.getContentIdeas();
  const approved = ideas.filter((i) => i.status === "approved").length;
  const avgScore = Math.round(ideas.reduce((s, i) => s + i.score, 0) / ideas.length);

  return (
    <div className="page">
      <PageHeader
        title="Ideation"
        desc="AI-sourced content ideas scored by demand, difficulty, and fit — approve what to brief."
        actions={<button className="btn btn-accent btn-sm"><Sparkles size={14} /> Generate ideas</button>}
      />

      <div className="grid grid-3" style={{ marginBottom: 16 }}>
        <StatCard label="Ideas in backlog" value={String(ideas.length)} meta="awaiting triage" icon={<Lightbulb size={15} />} accent />
        <StatCard label="Approved" value={String(approved)} meta="ready to brief" icon={<Check size={15} />} />
        <StatCard label="Avg opportunity" value={String(avgScore)} meta="across backlog" icon={<Sparkles size={15} />} />
      </div>

      <Card>
        <CardHead title="Idea backlog" sub="ranked by opportunity score" />
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr>
              <th>Idea</th><th>Angle</th><th>Channel</th><th>Source</th><th>Demand</th><th>Difficulty</th><th>Score</th><th>Status</th>
            </tr></thead>
            <tbody>
              {ideas.map((idea) => (
                <tr key={idea.id} className={idea.score >= 85 ? "tr-highlight" : ""}>
                  <td className="cell-strong" style={{ maxWidth: 280 }}>{idea.title}</td>
                  <td className="cell-sub">{idea.angle}</td>
                  <td className="cell-sub">{idea.channel}</td>
                  <td className="cell-sub">{idea.source}</td>
                  <td className="cell-sub">{idea.volume}</td>
                  <td><div style={{ width: 84 }}><ScoreBar score={idea.difficulty} /></div></td>
                  <td><div style={{ width: 84 }}><ScoreBar score={idea.score} /></div></td>
                  <td><Pill variant={STATUS_VARIANT[idea.status]}>{idea.status}</Pill></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
