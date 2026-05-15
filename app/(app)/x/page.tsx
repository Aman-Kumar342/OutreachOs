import { Twitter, Flame, TrendingUp, Users, FileText, ExternalLink, Bookmark, PieChart, Sparkles, Radar } from "lucide-react";
import { db } from "@/lib/db";
import { PageHeader, Card, CardHead } from "@/components/ui/primitives";
import { XLeaderboard } from "./XLeaderboard";
import { XExplorer } from "./XExplorer";
import { XSwipeFile } from "./XSwipeFile";
import { OurXDrafts } from "./OurXDrafts";
import { TopicMix } from "./TopicMix";
import { TrendingPanel } from "./TrendingPanel";

function fmt(n: number) {
  return n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, "") + "k" : String(n);
}

export default async function XPage() {
  const [analysis, swipe, drafts, trends] = await Promise.all([
    db.getXAnalysis(), db.getXSwipe(), db.getXDrafts(), db.getXTrends(),
  ]);
  const creators = analysis.creators;

  // Lightweight payload for the client explorer: drop the heavy topPosts bodies
  // (the explorer fetches full posts per creator from /api/x-posts).
  const analysisLite = { ...analysis, creators: creators.map((c) => ({ ...c, topPosts: [] })) };

  const totalOutliers = creators.reduce((a, c) => a + c.outlierCount, 0);
  const rising = creators.filter((c) => c.growth.rising);
  const maxMedian = Math.max(...creators.map((c) => c.engagement.median), 1);

  const allTop = creators
    .flatMap((c) => c.topPosts.map((p) => ({ ...p, creator: c.name, handle: c.handle })))
    .sort((a, b) => b.total - a.total)
    .slice(0, 6);

  const kpis = [
    { label: "Creators analyzed", value: String(analysis.creatorCount), sub: "top voices in the niche", tone: "var(--accent-strong)", icon: Users },
    { label: "Tweets analyzed", value: String(analysis.totalPosts), sub: "verbatim, with engagement", tone: "var(--text)", icon: FileText },
    { label: "Outlier tweets", value: String(totalOutliers), sub: "beat their own median 2.5x+", tone: "var(--red)", icon: Flame },
    { label: "Rising creators", value: String(rising.length), sub: "engagement trending up", tone: "var(--positive)", icon: TrendingUp },
  ];

  return (
    <div className="page fade-up">
      <PageHeader
        title="X / Twitter Content Intelligence"
        desc={`Top voices in AI-GTM/outreach, analyzed ${analysis.generatedAt}. Verbatim tweets, real engagement, topic mix, outliers vs each creator's own baseline — plus daily posts grounded in our proof.`}
        actions={<>
          {analysis.isSampleData && <span className="pill pill-amber">sample data — wire live scrape</span>}
          <span className="pill pill-accent"><Twitter size={13} /> {analysis.creatorCount} profiles</span>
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

      {/* What % of posts are about what (aggregate topic mix) */}
      <Card style={{ marginBottom: 16 }}>
        <CardHead title="What the niche posts about" sub="Share of posts by topic across the whole peer set, with average engagement per topic. This is where the conversation actually is." right={<PieChart size={14} />} />
        <div className="card-body"><TopicMix mix={analysis.topicMix} /></div>
      </Card>

      {/* Leaderboard + biggest outliers */}
      <div className="grid" style={{ gridTemplateColumns: "minmax(0,1fr) minmax(0,1.2fr)", gap: 16, marginBottom: 16 }}>
        <Card>
          <CardHead title="Engagement leaderboard" sub="Median engagement per post. Click a creator for their topic mix, stats, and best posts." right={<TrendingUp size={14} />} />
          <XLeaderboard creators={analysisLite.creators} maxMedian={maxMedian} />
        </Card>

        <Card>
          <CardHead title="Biggest hits in the peer set" sub="Highest-engagement tweets, verbatim. This is what is actually working." right={<Flame size={14} />} />
          <div className="card-body" style={{ paddingTop: 6, maxHeight: 620, overflowY: "auto" }}>
            {allTop.map((p) => (
              <div key={p.id} className="card" style={{ padding: 12, marginBottom: 10, borderLeft: p.isOutlier ? "3px solid var(--red)" : "3px solid var(--border)" }}>
                <div className="row-between" style={{ marginBottom: 6 }}>
                  <span className="fs-12 fw-600 row gap-6">{p.creator} <span className="cell-sub mono">{p.handle}</span></span>
                  <span className="mono fs-12 text-accent fw-600">{fmt(p.total)} eng.</span>
                </div>
                <div className="fs-13" style={{ whiteSpace: "pre-wrap", lineHeight: 1.5 }}>
                  {p.content.length > 360 ? p.content.slice(0, 360) + "..." : p.content}
                </div>
                <div className="row gap-12 mono fs-11 text-faint" style={{ marginTop: 8 }}>
                  <span>♥ {fmt(p.likes)}</span><span>💬 {fmt(p.replies)}</span><span>↻ {fmt(p.reposts)}</span>
                  <a href={p.url} target="_blank" rel="noreferrer" className="row gap-4 text-accent" style={{ marginLeft: "auto" }}><ExternalLink size={11} /> open</a>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Daily posts: ready to post, grounded in proof */}
      <Card style={{ marginBottom: 16 }}>
        <CardHead
          title={`Daily posts: ${drafts.drafts.length} ready for review`}
          sub="Ready-to-post drafts modeled on the winning archetypes, with every number grounded in our proof library. Draft status, behind the approval gate."
          right={<span className="pill pill-amber"><Sparkles size={13} /> {drafts.drafts.length} drafts</span>}
        />
        <div className="card-body"><OurXDrafts drafts={drafts} /></div>
      </Card>

      {/* Trending: hashtags, topics, ideas (stay relevant, in-context) */}
      <Card style={{ marginBottom: 16 }}>
        <CardHead
          title="Stay relevant: trends & ideas"
          sub={`${trends.window}. Trending hashtags and topics derived from the analyzed peer set, plus post ideas that pair a live trend with something we can actually back.`}
          right={<span className="pill pill-accent"><Radar size={13} /> {trends.window}</span>}
        />
        <div className="card-body"><TrendingPanel trends={trends} /></div>
      </Card>

      {/* Outlier swipe file */}
      <Card style={{ marginBottom: 16 }}>
        <CardHead
          title={`Outlier swipe file: ${swipe.totalOutliers} hooks that overperformed`}
          sub="Every tweet that beat its creator's own median by 2.5x+, ranked, classified by hook type, with how to adapt it to our outcome-led style. Verbatim, copyable."
          right={<span className="pill pill-accent"><Bookmark size={13} /> swipe</span>}
        />
        <div className="card-body"><XSwipeFile swipe={swipe} /></div>
      </Card>

      {/* Per-creator deep dive */}
      <Card style={{ marginBottom: 16 }}>
        <CardHead title="Creator deep dive" sub="Pick a creator: their topic mix, hooks, the words they lean on, and every post word for word with outliers flagged." />
        <div className="card-body"><XExplorer analysis={analysisLite} /></div>
      </Card>

      {/* Honesty footer */}
      <div className="col gap-6 text-faint fs-12">
        <div><span className="fw-600">Method:</span> {analysis.note}</div>
        <div><span className="fw-600">Grounding:</span> {trends.note} {drafts.note}</div>
        <div><span className="fw-600">Source:</span> {analysis.source}. Outliers measured against each creator&apos;s own median, not follower count.</div>
      </div>
    </div>
  );
}
