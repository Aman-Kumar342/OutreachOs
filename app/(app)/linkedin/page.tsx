import { Linkedin, Flame, TrendingUp, Users, FileText, ExternalLink, Bookmark } from "lucide-react";
import { db } from "@/lib/db";
import { PageHeader, Card, CardHead, Pill } from "@/components/ui/primitives";
import { LinkedinExplorer } from "./LinkedinExplorer";
import { SwipeFile } from "./SwipeFile";
import { OurDrafts } from "./OurDrafts";
import { LeaderboardPanel } from "./LeaderboardPanel";
import { RefreshDraftsButton } from "@/components/RefreshDraftsButton";

function fmt(n: number) {
  return n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, "") + "k" : String(n);
}

export default async function LinkedinPage() {
  const [analysis, swipe, drafts] = await Promise.all([db.getLinkedinAnalysis(), db.getLinkedinSwipe(), db.getLinkedinDrafts()]);
  const creators = analysis.creators;

  // Lightweight analysis for the client explorer: keep stats/hooks/words, drop
  // the heavy topPosts bodies (the explorer fetches full posts per creator).
  const analysisLite = { ...analysis, creators: creators.map((c) => ({ ...c, topPosts: [] })) };

  const totalOriginal = creators.reduce((a, c) => a + c.originalCount, 0);
  const totalOutliers = creators.reduce((a, c) => a + c.outlierCount, 0);
  const rising = creators.filter((c) => c.growth.rising);
  const maxMedian = Math.max(...creators.map((c) => c.engagement.median), 1);

  // Biggest single posts across everyone (with verbatim text).
  const allTop = creators
    .flatMap((c) => c.topPosts.map((p) => ({ ...p, creator: c.name })))
    .sort((a, b) => b.total - a.total)
    .slice(0, 6);

  const kpis = [
    { label: "Creators analyzed", value: String(analysis.creatorCount), sub: "confirmed to the right person", tone: "var(--accent-strong)", icon: Users },
    { label: "Original posts", value: String(totalOriginal), sub: `${analysis.totalPosts} scraped incl. reposts`, tone: "var(--text)", icon: FileText },
    { label: "Outlier posts", value: String(totalOutliers), sub: "beat their own median by 2.5x+", tone: "var(--red)", icon: Flame },
    { label: "Rising creators", value: String(rising.length), sub: "engagement trending up", tone: "var(--positive)", icon: TrendingUp },
  ];

  return (
    <div className="page fade-up">
      <PageHeader
        title="LinkedIn Content Intelligence"
        desc={`Real posts scraped via Apify, analyzed ${analysis.generatedAt}. Verbatim text, real engagement, outliers vs each creator's own baseline.`}
        actions={<>
          <span className="pill pill-muted">cost ${analysis.costUsd.toFixed(2)}</span>
          <span className="pill pill-accent"><Linkedin size={13} /> {analysis.creatorCount} profiles</span>
        </>}
      />

      <div className="grid grid-4" style={{ marginBottom: 16 }}>
        {kpis.map((k) => (
          <div key={k.label} className="card stat-card">
            <div className="row-between">
              <span className="stat-label">{k.label}</span>
              <span className="stat-ico accent"><k.icon size={14} /></span>
            </div>
            <div className="stat-value" style={{ color: k.tone, fontSize: 24 }}>{k.value}</div>
            <div className="stat-meta">{k.sub}</div>
          </div>
        ))}
      </div>

      {/* Leaderboard + biggest outliers */}
      <div className="grid" style={{ gridTemplateColumns: "minmax(0,1fr) minmax(0,1.2fr)", gap: 16, marginBottom: 16 }}>
        <Card>
          <CardHead title="Engagement leaderboard" sub="Median engagement per original post. Click a creator for detail and best posts." right={<TrendingUp size={14} />} />
          <LeaderboardPanel creators={analysisLite.creators} maxMedian={maxMedian} />
        </Card>

        <Card>
          <CardHead title="Biggest hits in the peer set" sub="Highest-engagement posts, verbatim. This is what is actually working." right={<Flame size={14} />} />
          <div className="card-body" style={{ paddingTop: 6, maxHeight: 620, overflowY: "auto" }}>
            {allTop.map((p) => (
              <div key={p.id} className="card" style={{ padding: 12, marginBottom: 10, borderLeft: p.isOutlier ? "3px solid var(--red)" : "3px solid var(--border)" }}>
                <div className="row-between" style={{ marginBottom: 6 }}>
                  <span className="fs-12 fw-600">{p.creator}</span>
                  <span className="mono fs-12 text-accent fw-600">{fmt(p.total)} eng.</span>
                </div>
                <div className="fs-13" style={{ whiteSpace: "pre-wrap", lineHeight: 1.5 }}>
                  {p.content.length > 360 ? p.content.slice(0, 360) + "..." : p.content}
                </div>
                <div className="row gap-12 mono fs-11 text-faint" style={{ marginTop: 8 }}>
                  <span>♥ {fmt(p.likes)}</span><span>💬 {fmt(p.comments)}</span><span>↻ {fmt(p.shares)}</span>
                  <a href={p.url} target="_blank" rel="noreferrer" className="row gap-4 text-accent" style={{ marginLeft: "auto" }}><ExternalLink size={11} /> open</a>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Our drafts, modeled on the winners, grounded in real proof */}
      <Card style={{ marginBottom: 16 }}>
        <CardHead
          title={`This week's drafts: ${drafts.drafts.length} posts across 7 days`}
          sub="14 posts (2/day), modeled on this week's winning archetypes and grounded only in real proof-library numbers. Auto-refreshes weekly; refresh manually for the last 7 days anytime. Behind the approval gate."
          right={<div className="row gap-8"><RefreshDraftsButton endpoint="/api/linkedin/refresh" /><span className="pill pill-amber"><Bookmark size={13} /> {drafts.drafts.length} drafts</span></div>}
        />
        <div className="card-body">
          <OurDrafts drafts={drafts} />
        </div>
      </Card>

      {/* Outlier swipe file */}
      <Card style={{ marginBottom: 16 }}>
        <CardHead
          title={`Outlier swipe file: ${swipe.totalOutliers} hooks that overperformed`}
          sub="Every post that beat its creator's own median by 2.5x+, ranked, classified by hook type, with how to adapt it to our outcome-led style. Verbatim, copyable."
          right={<span className="pill pill-accent"><Bookmark size={13} /> swipe</span>}
        />
        <div className="card-body">
          <SwipeFile swipe={swipe} />
        </div>
      </Card>

      {/* Per-creator deep dive */}
      <Card style={{ marginBottom: 16 }}>
        <CardHead title="Creator deep dive" sub="Pick a creator: their stats, hooks, topic words, and every post word for word with outliers flagged." />
        <div className="card-body">
          <LinkedinExplorer analysis={analysisLite} />
        </div>
      </Card>

      {/* Honesty footer */}
      <div className="col gap-6 text-faint fs-12">
        <div><span className="fw-600">Method:</span> {analysis.note}</div>
        {analysis.skipped.length > 0 && (
          <div><span className="fw-600">Excluded:</span> {analysis.skipped.map((s) => `${s.slug} (${s.reason})`).join("; ")}</div>
        )}
        <div><span className="fw-600">Source:</span> {analysis.source}. Engagement is real and current as of scrape date; follower counts not used (outliers measured against each creator&apos;s own median).</div>
      </div>
    </div>
  );
}
