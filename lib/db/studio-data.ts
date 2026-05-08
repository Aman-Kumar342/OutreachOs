// Outreach OS — local mock data for the creative/marketing product suite.
// Same "local backend" pattern as ./data; a Supabase backend returns the same shapes.

import type { Kpi } from "./types";
import type {
  ContentPiece, ContentIdea, ContentPillar, CalendarDay,
  YtVideo, ThumbnailTest, YtKeyword, RetentionPoint,
  RenderJob, CreativeConcept, HookEntry, VideoPipelineStage,
  GtmCampaign, FunnelStage, ChannelMix, Launch, Positioning,
} from "./studio-types";

/* ==========================================================================
   CONTENT STUDIO
   ========================================================================== */
export const contentKpis: Kpi[] = [
  { id: "published", label: "Published (30d)", value: "42", meta: "+11 vs last month", delta: { value: "+36%", direction: "up" }, accent: true },
  { id: "pipeline", label: "In Pipeline", value: "28", meta: "9 due this week" },
  { id: "engagement", label: "Avg Engagement", value: "6.4%", meta: "across all channels", delta: { value: "+1.2pt", direction: "up" } },
  { id: "reach", label: "Reach (30d)", value: "184k", meta: "organic", delta: { value: "+22%", direction: "up" } },
];

export const contentPillars: ContentPillar[] = [
  { name: "AI for Operations", share: 34, pieces: 14, engagement: "7.8%", color: "var(--accent)" },
  { name: "Founder POV", share: 26, pieces: 11, engagement: "9.1%", color: "var(--blue)" },
  { name: "Customer Proof", share: 22, pieces: 9, engagement: "5.4%", color: "var(--positive)" },
  { name: "Industry Trends", share: 18, pieces: 8, engagement: "4.9%", color: "var(--amber)" },
];

export const contentPieces: ContentPiece[] = [
  { id: "c1", title: "How insurers cut claims time 60% with AI", channel: "Blog", status: "review", pillar: "Customer Proof", owner: "Anjali", due: "Jun 16", funnel: "MOFU", wordCount: 1840, performance: 78 },
  { id: "c2", title: "We replaced 3 manual workflows in a week", channel: "LinkedIn", status: "scheduled", pillar: "Founder POV", owner: "Anjali", due: "Jun 15", funnel: "TOFU", wordCount: 280, performance: 88 },
  { id: "c3", title: "The vertical copilot playbook (thread)", channel: "X", status: "draft", pillar: "AI for Operations", owner: "Ravi", due: "Jun 17", funnel: "TOFU", wordCount: 420, performance: 71 },
  { id: "c4", title: "Document processing ROI calculator", channel: "Newsletter", status: "brief", pillar: "AI for Operations", owner: "Ravi", due: "Jun 19", funnel: "BOFU", wordCount: 0, performance: 64 },
  { id: "c5", title: "Behind the build: claims automation demo", channel: "YouTube", status: "draft", pillar: "Customer Proof", owner: "Mara", due: "Jun 20", funnel: "MOFU", wordCount: 900, performance: 82 },
  { id: "c6", title: "Why voice agents are getting commoditized", channel: "Blog", status: "idea", pillar: "Industry Trends", owner: "Ravi", due: "Jun 23", funnel: "TOFU", wordCount: 0, performance: 58 },
  { id: "c7", title: "5 signals a company is ready for AI ops", channel: "LinkedIn", status: "published", pillar: "AI for Operations", owner: "Anjali", due: "Jun 11", funnel: "TOFU", wordCount: 310, performance: 91 },
  { id: "c8", title: "Healthcare admin teams are drowning in paperwork", channel: "X", status: "published", pillar: "Industry Trends", owner: "Mara", due: "Jun 10", funnel: "TOFU", wordCount: 240, performance: 69 },
  { id: "c9", title: "Monthly teardown: our delivery framework", channel: "Newsletter", status: "scheduled", pillar: "Founder POV", owner: "Anjali", due: "Jun 18", funnel: "MOFU", wordCount: 1100, performance: 74 },
];

