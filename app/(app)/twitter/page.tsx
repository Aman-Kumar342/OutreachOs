import { AtSign, Flame, TrendingUp, Users, FileText, ExternalLink, Bookmark, PieChart, Sparkles, Radar } from "lucide-react";
import { db } from "@/lib/db";
import { PageHeader, Card, CardHead } from "@/components/ui/primitives";
import { TwitterExplorer } from "./TwitterExplorer";
import { TwitterSwipeFile } from "./TwitterSwipeFile";
import { TwitterDrafts } from "./TwitterDrafts";
import { TwitterLeaderboardPanel } from "./TwitterLeaderboardPanel";
import { TwitterTopicMix } from "./TwitterTopicMix";
import { TwitterTrendingPanel } from "./TwitterTrendingPanel";
import { RefreshDraftsButton } from "@/components/RefreshDraftsButton";

function fmt(n: number) {
  return n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, "") + "k" : String(n);
}

export default async function TwitterPage() {
  const [analysis, swipe, drafts, trends] = await Promise.all([
    db.getTwitterAnalysis(), db.getTwitterSwipe(), db.getTwitterDrafts(), db.getTwitterTrends(),
  ]);
  const creators = analysis.creators;

  const totalOriginal = creators.reduce((a, c) => a + c.originalCount, 0);
  const totalOutliers = creators.reduce((a, c) => a + c.outlierCount, 0);
  const rising = creators.filter((c) => c.growth.rising);
  const maxMedian = Math.max(...creators.map((c) => c.engagement.median), 1);
  const creatorsLite = creators.map((c) => ({ ...c, topPosts: [] }));

  const allTop = creators
    .flatMap((c) => c.topPosts.map((p) => ({ ...p, creator: c.name, handle: c.handle })))
    .sort((a, b) => b.total - a.total)
    .slice(0, 6);

  const kpis = [
    { label: "Creators analyzed", value: String(analysis.creatorCount), sub: "real X operators in our wedge", tone: "var(--accent-strong)", icon: Users },
    { label: "Tweets analyzed", value: String(analysis.totalTweets), sub: `${totalOriginal} original (replies excluded)`, tone: "var(--text)", icon: FileText },
    { label: "Outlier tweets", value: String(totalOutliers), sub: "beat their own median by 2.5x+", tone: "var(--red)", icon: Flame },
    { label: "Rising creators", value: String(rising.length), sub: "engagement trending up", tone: "var(--positive)", icon: TrendingUp },
  ];

  return (
    <div className="page fade-up">
      <PageHeader
        title="X / Twitter Content Intelligence"
        desc={`Real tweets scraped via Apify, analyzed ${analysis.generatedAt}. Verbatim text, real engagement, outliers vs each creator's own baseline.`}
        actions={<>
          <span className="pill pill-muted">cost ${analysis.costUsd.toFixed(2)}</span>
          <span className="pill pill-accent"><AtSign size={13} /> {analysis.creatorCount} creators</span>
        </>}
      />

      <div className="grid grid-4" style={{ marginBottom: 16 }}>
        {kpis.map((k) => (
          <div key={k.label} className="card stat-card">
            <div className="row-between"><span className="stat-label">{k.label}</span><span className="stat-ico accent"><k.icon size={14} /></span></div>
            <div className="stat-value" style={{ color: k.tone, fontSize: 24 }}>{k.value}</div>
            <div className="stat-meta">{k.sub}</div>
          </div>
        ))}
      </div>

      {/* What the niche actually posts about (aggregate topic mix, real data) */}
      <Card style={{ marginBottom: 16 }}>
        <CardHead title="What the niche posts about" sub="Share of posts by topic across the whole peer set, with average engagement per topic. This is where the conversation actually is." right={<PieChart size={14} />} />
        <div className="card-body"><TwitterTopicMix mix={analysis.topicMix} /></div>
      </Card>

      <div className="grid" style={{ gridTemplateColumns: "minmax(0,1fr) minmax(0,1.2fr)", gap: 16, marginBottom: 16 }}>
        <Card>
          <CardHead title="Engagement leaderboard" sub="Median engagement per tweet. Click a creator for detail and best tweets." right={<TrendingUp size={14} />} />
          <TwitterLeaderboardPanel creators={creatorsLite} maxMedian={maxMedian} />
        </Card>
        <Card>
          <CardHead title="Biggest hits in the peer set" sub="Highest-engagement tweets, verbatim. What is actually working on X." right={<Flame size={14} />} />
          <div className="card-body" style={{ paddingTop: 6, maxHeight: 620, overflowY: "auto" }}>
            {allTop.map((p) => (
              <div key={p.id} className="card" style={{ padding: 12, marginBottom: 10, borderLeft: p.isOutlier ? "3px solid var(--red)" : "3px solid var(--border)" }}>
                <div className="row-between" style={{ marginBottom: 6 }}>
                  <span className="fs-12 fw-600">{p.creator} <span className="text-faint">@{p.handle}</span></span>
                  <span className="mono fs-12 text-accent fw-600">{fmt(p.total)} eng.</span>
                </div>
                <div className="fs-13" style={{ whiteSpace: "pre-wrap", lineHeight: 1.5 }}>{p.text.length > 360 ? p.text.slice(0, 360) + "..." : p.text}</div>
                <div className="row gap-12 mono fs-11 text-faint" style={{ marginTop: 8 }}>
                  <span>♥ {fmt(p.likes)}</span><span>🔁 {fmt(p.retweets)}</span><span>👁 {fmt(p.views)}</span>
                  <a href={p.url} target="_blank" rel="noreferrer" className="row gap-4 text-accent" style={{ marginLeft: "auto" }}><ExternalLink size={11} /> open</a>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card style={{ marginBottom: 16 }}>
        <CardHead title={`This week's drafts: ${drafts.drafts.length} posts across 7 days`} sub="14 posts (2/day), each patterned on a tweet that beat its creator's median by 2.5x+ (shown inline) and grounded in our proof library. Auto-refreshes weekly; refresh manually for the last 7 days anytime. Behind the approval gate — copy-and-post." right={<div className="row gap-8"><RefreshDraftsButton endpoint="/api/twitter/refresh" /><span className="pill pill-amber"><Sparkles size={13} /> {drafts.drafts.length} drafts</span></div>} />
        <div className="card-body"><TwitterDrafts drafts={drafts} /></div>
      </Card>

      {/* Stay relevant: trending hashtags, topics, and grounded post ideas (reach + inbound) */}
      <Card style={{ marginBottom: 16 }}>
        <CardHead
          title="Stay relevant: trends & ideas"
          sub={`${trends.window}. Trending hashtags and topics from the analyzed peer set, plus post ideas that pair a live trend with something we can actually back — aimed at reach and inbound.`}
          right={<span className="pill pill-accent"><Radar size={13} /> {trends.window}</span>}
        />
        <div className="card-body"><TwitterTrendingPanel trends={trends} /></div>
      </Card>

      <Card style={{ marginBottom: 16 }}>
        <CardHead title={`Outlier swipe file: ${swipe.totalOutliers} tweets that overperformed`} sub="Every tweet that beat its creator's own median by 2.5x+, ranked, classified by hook type, with how to adapt it to our outcome-led style. Verbatim, copyable." right={<span className="pill pill-accent"><Bookmark size={13} /> swipe</span>} />
        <div className="card-body"><TwitterSwipeFile swipe={swipe} /></div>
      </Card>

      <Card style={{ marginBottom: 16 }}>
        <CardHead title="Creator deep dive" sub="Pick a creator: their stats, hooks, topic words, and every tweet word for word with outliers flagged." />
        <div className="card-body"><TwitterExplorer analysis={analysis} /></div>
      </Card>

      <div className="col gap-6 text-faint fs-12">
        <div><span className="fw-600">Method:</span> {analysis.note}</div>
        <div><span className="fw-600">Source:</span> {analysis.source}. Engagement is point-in-time as of scrape; outliers measured against each creator&apos;s own median.</div>
      </div>
    </div>
  );
}
