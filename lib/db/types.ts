// Outreach OS — domain types. The shape mirrors state/*.json so the Claude
// agent backend can write the same entities. Repository getters (./index)
// return these; swapping local mock data for Supabase keeps the same types.

export type Confidence = "low" | "medium" | "high";
export type Direction = "up" | "down" | "flat";
export type LeadTier = "Hot" | "Warm" | "Cold"; // readiness axis
export type BuyerTier = "T1" | "T2" | "T3" | "T4"; // v5 buyer segment
export type ProductizationLevel = "none" | "L1" | "L2" | "L3";
export type AgentRunStatus = "live" | "queued" | "review" | "draft";
export type PillVariant = "pos" | "accent" | "amber" | "red" | "blue" | "muted";

export type Envelope = {
  id: string;
  sourceAgent?: string;
  confidence?: Confidence;
  needsHumanApproval?: boolean;
  createdAt?: string;
  updatedAt?: string;
};

export type Stage = {
  id: "S1" | "S2" | "S3" | "S4";
  mrrTarget: number;
  mrrFloor: number;
  horizon: string;
  team: string;
  mix: string;
  lever: string;
  current: boolean;
};

export type CapacityModel = {
  engineers: number;
  deliveryMultiplier: number; // 3-4 active retainer clients per engineer
  productizationOffload: number; // 0 at S1-S2 .. 1.0 at S4
  capacityCeiling: number; // engineers * multiplier * (1 + offload)
  activeClients: number;
};

export type HiringTrigger = {
  role: string;
  when: string[];
  status: "not-yet" | "approaching" | "ready";
};

export type AgencyState = {
  currentMrr: number;
  targetMrr: number;
  timelineMonths: number;
  targetAvgMrrPerClient: number;
  currentStage: "S1" | "S2" | "S3" | "S4";
  stages: Stage[];
  capacityModel: CapacityModel;
  capacity: {
    engineers: number;
    maxActiveClients: number;
    activeClients: number;
    onboardingSlotsPerMonth: number;
    usedOnboardingSlotsThisMonth: number;
    qualificationMode: "normal" | "raised" | "locked";
  };
  throttle: {
    minLeadScore: number;
    minBudgetTier: number;
    priceFloorMultiplier: number;
  };
  approvalPolicy: Record<string, "human_required" | "auto">;
  services: string[];
  capabilities: string[];
};

export type Kpi = {
  id: string;
  label: string;
  value: string;
  meta?: string;
  delta?: { value: string; direction: Direction };
  spark?: number[];
  accent?: boolean;
};

export type Opportunity = Envelope & {
  rank: number;
  offer: string;
  segment: string;
  tier?: BuyerTier;
  demand: string;
  demandDir: Direction;
  competition: string;
  pricing: string;
  margin: string;
  capacityFit: string;
  score: number;
  action: string;
  actionVariant: PillVariant;
  priceGuidance?: string;
  rationale?: string;
};

export type Offer = Envelope & {
  name: string;
  tier: number; // offer-ladder tier (0-4), distinct from buyer tier
  tierName: string;
  setup: number;
  monthly: number;
  scores: { demand: number; saturation: number; margin: number; closeRate: number; capacity: number; compound: number };
  lifecycle: "test" | "validate" | "scale" | "retire";
  status: string;
  statusVariant: PillVariant;
  targetBuyerTiers?: BuyerTier[];
  productizationLevel?: ProductizationLevel;
};

export type Lead = Envelope & {
  company: string;
  contact: string;
  title: string;
  email?: string; // synced from Atlas contacts.email (display only; Atlas owns sending)
  discoveryQuery?: string; // Atlas search query that surfaced this lead (groups the grid)
  industry: string;
  buyerTier: BuyerTier; // T1-T4 segment
  readiness: LeadTier; // Hot/Warm/Cold
  budgetBand: string; // e.g. "$4-8k/mo"
  budgetTier: number; // numeric monthly for economics math
  matchedOffer: string;
  expectedValue: number;
  stage: string;
  signals: string[];
  firmographics?: string;
  technographics?: string;
  productizable?: boolean;
  compliance?: { region: string; canEmail: boolean; requiresOptOut: boolean };
  lastTouched: string;
};

