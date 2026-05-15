import { Plus } from "lucide-react";
import { db } from "@/lib/db";
import type { RenderStatus, PillVariant } from "@/lib/db";
import { PageHeader, Card, CardHead, Pill } from "@/components/ui/primitives";

const RENDER_VARIANT: Record<RenderStatus, PillVariant> = {
  queued: "muted", rendering: "blue", review: "amber", done: "pos", failed: "red",
};
const RENDER_COLOR: Record<RenderStatus, string> = {
  queued: "var(--gray-dot)", rendering: "var(--blue)", review: "var(--amber)", done: "var(--positive)", failed: "var(--red)",
};

export default async function VideoPipeline() {
  const [pipeline, jobs] = await Promise.all([db.getVideoPipeline(), db.getRenderJobs()]);

  return (
    <div className="page">
      <PageHeader
        title="Production Pipeline"
        desc="Concept → script → storyboard → render → review → publish."
        actions={<button className="btn btn-accent btn-sm"><Plus size={14} /> New production</button>}
      />

      <div className="kanban" style={{ marginBottom: 16 }}>
        {pipeline.map((stage) => (
          <div className="kan-col" key={stage.stage}>
            <div className="kan-head">
              <span className="kan-title">{stage.stage}</span>
              <span className="badge">{stage.count}</span>
            </div>
            {stage.items.map((item, i) => (
              <div className="kan-card" key={i}>{item}</div>
            ))}
          </div>
        ))}
      </div>

      <Card>
        <CardHead title="Render jobs" sub="live render farm status" />
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr><th>Title</th><th>Format</th><th>Model</th><th>Duration</th><th>Progress</th><th>ETA</th><th>Status</th></tr></thead>
            <tbody>
              {jobs.map((j) => (
                <tr key={j.id}>
                  <td className="cell-strong" style={{ maxWidth: 260 }}>{j.title}</td>
                  <td className="cell-sub">{j.format}</td>
                  <td className="cell-sub">{j.model}</td>
                  <td className="cell-sub mono">{j.duration}</td>
                  <td>
                    <div className="jobbar" style={{ width: 90 }}>
                      <div className="jobbar-fill" style={{ width: `${j.progress}%`, background: RENDER_COLOR[j.status] }} />
                    </div>
                  </td>
                  <td className="cell-sub mono">{j.eta}</td>
                  <td><Pill variant={RENDER_VARIANT[j.status]}>{j.status}</Pill></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