export const contentIdeas: ContentIdea[] = [
  { id: "i1", title: "\"AI employee\" vs \"AI tool\" — the framing that closes deals", angle: "Contrarian positioning", channel: "LinkedIn", source: "Trend: voice→AI employees", volume: "High intent", difficulty: 32, score: 88, status: "approved" },
  { id: "i2", title: "Claims automation case study, gated", angle: "Proof + lead magnet", channel: "Newsletter", source: "Arcadia win", volume: "Med", difficulty: 28, score: 84, status: "approved" },
  { id: "i3", title: "Teardown: 7 competitor voice-agent landing pages", angle: "Competitive analysis", channel: "Blog", source: "Competitor pricing agent", volume: "2.4k/mo", difficulty: 41, score: 79, status: "new" },
  { id: "i4", title: "The hidden cost of manual document review", angle: "Pain-led", channel: "X", source: "Reddit: admin backlog", volume: "High", difficulty: 22, score: 76, status: "new" },
  { id: "i5", title: "How we scope a 4-week AI build", angle: "Process transparency", channel: "YouTube", source: "Delivery plan agent", volume: "Med", difficulty: 38, score: 72, status: "new" },
  { id: "i6", title: "PE rollups + AI: the post-acquisition automation window", angle: "Niche timing", channel: "Blog", source: "Crunchbase funding", volume: "Low", difficulty: 55, score: 61, status: "parked" },
];

export const contentCalendar: CalendarDay[] = Array.from({ length: 30 }, (_, i) => {
  const day = i + 1;
  const pattern = [0, 1, 0, 2, 1, 3, 0, 1, 2, 0, 1, 0, 2, 1, 4, 0, 1, 2, 1, 0, 3, 1, 0, 2, 1, 0, 1, 3, 0, 2];
  return { day, count: pattern[i], channels: [] as never[] } as CalendarDay;
});

/* ==========================================================================
   YOUTUBE AUTOMATION
   ========================================================================== */
export const ytKpis: Kpi[] = [
  { id: "subs", label: "Subscribers", value: "48.2k", meta: "+2.1k this month", delta: { value: "+4.6%", direction: "up" }, accent: true },
  { id: "views", label: "Views (28d)", value: "612k", meta: "vs 540k prior", delta: { value: "+13%", direction: "up" } },
  { id: "watch", label: "Watch Hours (28d)", value: "31.4k", meta: "est. revenue $1,840", delta: { value: "+9%", direction: "up" } },
  { id: "ctr", label: "Avg CTR", value: "6.8%", meta: "impressions click rate", delta: { value: "+0.9pt", direction: "up" } },
];

export const ytVideos: YtVideo[] = [
  { id: "y1", title: "I automated an insurance company's claims desk", stage: "published", duration: "12:40", views: 84200, ctr: 9.1, retention: 48, watchHours: 6800, publishDate: "Jun 6", thumbnailScore: 92, status: "Top performer", statusVariant: "pos" },
  { id: "y2", title: "Building an AI document processor (full walkthrough)", stage: "published", duration: "18:05", views: 41300, ctr: 6.4, retention: 41, watchHours: 4100, publishDate: "May 30", thumbnailScore: 78, status: "Live", statusVariant: "accent" },
  { id: "y3", title: "Why your AI voice agent isn't closing deals", stage: "scheduled", duration: "09:20", views: 0, ctr: 0, retention: 0, watchHours: 0, publishDate: "Jun 17", thumbnailScore: 85, status: "Scheduled", statusVariant: "blue" },
  { id: "y4", title: "The $30k/mo AI agency stack", stage: "editing", duration: "15:00", views: 0, ctr: 0, retention: 0, watchHours: 0, publishDate: "Jun 21", thumbnailScore: 71, status: "Editing", statusVariant: "amber" },
  { id: "y5", title: "5 AI workflows every ops team needs", stage: "thumbnail", duration: "11:30", views: 0, ctr: 0, retention: 0, watchHours: 0, publishDate: "Jun 24", thumbnailScore: 66, status: "Thumbnail A/B", statusVariant: "muted" },
  { id: "y6", title: "I cold-emailed 100 insurers with AI", stage: "filming", duration: "—", views: 0, ctr: 0, retention: 0, watchHours: 0, publishDate: "Jun 28", thumbnailScore: 0, status: "Filming", statusVariant: "muted" },
  { id: "y7", title: "Vertical copilots will kill horizontal SaaS", stage: "scripting", duration: "—", views: 0, ctr: 0, retention: 0, watchHours: 0, publishDate: "Jul 2", thumbnailScore: 0, status: "Scripting", statusVariant: "muted" },
];