export type Deal = Envelope & {
  company: string;
  offer: string;
  value: number;
  stage: "Discovery" | "Proposal" | "Negotiation" | "Won" | "Lost";
  closeProbability: number;
  owner: string;
  nextStep: string;
  ageDays: number;
};

export type Approval = Envelope & {
  kind: "Pricing" | "Outreach" | "Proposal" | "Public Claim" | "Guarantee";
  title: string;
  detail: string;
  requestedBy: string;
  requestedAt: string;
  status: "pending" | "approved" | "rejected";
};

export type Competitor = Envelope & {
  name: string;
  services: string[];
  topOffer: string;
  priceBand: string;
  guarantee: string;
  positioning: string;
  saturatedHooks: string[];
  threat: "high" | "moderate" | "low";
  lastSeen: string;
};

export type MarketSignal = Envelope & {
  source: string;
  topic: string;
  segment: string;
  direction: Direction;
  magnitude: number; // -100..100
  freshnessDays: number;
  predictedImpact: string;
};

export type Trend = Envelope & {
  name: string;
  from: string;
  to: string;
  status: "rising" | "cooling";
  sources: string[];
};

export type ReportSummary = {
  key: "market" | "competitor" | "opportunity" | "threat";
  label: string;
  variant: PillVariant;
  text: string;
};

export type WeeklyReport = {
  weekOf: string;
  summaries: ReportSummary[];
  predictions: { claim: string; confidence: Confidence; status: "open" | "graded" }[];
};

export type AgentStatus = Envelope & {
  name: string;
  tier: string;
  cadence: string;
  status: AgentRunStatus;
  job: string;
  output: string;
  lastRun: string;
  runsToday: number;
};

export type RunLogEntry = {
  id: string;
  time: string;
  agent: string;
  message: string;
  level: "info" | "ok" | "warn";
};

export type LearningEntry = Envelope & {
  prediction: string;
  predicted: string;
  actual: string;
  accuracy: number; // 0..100
  source: string;
  weightDelta: number;
};

export type SourceWeight = {
  source: string;
  weight: number; // 0..100
  trend: Direction;
};

export type EconomicsPath = {
  path: string;
  label: string;
  clients: number;
  avg: string;
  total: string;
  fit: string;
  recommended: boolean;
};

export type OutreachSequence = Envelope & {
  name: string;
  channel: string;
  steps: number;
  activeLeads: number;
  replyRate: string;
  status: string;
  statusVariant: PillVariant;
};

export type Tier = {
  name: string;
  label: string;
  focus: string;
  effort: number;
  engines: string[];
};

// ---- v5 entities ----

export type TierDef = Envelope & {
  tier: BuyerTier;
  name: string;
  buyer: string;
  priceBand: string;
  monthlyLow: number;
  monthlyHigh: number;
  firmographic: string;
  technographic: string;
  buyingReadiness: string;
  pain: string;
  offer: string;
  cycle: string;
  engWeeks: string;
  motion: string;
  proofAsset: string;
  roleByStage: string;
};

export type ProofCase = Envelope & {
  title: string;
  vertical: string;
  tier: BuyerTier;
  pain: string;
  approach: string;
  quantifiedResult: string;
  architecture: string;
  tools: string[];
  dealSize: string;
  proofAssets: string[];
  status: "verified" | "draft" | "needs-approval";
};

export type Productization = Envelope & {
  offer: string;
  candidateTier: BuyerTier;
  level: ProductizationLevel;
  shipments: number;
  scopeVariance: "low" | "medium" | "high";
  retainerLtv: string;
  status: "watch" | "ready" | "in-progress" | "shipped";
  rationale: string;
  blockers: string[];
};

export type SourcePlatform = {
  id: string;
  name: string;
  role: "trigger" | "pain" | "enrich" | "orchestrate" | "send";
  tiers: BuyerTier[];
  weight: "highest" | "high" | "medium" | "low";
  access: string;
  cost: string;
  note: string;
  doc?: string;
};

// Discovered competitor roster (from the multi-lane platform sweep).
export type DiscoveredCompetitor = Envelope & {
  name: string;
  brand: string;
  category: string;
  platforms: string[];
  primaryOffer: string;
  pricing: string;
  niche: string;
  audience: string;
  contentAngle: string;
  notableClaim: string;
  threat: "high" | "moderate" | "low";
  sources: string[];
};

