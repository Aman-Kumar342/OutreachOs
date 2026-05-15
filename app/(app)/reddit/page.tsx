import { MessageCircle, Flame, Target, Users, FileText, ExternalLink, Bookmark } from "lucide-react";
import { db } from "@/lib/db";
import { PageHeader, Card, CardHead } from "@/components/ui/primitives";
import { RedditExplorer } from "./RedditExplorer";
import { RedditSwipeFile } from "./RedditSwipeFile";
import { RedditDrafts } from "./RedditDrafts";
import { RedditLeaderboardPanel } from "./RedditLeaderboardPanel";

function fmt(n: number) {
  return n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, "") + "k" : String(n);
}

export default async function RedditPage() {
  const [analysis, swipe, drafts, postsData] = await Promise.all([
    db.getRedditAnalysis(), db.getRedditSwipe(), db.getRedditDrafts(), db.getRedditPosts(),
  ]);
  const subs = analysis.subreddits;
  const totalOutliers = subs.reduce((a, c) => a + c.outlierCount, 0);
  const maxMedian = Math.max(...subs.map((c) => c.engagement.median), 1);
  const subsLite = subs.map((c) => ({ ...c, topPosts: [] }));

  // Demand signals across all subs = potential leads (Reddit's superpower).
  const demand = postsData.subreddits
    .flatMap((s) => s.posts.filter((p) => p.isDemandSignal).map((p) => ({ ...p, subreddit: s.subreddit })))
    .sort((a, b) => b.total - a.total)
    .slice(0, 24);

  const allTop = subs
    .flatMap((c) => c.topPosts.map((p) => ({ ...p, subreddit: c.subreddit })))
    .sort((a, b) => b.total - a.total)
    .slice(0, 6);

  const kpis = [
    { label: "Subreddits analyzed", value: String(analysis.subredditCount), sub: "our wedge communities", tone: "var(--accent-strong)", icon: Users },
    { label: "Posts analyzed", value: String(analysis.totalPosts), sub: "top of year per subreddit", tone: "var(--text)", icon: FileText },
    { label: "Demand signals", value: String(analysis.totalDemandSignals), sub: "buyers expressing a need = leads", tone: "var(--positive)", icon: Target },
    { label: "Outlier posts", value: String(totalOutliers), sub: "beat their sub's median by 2.5x+", tone: "var(--red)", icon: Flame },
  ];

  return (
    <div className="page fade-up">
      <PageHeader
        title="Reddit Content & Demand Intelligence"
        desc={`Top posts scraped via Apify, analyzed ${analysis.generatedAt}. Reddit is our top lead channel: outliers show what content works, demand signals show who needs us now.`}
        actions={<>
          <span className="pill pill-muted">cost ~$0</span>
          <span className="pill pill-accent"><MessageCircle size={13} /> {analysis.subredditCount} subreddits</span>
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

      {/* Demand signals = leads (Reddit's superpower) */}
      <Card style={{ marginBottom: 16 }}>
        <CardHead title={`Demand signals: ${analysis.totalDemandSignals} buyers expressing a need`} sub="Top posts where someone describes a problem we solve. These are live leads, not content to copy. Answer with genuine help per the channel rules." right={<span className="pill pill-pos"><Target size={13} /> leads</span>} />
        <div className="card-body" style={{ maxHeight: 520, overflowY: "auto" }}>
          {demand.map((p) => (
            <div key={p.id} className="card" style={{ padding: 12, marginBottom: 10, borderLeft: "3px solid var(--positive)" }}>
              <div className="row-between" style={{ marginBottom: 6 }}>
                <span className="fs-12 fw-600">{p.subreddit} <span className="text-faint">u/{p.author}</span></span>
                <span className="mono fs-12 text-muted">▲ {fmt(p.upVotes)} · 💬 {fmt(p.comments)}</span>
              </div>
              <div className="fs-13 fw-600" style={{ lineHeight: 1.4 }}>{p.title}</div>
              {p.body && <div className="fs-12 text-muted" style={{ whiteSpace: "pre-wrap", lineHeight: 1.45, marginTop: 4 }}>{p.body.length > 220 ? p.body.slice(0, 220) + "..." : p.body}</div>}
              <a href={p.url} target="_blank" rel="noreferrer" className="row gap-4 text-accent fs-11" style={{ marginTop: 8 }}><ExternalLink size={11} /> open thread</a>
            </div>
          ))}
        </div>
      </Card>

      {/* Leaderboard + biggest hits */}
      <div className="grid" style={{ gridTemplateColumns: "minmax(0,1fr) minmax(0,1.2fr)", gap: 16, marginBottom: 16 }}>
        <Card>
          <CardHead title="Subreddit leaderboard" sub="Median engagement per top post. Click a subreddit for stats, signals, and top posts." right={<MessageCircle size={14} />} />
          <RedditLeaderboardPanel subreddits={subsLite} maxMedian={maxMedian} />
        </Card>
        <Card>
          <CardHead title="Biggest hits in our subreddits" sub="Highest-engagement posts, verbatim. What earns attention in our communities." right={<Flame size={14} />} />
          <div className="card-body" style={{ paddingTop: 6, maxHeight: 620, overflowY: "auto" }}>
            {allTop.map((p) => (
              <div key={p.id} className="card" style={{ padding: 12, marginBottom: 10, borderLeft: p.isOutlier ? "3px solid var(--red)" : "3px solid var(--border)" }}>
                <div className="row-between" style={{ marginBottom: 6 }}>
                  <span className="fs-12 fw-600">{p.subreddit}</span>
                  <span className="mono fs-12 text-accent fw-600">{fmt(p.total)} eng.</span>
                </div>
                <div className="fs-13 fw-600" style={{ lineHeight: 1.4 }}>{p.title}</div>
                <div className="row gap-12 mono fs-11 text-faint" style={{ marginTop: 8 }}>
                  <span>▲ {fmt(p.upVotes)}</span><span>💬 {fmt(p.comments)}</span>
                  <a href={p.url} target="_blank" rel="noreferrer" className="row gap-4 text-accent" style={{ marginLeft: "auto" }}><ExternalLink size={11} /> open</a>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Our drafts */}
      <Card style={{ marginBottom: 16 }}>
        <CardHead title={`Our drafts: ${drafts.drafts.length} Reddit-native posts & comments`} sub="Value-first, grounded in real proof numbers, for demand-signal threads. Draft status, behind the approval gate. Copy-and-post (respect each sub's self-promo rules)." right={<span className="pill pill-amber"><Bookmark size={13} /> {drafts.drafts.length} drafts</span>} />
        <div className="card-body"><RedditDrafts drafts={drafts} /></div>
      </Card>

      {/* Swipe file */}
      <Card style={{ marginBottom: 16 }}>
        <CardHead title={`Outlier swipe file: ${swipe.totalOutliers} posts that overperformed`} sub="Every post that beat its subreddit's own median by 2.5x+, ranked, classified by title archetype, with how to adapt it to our value-first style." right={<span className="pill pill-accent"><Bookmark size={13} /> swipe</span>} />
        <div className="card-body"><RedditSwipeFile swipe={swipe} /></div>
      </Card>

      {/* Deep dive */}
      <Card style={{ marginBottom: 16 }}>
        <CardHead title="Subreddit deep dive" sub="Pick a subreddit: stats, hooks, topic words, buying-signal phrases, and every post word for word (filter to outliers or leads)." />
        <div className="card-body"><RedditExplorer analysis={analysis} /></div>
      </Card>

      <div className="col gap-6 text-faint fs-12">
        <div><span className="fw-600">Method:</span> {analysis.note}</div>
        <div><span className="fw-600">Source:</span> {analysis.source}. Demand-signal detection is heuristic (help-seeking / hiring / pain language); confirm each before outreach.</div>
      </div>
    </div>
  );
}