export const thumbnailTests: ThumbnailTest[] = [
  { id: "t1", video: "5 AI workflows every ops team needs", status: "running", lift: "+18% projected", variants: [
    { label: "A — Face + bold text", ctr: 7.2, impressions: 12400, winner: true },
    { label: "B — Screenshot + arrow", ctr: 6.1, impressions: 12100, winner: false },
    { label: "C — Minimal text", ctr: 5.4, impressions: 11900, winner: false },
  ] },
  { id: "t2", video: "The $30k/mo AI agency stack", status: "complete", lift: "+24% won", variants: [
    { label: "A — Money + shocked face", ctr: 8.9, impressions: 30200, winner: true },
    { label: "B — Clean stack diagram", ctr: 6.7, impressions: 29800, winner: false },
  ] },
];

export const ytKeywords: YtKeyword[] = [
  { keyword: "ai automation agency", volume: "18k/mo", difficulty: 62, rank: 4, opportunity: 81 },
  { keyword: "claims automation", volume: "6.2k/mo", difficulty: 38, rank: 2, opportunity: 88 },
  { keyword: "ai voice agent tutorial", volume: "9.4k/mo", difficulty: 71, rank: null, opportunity: 54 },
  { keyword: "document processing ai", volume: "4.1k/mo", difficulty: 33, rank: 7, opportunity: 79 },
  { keyword: "build ai saas", volume: "22k/mo", difficulty: 78, rank: null, opportunity: 49 },
  { keyword: "n8n automation", volume: "31k/mo", difficulty: 66, rank: 12, opportunity: 67 },
];

export const ytRetention: RetentionPoint[] = [
  { t: 0, pct: 100 }, { t: 8, pct: 86 }, { t: 16, pct: 72 }, { t: 25, pct: 64 },
  { t: 35, pct: 58 }, { t: 45, pct: 53 }, { t: 55, pct: 50 }, { t: 65, pct: 47 },
  { t: 75, pct: 44 }, { t: 85, pct: 41 }, { t: 95, pct: 38 }, { t: 100, pct: 36 },
];

export const ytTrafficSources = [
  { label: "Browse", value: 38, color: "var(--accent)" },
  { label: "Search", value: 27, color: "var(--blue)" },
  { label: "Suggested", value: 21, color: "var(--positive)" },
  { label: "External", value: 9, color: "var(--amber)" },
  { label: "Direct", value: 5, color: "var(--gray-dot)" },
];

/* ==========================================================================
   VIDEO AUTOMATION
   ========================================================================== */
export const videoKpis: Kpi[] = [
  { id: "rendered", label: "Rendered (30d)", value: "126", meta: "across 4 formats", delta: { value: "+41%", direction: "up" }, accent: true },
  { id: "queue", label: "In Render Queue", value: "7", meta: "2 rendering now" },
  { id: "avgtime", label: "Avg Render Time", value: "4m 12s", meta: "per 60s clip", delta: { value: "-31s", direction: "up" } },
  { id: "hookrate", label: "Avg 3s Hook Rate", value: "62%", meta: "scroll-stop rate", delta: { value: "+7pt", direction: "up" } },
];