export type CompetitorDiscovery = {
  discoveredAt: string;
  count: number;
  byCategory: Record<string, number>;
  byThreat: { high: number; moderate: number; low: number };
  note: string;
  competitors: DiscoveredCompetitor[];
};

// Research-derived market/competitor metrics (from the live external sweep).
export type MarketBenchmarks = {
  weekOf: string;
  report: string;
  sourceAgent?: string;
  confidence?: Confidence;
  headline: { id: string; label: string; value: string; sub: string; tone: "pos" | "amber" | "accent" | "muted"; confidence: Confidence }[];
  categoryDemand: { category: string; score: number; demand: string; budget: string; note: string }[];
  priceBands: { name: string; lowK: number; highK: number; unit: string; note: string }[];
  offerTraction: { offer: string; score: number; proof: string }[];
  contentAngles: { angle: string; low: number; high: number; note: string }[];
  whiteSpace: { opportunity: string; score: number; rationale: string }[];
  threats: { label: string; count: number }[];
  sources: { label: string; url: string }[];
};

// ---- LinkedIn content intelligence (Step 0 Discovery, LinkedIn lane) ----
// Raw posts scraped via Apify (harvestapi), analyzed for outliers + wording.
export type LinkedinPost = {
  id: string;
  url: string;
  type: string;
  isOriginal: boolean;
  sharedFrom: string | null;
  authorName: string | null;
  date: string;
  ts: number;
  content: string;
  likes: number;
  comments: number;
  shares: number;
  total: number;
  isOutlier?: boolean;
};

export type LinkedinCreator = {
  slug: string;
  name: string;
  headline: string | null;
  profileUrl: string;
  website: string | null;
  postsCollected: number;
  originalCount: number;
  repostCount: number;
  engagement: { median: number; mean: number; max: number };
  outlierThreshold: number;
  outlierCount: number;
  growth: { oldAvg: number; newAvg: number; trendMultiple: number | null; rising: boolean };
  cadencePerWeek: number | null;
  dateRange: { from: string; to: string } | null;
  topHashtags: [string, number][];
  topWords: [string, number][];
  hooks: { hook: string; total: number; isOutlier: boolean }[];
  topPosts: LinkedinPost[];
};

export type LinkedinAnalysis = {
  generatedAt: string;
  source: string;
  totalPosts: number;
  creatorCount: number;
  costUsd: number;
  note: string;
  skipped: { slug: string; reason: string; postsCollected: number }[];
  creators: LinkedinCreator[];
};

export type LinkedinPostsData = {
  generatedAt: string;
  creators: { slug: string; name: string; posts: LinkedinPost[] }[];
};

export type SwipeEntry = {
  rank: number;
  creator: string;
  slug: string;
  archetype: string;
  hook: string;
  total: number;
  likes: number;
  comments: number;
  shares: number;
  multipleOfMedian: number | null;
  date: string | null;
  url: string;
  content: string;
};

export type LinkedinSwipeFile = {
  generatedAt: string;
  note: string;
  totalOutliers: number;
  byArchetype: [string, number][];
  archetypes: Record<string, { label: string; why: string; adaptForUs: string }>;
  entries: SwipeEntry[];
};

export type LinkedinDraft = {
  id: string;
  lane: string;
  laneLabel: string;
  proofRef: string;
  proofTitle: string;
  proofConfidence: string;
  proofStatus: string;
  hook: string;
  body: string;
  goodFit: string;
  notAFit: string;
  status: string;
  needsApproval: boolean;
  styleOk: boolean;
  approvedAt?: string;
  postedAt?: string;
  postUrn?: string;
  postUrl?: string;
  // Weekly scheduling (2 drafts/day across Day 1–7)
  day?: number;
  slot?: number;
  scheduledFor?: string;
  suggestedHashtags?: string[];
  archetypeLabel?: string;
};

export type LinkedinDrafts = {
  generatedAt: string;
  note: string;
  approvalGate: string;
  styleRules: string;
  window?: { from: string; to: string };
  drafts: LinkedinDraft[];
};

