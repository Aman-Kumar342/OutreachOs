// Outreach OS — domain types for the creative/marketing product suite.
// Content Studio, YouTube Automation, Video Automation, GTM Command.
// Same envelope/shape conventions as ./types so the agent backend can write
// these entities and a Supabase backend would return identical shapes.

import type { Direction, PillVariant, Envelope } from "./types";

/* ==========================================================================
   CONTENT STUDIO
   ========================================================================== */
export type ContentChannel = "Blog" | "LinkedIn" | "X" | "Newsletter" | "YouTube" | "Instagram" | "TikTok";
export type ContentStatus = "idea" | "brief" | "draft" | "review" | "scheduled" | "published";
export type FunnelTier = "TOFU" | "MOFU" | "BOFU";

export type ContentPiece = Envelope & {
  title: string;
  channel: ContentChannel;
  status: ContentStatus;
  pillar: string;
  owner: string;
  due: string;
  funnel: FunnelTier;
  wordCount: number;
  performance: number; // 0..100 predicted or actual engagement index
};

export type ContentIdea = Envelope & {
  title: string;
  angle: string;
  channel: ContentChannel;
  source: string;       // trend / keyword origin
  volume: string;       // search volume or demand label
  difficulty: number;   // 0..100
  score: number;        // opportunity score 0..100
  status: "new" | "approved" | "parked";
};

export type ContentPillar = {
  name: string;
  share: number;        // % of calendar
  pieces: number;
  engagement: string;
  color: string;        // CSS var
};

export type CalendarDay = {
  day: number;
  count: number;
  channels: ContentChannel[];
};

/* ==========================================================================
   YOUTUBE AUTOMATION
   ========================================================================== */
export type YtStage = "scripting" | "filming" | "editing" | "thumbnail" | "scheduled" | "published";

export type YtVideo = Envelope & {
  title: string;
  stage: YtStage;
  duration: string;
  views: number;
  ctr: number;          // %
  retention: number;    // %
  watchHours: number;
  publishDate: string;
  thumbnailScore: number; // 0..100
  status: string;
  statusVariant: PillVariant;
};

export type ThumbnailVariant = { label: string; ctr: number; impressions: number; winner: boolean };
export type ThumbnailTest = Envelope & {
  video: string;
  variants: ThumbnailVariant[];
  status: "running" | "complete";
  lift: string;
};

export type YtKeyword = {
  keyword: string;
  volume: string;
  difficulty: number;   // 0..100
  rank: number | null;
  opportunity: number;  // 0..100
};

export type RetentionPoint = { t: number; pct: number }; // t = % through video

/* ==========================================================================
   VIDEO AUTOMATION
   ========================================================================== */
export type RenderStatus = "queued" | "rendering" | "review" | "done" | "failed";

export type RenderJob = Envelope & {
  title: string;
  format: string;       // "9:16 Reel", "16:9 YouTube"
  style: string;        // creative style direction
  duration: string;
  status: RenderStatus;
  progress: number;     // 0..100
  model: string;        // generation engine
  eta: string;
};

export type CreativeConcept = Envelope & {
  hook: string;
  angle: string;
  format: string;
  emotion: string;      // creative direction / tone
  cta: string;
  score: number;        // 0..100
  status: "concept" | "approved" | "in production";
};

export type HookEntry = { text: string; type: string; retention: string; uses: number };

export type VideoPipelineStage = { stage: string; count: number; items: string[] };

/* ==========================================================================
   GTM COMMAND
   ========================================================================== */
export type GtmCampaign = Envelope & {
  name: string;
  channel: string;
  stage: "Planning" | "Live" | "Optimizing" | "Complete";
  budget: number;
  spent: number;
  leads: number;
  cac: string;
  roas: string;
  statusVariant: PillVariant;
};

export type FunnelStage = { stage: string; count: number; rate: string };

export type ChannelMix = { channel: string; share: number; leads: number; cac: string; trend: Direction };

export type Launch = {
  id: string;
  name: string;
  date: string;
  status: "upcoming" | "active" | "shipped";
  channels: string[];
  readiness: number;    // 0..100
};

export type Positioning = { segment: string; message: string; proof: string; strength: number };