export const renderJobs: RenderJob[] = [
  { id: "r1", title: "Claims automation — UGC testimonial cut", format: "9:16 Reel", style: "Talking head + captions", duration: "0:42", status: "rendering", progress: 68, model: "Runway Gen-3", eta: "1m 40s" },
  { id: "r2", title: "AI agency stack — kinetic typography", format: "9:16 Reel", style: "Bold kinetic type", duration: "0:35", status: "rendering", progress: 24, model: "Pika 2.0", eta: "3m 05s" },
  { id: "r3", title: "Document AI demo — screen + B-roll", format: "16:9 YouTube", style: "Screen capture + overlay", duration: "1:30", status: "queued", progress: 0, model: "Runway Gen-3", eta: "queued" },
  { id: "r4", title: "Founder POV — voice + abstract motion", format: "1:1 Square", style: "Abstract gradient motion", duration: "0:50", status: "review", progress: 100, model: "Luma Dream", eta: "ready" },
  { id: "r5", title: "Voice agent myth — split screen", format: "9:16 Reel", style: "Split screen reaction", duration: "0:38", status: "done", progress: 100, model: "Pika 2.0", eta: "done" },
  { id: "r6", title: "5 AI workflows — listicle motion", format: "9:16 Reel", style: "Numbered listicle", duration: "0:55", status: "failed", progress: 42, model: "Runway Gen-3", eta: "retry" },
];

export const creativeConcepts: CreativeConcept[] = [
  { id: "cc1", hook: "\"Your competitor just fired their claims team.\"", angle: "Fear of falling behind", format: "9:16 Reel", emotion: "Urgency / FOMO", cta: "See how →", score: 91, status: "in production" },
  { id: "cc2", hook: "I let AI run our entire intake desk for 7 days.", angle: "Experiment / proof", format: "16:9 YouTube", emotion: "Curiosity", cta: "Watch the results", score: 86, status: "approved" },
  { id: "cc3", hook: "This $8 task is costing insurers $40k a month.", angle: "Shocking math", format: "9:16 Reel", emotion: "Surprise", cta: "Book an audit", score: 83, status: "approved" },
  { id: "cc4", hook: "Voice agents are dead. Here's what's replacing them.", angle: "Contrarian / trend", format: "9:16 Reel", emotion: "Intrigue", cta: "Follow for more", score: 77, status: "concept" },
  { id: "cc5", hook: "POV: you automated the boring 60% of your ops.", angle: "Aspirational POV", format: "1:1 Square", emotion: "Relief / delight", cta: "Get the playbook", score: 74, status: "concept" },
];

export const hookBank: HookEntry[] = [
  { text: "Your competitor just fired their [team].", type: "FOMO", retention: "71%", uses: 8 },
  { text: "I let AI run [process] for 7 days.", type: "Experiment", retention: "68%", uses: 5 },
  { text: "This $X task is costing you $Y.", type: "Shock math", retention: "64%", uses: 11 },
  { text: "[Category] is dead. Here's what's next.", type: "Contrarian", retention: "59%", uses: 6 },
  { text: "Nobody talks about the [hidden cost] of [task].", type: "Curiosity gap", retention: "57%", uses: 9 },
  { text: "POV: you finally automated [pain].", type: "Aspirational", retention: "55%", uses: 4 },
];

export const videoPipeline: VideoPipelineStage[] = [
  { stage: "Concept", count: 5, items: ["Voice agent myth", "PE rollup timing", "Ops audit teaser", "Doc review cost", "Founder rant"] },
  { stage: "Script", count: 3, items: ["AI agency stack", "5 AI workflows", "Cold email 100 insurers"] },
  { stage: "Storyboard", count: 2, items: ["Claims testimonial", "Document AI demo"] },
  { stage: "Render", count: 7, items: ["6 jobs in queue", "2 rendering now"] },
  { stage: "Review", count: 2, items: ["Founder POV motion", "Voice agent split screen"] },
  { stage: "Published", count: 12, items: ["12 shipped this month"] },
];

export const creativeStyles = [
  { label: "Talking head + captions", value: 34, color: "var(--accent)" },
  { label: "Kinetic typography", value: 24, color: "var(--blue)" },
  { label: "Screen + B-roll", value: 21, color: "var(--positive)" },
  { label: "Abstract motion", value: 13, color: "var(--amber)" },
  { label: "Split screen", value: 8, color: "var(--gray-dot)" },
];

/* ==========================================================================
   GTM COMMAND
   ========================================================================== */