// ---- X / Twitter content intelligence (Step 0 Discovery, X lane) ----
export type TwitterPost = {
  id: string;
  url: string;
  text: string;
  isReply: boolean;
  date: string;
  ts: number;
  likes: number;
  retweets: number;
  replies: number;
  quotes: number;
  bookmarks: number;
  views: number;
  total: number;
  isOutlier?: boolean;
  topic?: string;          // classified topic bucket
};

export type TwitterCreator = {
  handle: string;
  name: string;
  category: string;
  headline: string | null;
  profileUrl: string;
  followers: number | null;
  postsCollected: number;
  originalCount: number;
  engagement: { median: number; mean: number; max: number };
  viewsMedian: number;
  outlierThreshold: number;
  outlierCount: number;
  growth: { oldAvg: number; newAvg: number; trendMultiple: number | null; rising: boolean };
  cadencePerWeek: number | null;
  dateRange: { from: string; to: string } | null;
  topHashtags: [string, number][];
  topWords: [string, number][];
  topicMix: XTopicSlice[];
  hooks: { hook: string; total: number; isOutlier: boolean }[];
  topPosts: TwitterPost[];
};

export type TwitterAnalysis = {
  generatedAt: string;
  source: string;
  totalTweets: number;
  creatorCount: number;
  costUsd: number;
  note: string;
  topicMix: XTopicSlice[]; // aggregate across the whole peer set
  creators: TwitterCreator[];
};

// Trending hashtags + topics + grounded post ideas for the Twitter lane.
// Same shape as the X lane (XTrends), built from the real scraped peer set.
export type TwitterTrends = XTrends;

export type TwitterPostsData = {
  generatedAt: string;
  creators: { handle: string; name: string; posts: TwitterPost[] }[];
};

export type TwitterSwipeEntry = {
  rank: number;
  creator: string;
  handle: string;
  archetype: string;
  hook: string;
  total: number;
  likes: number;
  retweets: number;
  replies: number;
  quotes: number;
  bookmarks: number;
  views: number;
  multipleOfMedian: number | null;
  date: string;
  url: string;
  text: string;
};

export type TwitterSwipeFile = {
  generatedAt: string;
  note: string;
  totalOutliers: number;
  byArchetype: [string, number][];
  archetypes: Record<string, { label: string; why: string; adaptForUs: string }>;
  entries: TwitterSwipeEntry[];
};

// The real outlier a draft is patterned on, so "based on outliers" is traceable.
export type TwitterDraftModel = {
  archetype: string;
  archetypeLabel: string;
  outliersInSet: number;        // how many outliers of this archetype in the peer set
  creator: string;
  handle: string;
  multipleOfMedian: number | null;
  total: number;
  url: string;
  snippet: string;              // verbatim opener of the real outlier
};

// Twitter drafts extend the Linkedin draft shape with outlier modeling.
export type TwitterDraft = LinkedinDraft & {
  archetype: string;
  archetypeLabel: string;
  modeledOn: TwitterDraftModel | null;
  suggestedHashtags: string[];
  chars: number;
};

export type TwitterDrafts = {
  generatedAt: string;
  note: string;
  approvalGate: string;
  styleRules: string;
  drafts: TwitterDraft[];
};

// ---- X lane (parallel content-intelligence implementation) ----
// Mirrors the LinkedIn lane: raw tweets scraped via Apify, analyzed for
// outliers, wording, hooks, and topic mix. Engagement = likes+replies+reposts+bookmarks.
export type XPost = {
  id: string;
  url: string;
  type: string;            // "tweet" | "thread" | "quote" | "reply"
  isOriginal: boolean;
  isThread: boolean;
  date: string;
  ts: number;
  content: string;
  likes: number;
  replies: number;
  reposts: number;
  bookmarks: number;
  views: number;
  total: number;           // likes + replies + reposts + bookmarks
  topic: string;           // classified topic bucket
  isOutlier?: boolean;
};

// One slice of "what % of posts are about what".
export type XTopicSlice = {
  topic: string;
  posts: number;
  pct: number;             // share of original posts, 0-100
  avgEngagement: number;
  color: string;
};

