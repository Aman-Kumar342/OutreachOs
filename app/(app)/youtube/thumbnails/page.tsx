import { Image as ImageIcon, Trophy, Sparkles } from "lucide-react";
import { db } from "@/lib/db";
import { PageHeader, Card, CardHead, Pill, StatCard } from "@/components/ui/primitives";

export default async function ThumbnailLab() {
  const tests = await db.getThumbnailTests();
  const running = tests.filter((t) => t.status === "running").length;

  return (
    <div className="page">
      <PageHeader
        title="Thumbnail Lab"
        desc="A/B test thumbnails and titles before they ship — pick the click-winner."
        actions={<button className="btn btn-accent btn-sm"><Sparkles size={14} /> Generate variants</button>}
      />

      <div className="grid grid-3" style={{ marginBottom: 16 }}>
        <StatCard label="Active tests" value={String(running)} meta="collecting impressions" icon={<ImageIcon size={15} />} accent />
        <StatCard label="Avg CTR lift" value="+21%" meta="winner vs control" icon={<Trophy size={15} />} delta={{ value: "+21%", direction: "up" }} />
        <StatCard label="Variants generated" value="34" meta="this month" icon={<Sparkles size={15} />} />
      </div>

      <div className="stack">
        {tests.map((t) => {
          const top = Math.max(...t.variants.map((v) => v.ctr));
          return (
            <Card key={t.id}>
              <CardHead
                title={t.video}
                sub={`${t.variants.length} variants`}
                right={<div className="row gap-8">
                  <Pill variant={t.status === "running" ? "amber" : "pos"}>{t.status}</Pill>
                  <span className="pill pill-accent">{t.lift}</span>
                </div>}
              />
              <div className="card-body">
                {t.variants.map((v, i) => (
                  <div className="thumb-variant" key={i}>
                    <span className="row gap-8" style={{ fontWeight: v.winner ? 650 : 500 }}>
                      {v.winner && <Trophy size={13} style={{ color: "var(--amber)" }} />}
                      {v.label}
                    </span>
                    <span className="mono fw-600" style={{ color: v.ctr === top ? "var(--accent-strong)" : "var(--muted)" }}>{v.ctr}% CTR</span>
                    <span className="score-track" style={{ gridColumn: "1 / -1" }}>
                      <span className="score-fill" style={{ width: `${(v.ctr / 10) * 100}%`, background: v.winner ? "var(--accent)" : "var(--border-strong)" }} />
                    </span>
                    <span className="fs-11 text-faint" style={{ gridColumn: "1 / -1" }}>{v.impressions.toLocaleString("en-US")} impressions</span>
                  </div>
                ))}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
