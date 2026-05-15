import { Plus } from "lucide-react";
import { db } from "@/lib/db";
import type { YtStage } from "@/lib/db";
import { PageHeader, Card } from "@/components/ui/primitives";

const STAGES: { key: YtStage; label: string }[] = [
  { key: "scripting", label: "Scripting" },
  { key: "filming", label: "Filming" },
  { key: "editing", label: "Editing" },
  { key: "thumbnail", label: "Thumbnail" },
  { key: "scheduled", label: "Scheduled" },
  { key: "published", label: "Published" },
];

export default async function YouTubeVideos() {
  const videos = await db.getYtVideos();

  return (
    <div className="page">
      <PageHeader
        title="Video Pipeline"
        desc="Every video from idea to upload, by production stage."
        actions={<button className="btn btn-accent btn-sm"><Plus size={14} /> New video</button>}
      />

      <div className="kanban">
        {STAGES.map((stage) => {
          const items = videos.filter((v) => v.stage === stage.key);
          return (
            <div className="kan-col" key={stage.key}>
              <div className="kan-head">
                <span className="kan-title">{stage.label}</span>
                <span className="badge">{items.length}</span>
              </div>
              {items.map((v) => (
                <div className="kan-card" key={v.id}>
                  <div style={{ fontWeight: 600, marginBottom: 6 }}>{v.title}</div>
                  <div className="row-between" style={{ fontSize: 11.5, color: "var(--faint)" }}>
                    <span>{v.duration !== "—" ? v.duration : "—"}</span>
                    <span>{v.publishDate}</span>
                  </div>
                  {v.thumbnailScore > 0 && (
                    <div className="row gap-6" style={{ marginTop: 7 }}>
                      <span className="fs-11 text-faint">Thumb</span>
                      <span className="score-track" style={{ flex: 1 }}><span className="score-fill" style={{ width: `${v.thumbnailScore}%` }} /></span>
                      <span className="mono fs-11">{v.thumbnailScore}</span>
                    </div>
                  )}
                </div>
              ))}
              {items.length === 0 && <div className="fs-12 text-faint" style={{ padding: "8px 2px" }}>Empty</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