export type XCreator = {
  slug: string;            // handle without @
  handle: string;          // @handle
  name: string;
  bio: string | null;
  profileUrl: string;
  followers: number;
  verified: boolean;
  postsCollected: number;
  originalCount: number;
  repostCount: number;
  engagement: { median: number; mean: number; max: number };
  outlierThreshold: number;
  outlierCount: number;
  growth: { oldAvg: number; newAvg: number; trendMultiple: number | null; rising: boolean };
  cadencePerWeek: number | null;
  dateRange: { from: string; to: string } | null;
  topHashtags: [string, number][];
  topWords: [string, number][];
  topicMix: XTopicSlice[];
  hooks: { hook: string; total: number; isOutlier: boolean }[];
  topPosts: XPost[];
};

export type XAnalysis = {
  generatedAt: string;
  source: string;
  totalPosts: number;
  creatorCount: number;
  costUsd: number;
  note: string;
  isSampleData: boolean;
  skipped: { slug: string; reason: string }[];
  topicMix: XTopicSlice[]; // aggregate across the whole peer set
  creators: XCreator[];
};

export type XPostsData = {
  generatedAt: string;
  creators: { slug: string; handle: string; name: string; posts: XPost[] }[];
};

export type XSwipeEntry = {
  rank: number;
  creator: string;
  handle: string;
  slug: string;
  archetype: string;
  hook: string;
  total: number;
  likes: number;
  replies: number;
  reposts: number;
  multipleOfMedian: number | null;
  date: string | null;
  url: string;
  content: string;
};

export type XSwipeFile = {
  generatedAt: string;
  note: string;
  totalOutliers: number;
  byArchetype: [string, number][];
  archetypes: Record<string, { label: string; why: string; adaptForUs: string }>;
  entries: XSwipeEntry[];
};

export type XDraft = {
  id: string;
  format: string;          // "single" | "thread" | "quote"
  formatLabel: string;
  angle: string;
  proofRef: string;
  proofTitle: string;
  proofConfidence: string;
  proofStatus: string;
  hook: string;
  body: string;            // full tweet / thread text, ready to post
  chars: number;
  goodFit: string;
  notAFit: string;
  suggestedHashtags: string[];
  status: string;
  needsApproval: boolean;
  styleOk: boolean;
  approvedAt?: string;
  postedAt?: string;
  postUrl?: string;
};

export type XDrafts = {
  generatedAt: string;
  note: string;
  approvalGate: string;
  styleRules: string;
  drafts: XDraft[];
};

export type XTrendingHashtag = {
  tag: string;
  posts: number;
  momentum: "rising" | "hot" | "steady" | "cooling";
  note: string;
};

export type XTrendingTopic = {
  topic: string;
  why: string;
  volume: string;
  angle: string;            // how WE should approach it, in-context
  relevance: "high" | "medium";
};

export type XPostIdea = {
  id: string;
  idea: string;
  angle: string;
  format: string;           // "single" | "thread" | "quote"
  basedOn: string;          // what in our world grounds it (proof, offer, signal)
  trendTie: string | null;  // which trend/hashtag it rides, if any
};

export type XTrends = {
  generatedAt: string;
  note: string;
  window: string;
  isSampleData: boolean;
  trendingHashtags: XTrendingHashtag[];
  trendingTopics: XTrendingTopic[];
  postIdeas: XPostIdea[];
};

// ---- Reddit content intelligence (Step 0 Discovery, Reddit lane). Unit = subreddit. ----
export type RedditPost = {
  id: string;
  url: string;
  title: string;
  body: string;
  author: string | null;
  upVotes: number;
  comments: number;
  total: number;
  created: string | null;
  ts?: number;
  isOutlier?: boolean;
  isDemandSignal?: boolean;
};

export type RedditSubreddit = {
  subreddit: string;
  category: string;
  members: string;
  signals: string[];
  profileUrl: string;
  postsCollected: number;
  engagement: { median: number; mean: number; max: number };
  outlierThreshold: number;
  outlierCount: number;
  demandSignalCount: number;
  dateRange: { from: string; to: string } | null;
  topWords: [string, number][];
  hooks: { hook: string; total: number; isOutlier: boolean }[];
  topPosts: RedditPost[];
};

export type RedditAnalysis = {
  generatedAt: string;
  source: string;
  totalPosts: number;
  subredditCount: number;
  totalDemandSignals: number;
  note: string;
  subreddits: RedditSubreddit[];
};

export type RedditPostsData = {
  generatedAt: string;
  subreddits: { subreddit: string; category: string; posts: RedditPost[] }[];
};