export const gtmKpis: Kpi[] = [
  { id: "pipe", label: "Pipeline Value", value: "$214k", meta: "32 open opportunities", delta: { value: "+18%", direction: "up" }, accent: true },
  { id: "cac", label: "Blended CAC", value: "$1,240", meta: "down from $1,510", delta: { value: "-18%", direction: "up" } },
  { id: "roas", label: "Blended ROAS", value: "4.2x", meta: "across paid + organic", delta: { value: "+0.6x", direction: "up" } },
  { id: "winrate", label: "Win Rate", value: "28%", meta: "qualified → closed", delta: { value: "+3pt", direction: "up" } },
];

export const gtmCampaigns: GtmCampaign[] = [
  { id: "g1", name: "Insurance claims — signal outbound", channel: "Outbound + LinkedIn", stage: "Live", budget: 6000, spent: 3800, leads: 41, cac: "$93", roas: "6.1x", statusVariant: "pos" },
  { id: "g2", name: "Healthcare doc-processing pilot push", channel: "Email + Content", stage: "Optimizing", budget: 4000, spent: 2600, leads: 22, cac: "$118", roas: "3.4x", statusVariant: "accent" },
  { id: "g3", name: "YouTube → audit funnel", channel: "YouTube + Retarget", stage: "Live", budget: 5000, spent: 2100, leads: 58, cac: "$36", roas: "8.0x", statusVariant: "pos" },
  { id: "g4", name: "PE rollup ABM", channel: "ABM / Direct", stage: "Planning", budget: 8000, spent: 0, leads: 0, cac: "—", roas: "—", statusVariant: "muted" },
  { id: "g5", name: "Voice-agent retargeting (paused)", channel: "Paid social", stage: "Complete", budget: 3000, spent: 3000, leads: 31, cac: "$97", roas: "2.1x", statusVariant: "amber" },
];

export const gtmFunnel: FunnelStage[] = [
  { stage: "Reach", count: 184000, rate: "100%" },
  { stage: "Engaged", count: 12400, rate: "6.7%" },
  { stage: "Leads", count: 1480, rate: "11.9%" },
  { stage: "Qualified", count: 312, rate: "21.1%" },
  { stage: "Opportunities", count: 88, rate: "28.2%" },
  { stage: "Closed Won", count: 24, rate: "27.3%" },
];

export const gtmChannels: ChannelMix[] = [
  { channel: "YouTube / Video", share: 34, leads: 502, cac: "$36", trend: "up" },
  { channel: "Outbound", share: 26, leads: 384, cac: "$93", trend: "up" },
  { channel: "Content / SEO", share: 21, leads: 311, cac: "$58", trend: "up" },
  { channel: "LinkedIn organic", share: 12, leads: 178, cac: "$41", trend: "flat" },
  { channel: "Paid social", share: 7, leads: 105, cac: "$97", trend: "down" },
];

export const gtmLaunches: Launch[] = [
  { id: "l1", name: "Claims Automation v2 offer", date: "Jun 20", status: "active", channels: ["YouTube", "Outbound", "Newsletter"], readiness: 82 },
  { id: "l2", name: "Document Processing Copilot pilot", date: "Jun 28", status: "upcoming", channels: ["Content", "Email", "LinkedIn"], readiness: 54 },
  { id: "l3", name: "AI Readiness Blueprint relaunch", date: "Jul 8", status: "upcoming", channels: ["YouTube", "Paid", "ABM"], readiness: 31 },
  { id: "l4", name: "Arcadia case study drop", date: "Jun 12", status: "shipped", channels: ["Newsletter", "LinkedIn", "Blog"], readiness: 100 },
];

export const gtmPositioning: Positioning[] = [
  { segment: "Insurance / TPAs", message: "Cut claims handling time 60% with an AI claims desk", proof: "Arcadia: 60% review-time reduction", strength: 88 },
  { segment: "Healthcare admin", message: "Stop drowning in intake paperwork", proof: "Pilot in progress", strength: 64 },
  { segment: "PE-backed rollups", message: "Standardize ops across portfolio in 30 days", proof: "Thesis-stage", strength: 47 },
];

export const gtmReachTrend = [120, 132, 128, 145, 151, 160, 172, 184];