export type RedditSwipeEntry = {
  rank: number;
  subreddit: string;
  category: string;
  archetype: string;
  hook: string;
  total: number;
  upVotes: number;
  comments: number;
  multipleOfMedian: number | null;
  isDemandSignal: boolean;
  created: string;
  url: string;
  body: string;
};

export type RedditSwipeFile = {
  generatedAt: string;
  note: string;
  totalOutliers: number;
  byArchetype: [string, number][];
  archetypes: Record<string, { label: string; why: string; adaptForUs: string }>;
  entries: RedditSwipeEntry[];
};

export type RedditDraft = {
  id: string;
  lane: string;
  laneLabel: string;
  kind: string;
  proofRef: string;
  proofTitle: string;
  proofConfidence: string;
  proofStatus: string;
  useWhen: string;
  hook: string;
  body: string;
  status: string;
  needsApproval: boolean;
  styleOk: boolean;
};

export type RedditDrafts = {
  generatedAt: string;
  note: string;
  approvalGate: string;
  styleRules: string;
  drafts: RedditDraft[];
};

/* ---------- Heart-Touching ICP Campaign (state/campaign/*) ---------- */
export type CampaignPost = {
  id: string; channel: "linkedin" | "x" | "reddit"; format: string; angle: string;
  hook: string; body: string; goodFit: string; notAFit: string;
  emotionalCore: string; selfCheckPassed: boolean; status: string; needsApproval: boolean;
};
export type CampaignScene = { beat: string; voiceover: string; onScreen: string };
export type CampaignVideoScript = { title: string; durationSec: number; platform: string; scenes: CampaignScene[] };
export type CampaignSegment = {
  segment: string; tier: string; proofRef: string;
  posts: CampaignPost[]; videoScript: CampaignVideoScript;
  status: string; needsApproval: boolean;
};
export type CampaignSocial = {
  generatedAt: string; approvalGate: string; styleRules: string; note: string;
  segments: CampaignSegment[];
};
export type CampaignTouch = { step: number; day: number; channel: string; subject: string; body: string; cta: string; purpose: string };
export type CampaignReplyHandler = { objection: string; response: string };
export type CampaignSequence = {
  id: string; sequenceName: string; channel: string; segment: string; tier: string;
  proofRef: string; trigger: string; touches: CampaignTouch[];
  replyHandlers: CampaignReplyHandler[]; status: string; needsApproval: boolean;
};
export type CampaignEmails = {
  generatedAt: string; approvalGate: string; styleRules: string; note: string;
  sequences: CampaignSequence[];
};
export type CampaignFunnelStage = { stage: number; offerId: string; name: string; price: string; goal: string; cta: string; asset: string; conversionLogic: string };
export type CampaignSalesScript = { stage: string; name: string; script: string };
export type CampaignPerTierPath = { tier: string; path: string };
export type CampaignOffer = {
  id: string; title: string; funnelStages: CampaignFunnelStage[];
  scarcityMechanic: string; perTierPath: CampaignPerTierPath[]; salesScripts: CampaignSalesScript[];
  status: string; needsApproval: boolean;
};
export type CampaignOffers = {
  generatedAt: string; approvalGate: string; styleRules: string; note: string;
  offers: CampaignOffer[];
};
export type CampaignPainEmotion = { tier: string; icp: string; surfacePain: string; deeperFeeling: string; reliefWeSell: string; messageAngle: string };
export type CampaignTrigger = { trigger: string; whyItWorks: string; evidence: string };
export type CampaignPlaybook = {
  generatedAt: string; note: string;
  platformMining: { platform: string; emotionalTriggers: CampaignTrigger[] }[];
  playbook: { resonancePrinciples: string[]; painToEmotion: CampaignPainEmotion[]; universalHookKit: string[] };
};
export type CampaignCompliance = {
  generatedAt: string; process: string;
  headline: {
    emDashes: number; hypeWords: number; approvalGateBreaches: number;
    artifactsAudited: number; initialFails: number;
    failureType: string; resolution: string; finalStatus: string;
  };
  appliedFixes: string[];
};

// ---- Inspo Posts (heavy multi-agent research output) ---------------------
export type InspoPost = {
  id: string;
  archetype: string;
  archetypeLabel?: string;
  hook: string;
  body: string;
  chars?: number;
  cta: string;
  valuePayloadCue?: string;
  proofRef?: string;
  modeledOnHook?: string;
  goodFit: string;
  notAFit: string;
  suggestedHashtags?: string[];
  verifyPasses?: number;
  verifyTotal?: number;
  verifyIssues?: string[];
  verified?: boolean;
  status?: string;
};
export type InspoHookFormula = { formula: string; example: string; whenToUse?: string };
export type InspoArchetypeMix = { archetype: string; count: number; why?: string };
export type InspoIcp = { primary: string; secondary?: string; dealRange: string; painLanguage: string[] };
export type InspoSalesNavSearch = { name: string; booleanQuery: string; filters?: Record<string, unknown>; why: string };
export type InspoSalesNavTouch = { trigger: string; message: string };
export type InspoSalesNav = {
  icp?: string;
  savedSearches: InspoSalesNavSearch[];
  signalTriggers?: string[];
  firstTouchTemplates: InspoSalesNavTouch[];
  cadence?: string[];
};
export type InspoJobApp = {
  targetJobTitles: string[];
  redFlagsToSkip?: string[];
  positioning: string;
  proposalTemplate: string;
  portfolioAngle?: string;
  pricingScript?: string;
};
export type InspoPosts = {
  generatedAt: string;
  icp: InspoIcp;
  voiceRules: string[];
  hookFormulas: InspoHookFormula[];
  archetypeMix: InspoArchetypeMix[];
  valuePayloads?: string[];
  avoidList?: string[];
  approvalGate: string;
  posts: InspoPost[];
  channels: { salesNav: InspoSalesNav; jobApp: InspoJobApp };
  meta?: { counts: Record<string, number> };
};

// ---- Per-lead offers (Mail Studio Outbox; populated by Claude Code) ------
export type LeadOffer = {
  leadId: string;            // Atlas lead id — raw uuid or "atlas-<uuid>"; the Outbox normalizes both
  name: string;              // offer name
  tier?: string;             // buyer tier
  scope: string;             // what's delivered
  setup: number;             // one-time USD
  monthly: number;           // retainer USD (0 if none)
  proofRef?: string;         // proof-library case anchoring the pitch
  pitch: string;             // 1-paragraph why-this-for-them
  gapSummary?: string;       // the gap this offer closes (from Atlas audit/opportunity)
  status: "draft" | "approved";
  createdAt?: string;
  updatedAt?: string;
};
export type LeadOffers = {
  generatedAt: string;
  note?: string;
  offers: Record<string, LeadOffer>; // keyed by leadId
};

// ---- Lead-gen qualifier output (A/B/C tiers; written by the Claude qualifier) ----
export type LeadGenTier = "A" | "B" | "C";
export type LeadTierEntry = {
  candidateId: string;            // stable id from the Atlas scout candidate
  atlasLeadId?: string;           // set once promoted to a real Atlas lead (Tier A)
  name: string;
  domain?: string | null;
  tier: LeadGenTier;
  composite: number;              // 0-100 geometric composite
  fit: number;                    // 0-100
  intent: number;                 // 0-100
  budget: "observed" | "inferred" | "none";
  corroboration: number;          // distinct entity-verified signal classes
  fitReasons?: string[];
  intentReasons?: string[];
  missingHardProof?: string;      // B only: the one proof that would promote to A
  gapToPromote?: string;          // B only: Claude-written "promote if you confirm X"
  sources?: string[];             // scout source types that surfaced this candidate
  status: "active" | "review" | "archived" | "deferred"; // A=active, B=review, C=archived, deferred=cap overflow
  disqualifierReason?: string;    // C: why the qualifier rejected it
  rescued?: boolean;              // B: pulled back from the reject pile by the adversary (not deep-screened)
  demotedFrom?: string;           // C: was a higher tier but overflowed the cap
  meta?: Record<string, unknown>; // source-specific extras — e.g. LinkedIn { linkedinHandle, personName, title }
  createdAt?: string;
  updatedAt?: string;
};
export type LeadTiers = {
  generatedAt: string;
  note?: string;
  niche: string | null;
  tiers: Record<LeadGenTier, Record<string, LeadTierEntry>>; // tier -> candidateId -> entry
};
