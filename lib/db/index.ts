// Outreach OS — data repository.
//
// SOURCE OF TRUTH = Supabase table `app_state` (one JSONB doc per state file),
// seeded from state/*.json (the same files the Claude/Codex agents write) via
// `npm run seed:supabase`. Each getter fetches its document through
// getStateDoc(key, fallback); if Supabase is unconfigured or a read fails, the
// bundled state/*.json is used as fallback so the dashboard still renders.
// Pages import async getters from here, never the JSON directly.

import { getStateDoc } from "./state-store";

import systemState from "@/state/system-state.json";
import opportunitiesState from "@/state/opportunities.json";
import offersState from "@/state/offers.json";
import leadsState from "@/state/leads.json";
import dealsState from "@/state/deals.json";
import approvalsState from "@/state/approvals.json";
import competitorsState from "@/state/competitors.json";
import marketSignalsState from "@/state/market-signals.json";
import trendsState from "@/state/trends.json";
import intelReportsState from "@/state/intel-reports.json";
import agentFleetState from "@/state/agent-fleet.json";
import activityFeedState from "@/state/activity-feed.json";
import learningState from "@/state/learning-log.json";
import sourceWeightsState from "@/state/source-weights.json";
import sequencesState from "@/state/sequences.json";
import leadOffersState from "@/state/lead-offers.json";
import leadTiersState from "@/state/lead-tiers.json";
import economicsState from "@/state/economics.json";
import kpisState from "@/state/kpis.json";
import tiersState from "@/state/tiers.json";
import proofLibraryState from "@/state/proof-library.json";
import productizationState from "@/state/productization.json";
import sourcePlatformsState from "@/state/source-platforms.json";
import marketBenchmarksState from "@/state/market-benchmarks.json";
import competitorDiscoveryState from "@/state/competitor-discovery.json";
import linkedinAnalysisState from "@/state/linkedin-analysis.json";
import linkedinPostsState from "@/state/linkedin-posts.json";
import linkedinSwipeState from "@/state/linkedin-swipe-file.json";
import linkedinDraftsState from "@/state/linkedin-drafts.json";
import twitterAnalysisState from "@/state/twitter-analysis.json";
import twitterPostsState from "@/state/twitter-posts.json";
import twitterSwipeState from "@/state/twitter-swipe-file.json";
import twitterDraftsState from "@/state/twitter-drafts.json";
import twitterTrendsState from "@/state/twitter-trends.json";
import xAnalysisState from "@/state/x-analysis.json";
import xPostsState from "@/state/x-posts.json";
import xSwipeState from "@/state/x-swipe-file.json";
import xDraftsState from "@/state/x-drafts.json";
import xTrendsState from "@/state/x-trends.json";
import redditAnalysisState from "@/state/reddit-analysis.json";
import redditPostsState from "@/state/reddit-posts.json";
import redditSwipeState from "@/state/reddit-swipe-file.json";
import redditDraftsState from "@/state/reddit-drafts.json";

import campaignSocialState from "@/state/campaign/social-posts.json";
import campaignEmailsState from "@/state/campaign/email-sequences.json";
import campaignOffersState from "@/state/campaign/offers-funnels.json";
import campaignPlaybookState from "@/state/campaign/voice-playbook.json";
import campaignComplianceState from "@/state/campaign/compliance-report.json";

import { readFileSync as nodeReadFileSync } from "node:fs";
import { join as nodeJoin } from "node:path";

import * as studio from "./studio-data";

import type {
  AgencyState, Kpi, Opportunity, Offer, Lead, Deal, Approval, Competitor,
  MarketSignal, Trend, WeeklyReport, AgentStatus, RunLogEntry, LearningEntry,
  SourceWeight, EconomicsPath, OutreachSequence, Tier,
  Stage, HiringTrigger, TierDef, ProofCase, Productization, SourcePlatform, MarketBenchmarks,
  CompetitorDiscovery, LinkedinAnalysis, LinkedinPostsData, LinkedinSwipeFile, LinkedinDrafts,
  TwitterAnalysis, TwitterPostsData, TwitterSwipeFile, TwitterDrafts, TwitterTrends,
  XAnalysis, XPostsData, XSwipeFile, XDrafts, XTrends,
  RedditAnalysis, RedditPostsData, RedditSwipeFile, RedditDrafts,
  CampaignSocial, CampaignEmails, CampaignOffers, CampaignPlaybook, CampaignCompliance
} from "./types";
import type {
  ContentPiece, ContentIdea, ContentPillar, CalendarDay,
  YtVideo, ThumbnailTest, YtKeyword, RetentionPoint,
  RenderJob, CreativeConcept, HookEntry, VideoPipelineStage,
  GtmCampaign, FunnelStage, ChannelMix, Launch, Positioning
} from "./studio-types";

function read<T>(value: T): Promise<T> {
  // Single seam for swapping to Supabase later (await client.from(...).select()).
  return Promise.resolve(value);
}

const cast = <T,>(v: unknown) => v as T;

// Drafts mutate at runtime (approve/post), so read them fresh from disk rather
// than the build-time JSON import. Falls back to the static import on error.
function readFreshDrafts(): LinkedinDrafts {
  try {
    return JSON.parse(nodeReadFileSync(nodeJoin(process.cwd(), "state/linkedin-drafts.json"), "utf8"));
  } catch {
    return cast<LinkedinDrafts>(linkedinDraftsState);
  }
}

// X drafts mutate at runtime (approve/post) — read fresh from disk like LinkedIn.
function readFreshXDrafts(): XDrafts {
  try {
    return JSON.parse(nodeReadFileSync(nodeJoin(process.cwd(), "state/x-drafts.json"), "utf8"));
  } catch {
    return cast<XDrafts>(xDraftsState);
  }
}

// system-state.json (agent contract) → AgencyState (UI shape)
function toAgency(doc: any): AgencyState {
  const s = doc;
  return {
    currentMrr: s.goals.currentMrr,
    targetMrr: s.goals.targetMrr,
    timelineMonths: s.goals.timelineMonths,
    targetAvgMrrPerClient: s.goals.targetAverageMrrPerClient,
    currentStage: s.currentStage ?? "S1",
    stages: s.stages ?? [],
    capacityModel: s.capacityModel ?? { engineers: s.capacity.engineers, deliveryMultiplier: 3.5, productizationOffload: 0, capacityCeiling: s.capacity.maxActiveClients, activeClients: s.capacity.activeClients },
    capacity: s.capacity,
    throttle: s.throttle ?? { minLeadScore: 0, minBudgetTier: 0, priceFloorMultiplier: 1 },
    approvalPolicy: s.approvalPolicy,
    services: s.agency.services,
    capabilities: s.agency.capabilities
  };
}

const TIERS: Tier[] = [
  { name: "External Intelligence", label: "Sense", focus: "Market, competitor, trend, hiring, funding", effort: 20, engines: ["Market", "Competitor", "Trend", "Hiring", "Funding"] },
  { name: "Internal Intelligence", label: "Decide", focus: "Business, offer, lead, opportunity", effort: 40, engines: ["Business", "Offer", "Lead", "Opportunity"] },
  { name: "Execution", label: "Win", focus: "Outreach, sales, delivery", effort: 30, engines: ["Outreach", "Sales", "Delivery"] },
  { name: "Learning", label: "Improve", focus: "Feedback loops, prediction grading", effort: 10, engines: ["Outcomes", "Source Weights", "Experiments"] }
];

export const db = {
  getAgency: async (): Promise<AgencyState> =>
    toAgency(await getStateDoc("system-state", systemState as any)),
  getKpis: async (): Promise<Kpi[]> =>
    cast<Kpi[]>((await getStateDoc("kpis", kpisState)).kpis),
  getTiers: (): Promise<Tier[]> => read(TIERS),
  getOpportunities: async (): Promise<Opportunity[]> =>
    cast<Opportunity[]>((await getStateDoc("opportunities", opportunitiesState)).opportunities)
      .slice().sort((a, b) => a.rank - b.rank),
  getOffers: async (): Promise<Offer[]> =>
    cast<Offer[]>((await getStateDoc("offers", offersState)).offers),
  getLeads: async (): Promise<Lead[]> =>
    cast<Lead[]>((await getStateDoc("leads", leadsState)).leads),
  getDeals: async (): Promise<Deal[]> =>
    cast<Deal[]>((await getStateDoc("deals", dealsState)).deals),
  getApprovals: async (): Promise<Approval[]> =>
    cast<Approval[]>((await getStateDoc("approvals", approvalsState)).approvals),
  getPendingApprovals: async (): Promise<Approval[]> =>
    cast<Approval[]>((await getStateDoc("approvals", approvalsState)).approvals).filter((a) => a.status === "pending"),
  getCompetitors: async (): Promise<Competitor[]> =>
    cast<Competitor[]>((await getStateDoc("competitors", competitorsState)).competitors),
  getMarketSignals: async (): Promise<MarketSignal[]> =>
    cast<MarketSignal[]>((await getStateDoc("market-signals", marketSignalsState)).signals),
  getTrends: async (): Promise<Trend[]> =>
    cast<Trend[]>((await getStateDoc("trends", trendsState)).trends),
  getWeeklyReport: async (): Promise<WeeklyReport> =>
    cast<WeeklyReport>((await getStateDoc("intel-reports", intelReportsState)).current),
  getAgentFleet: async (): Promise<AgentStatus[]> =>
    cast<AgentStatus[]>((await getStateDoc("agent-fleet", agentFleetState)).agents),
  getRunLog: async (): Promise<RunLogEntry[]> =>
    cast<RunLogEntry[]>((await getStateDoc("activity-feed", activityFeedState)).feed),
  getLearningEntries: async (): Promise<LearningEntry[]> =>
    cast<LearningEntry[]>((await getStateDoc("learning-log", learningState)).learning),
  getSourceWeights: async (): Promise<SourceWeight[]> =>
    cast<SourceWeight[]>((await getStateDoc("source-weights", sourceWeightsState)).sources),
  getEconomics: async (): Promise<EconomicsPath[]> =>
    cast<EconomicsPath[]>((await getStateDoc("economics", economicsState)).paths),
  getSequences: async (): Promise<OutreachSequence[]> =>
    cast<OutreachSequence[]>((await getStateDoc("sequences", sequencesState)).sequences),
  getInspoPosts: async (): Promise<import("./types").InspoPosts | null> => {
    const empty = { posts: [] } as unknown as import("./types").InspoPosts;
    return cast<import("./types").InspoPosts | null>(await getStateDoc("inspo-posts", empty));
  },
  getLeadOffers: async (): Promise<import("./types").LeadOffers> =>
    cast<import("./types").LeadOffers>(await getStateDoc("lead-offers", leadOffersState as any)),
  getLeadTiers: async (): Promise<import("./types").LeadTiers> =>
    cast<import("./types").LeadTiers>(await getStateDoc("lead-tiers", leadTiersState as any)),

  // ---- v5: stages, tiers, proof, productization, sourcing ----
  getStages: async (): Promise<Stage[]> =>
    cast<Stage[]>((await getStateDoc("system-state", systemState as any)).stages ?? []),
  getHiringTriggers: async (): Promise<HiringTrigger[]> =>
    cast<HiringTrigger[]>((await getStateDoc("system-state", systemState as any)).hiringTriggers ?? []),
  getTierDefs: async (): Promise<TierDef[]> =>
    cast<TierDef[]>((await getStateDoc("tiers", tiersState)).tiers),
  getProofCases: async (): Promise<ProofCase[]> =>
    cast<ProofCase[]>((await getStateDoc("proof-library", proofLibraryState)).cases),
  getProductization: async (): Promise<Productization[]> =>
    cast<Productization[]>((await getStateDoc("productization", productizationState)).candidates),
  getProductizationLevels: async (): Promise<{ level: string; templated: string; impact: string; when: string }[]> =>
    cast<{ level: string; templated: string; impact: string; when: string }[]>((await getStateDoc("productization", productizationState)).levels),
  getSourcePlatforms: async (): Promise<SourcePlatform[]> =>
    cast<SourcePlatform[]>((await getStateDoc("source-platforms", sourcePlatformsState)).platforms),
  getMarketBenchmarks: async (): Promise<MarketBenchmarks> =>
    cast<MarketBenchmarks>((await getStateDoc("market-benchmarks", marketBenchmarksState)).benchmarks),
  getCompetitorDiscovery: async (): Promise<CompetitorDiscovery> =>
    cast<CompetitorDiscovery>(await getStateDoc("competitor-discovery", competitorDiscoveryState)),
  getLinkedinAnalysis: async (): Promise<LinkedinAnalysis> =>
    cast<LinkedinAnalysis>(await getStateDoc("linkedin-analysis", linkedinAnalysisState)),
  getLinkedinPosts: async (): Promise<LinkedinPostsData> =>
    cast<LinkedinPostsData>(await getStateDoc("linkedin-posts", linkedinPostsState)),
  getLinkedinSwipe: async (): Promise<LinkedinSwipeFile> =>
    cast<LinkedinSwipeFile>(await getStateDoc("linkedin-swipe-file", linkedinSwipeState)),
  // Drafts mutate at runtime (approve/post routes write the JSON), so always read fresh from disk.
  getLinkedinDrafts: (): Promise<LinkedinDrafts> => read(readFreshDrafts()),
  getTwitterAnalysis: async (): Promise<TwitterAnalysis> =>
    cast<TwitterAnalysis>(await getStateDoc("twitter-analysis", twitterAnalysisState)),
  getTwitterPosts: async (): Promise<TwitterPostsData> =>
    cast<TwitterPostsData>(await getStateDoc("twitter-posts", twitterPostsState)),
  getTwitterSwipe: async (): Promise<TwitterSwipeFile> =>
    cast<TwitterSwipeFile>(await getStateDoc("twitter-swipe-file", twitterSwipeState)),
  getTwitterDrafts: async (): Promise<TwitterDrafts> =>
    cast<TwitterDrafts>(await getStateDoc("twitter-drafts", twitterDraftsState)),
  getTwitterTrends: async (): Promise<TwitterTrends> =>
    cast<TwitterTrends>(await getStateDoc("twitter-trends", twitterTrendsState)),

  // ---- X / Twitter content intelligence ----
  getXAnalysis: async (): Promise<XAnalysis> =>
    cast<XAnalysis>(await getStateDoc("x-analysis", xAnalysisState)),
  getXPosts: async (): Promise<XPostsData> =>
    cast<XPostsData>(await getStateDoc("x-posts", xPostsState)),
  getXSwipe: async (): Promise<XSwipeFile> =>
    cast<XSwipeFile>(await getStateDoc("x-swipe-file", xSwipeState)),
  getXTrends: async (): Promise<XTrends> =>
    cast<XTrends>(await getStateDoc("x-trends", xTrendsState)),
  // Drafts mutate at runtime, so always read fresh from disk.
  getXDrafts: (): Promise<XDrafts> => read(readFreshXDrafts()),
  getRedditAnalysis: async (): Promise<RedditAnalysis> =>
    cast<RedditAnalysis>(await getStateDoc("reddit-analysis", redditAnalysisState)),
  getRedditPosts: async (): Promise<RedditPostsData> =>
    cast<RedditPostsData>(await getStateDoc("reddit-posts", redditPostsState)),
  getRedditSwipe: async (): Promise<RedditSwipeFile> =>
    cast<RedditSwipeFile>(await getStateDoc("reddit-swipe-file", redditSwipeState)),
  getRedditDrafts: async (): Promise<RedditDrafts> =>
    cast<RedditDrafts>(await getStateDoc("reddit-drafts", redditDraftsState)),

  // ---- Heart-Touching ICP Campaign (state/campaign/*) ----
  getCampaignSocial: (): Promise<CampaignSocial> => read(cast<CampaignSocial>(campaignSocialState)),
  getCampaignEmails: (): Promise<CampaignEmails> => read(cast<CampaignEmails>(campaignEmailsState)),
  getCampaignOffers: (): Promise<CampaignOffers> => read(cast<CampaignOffers>(campaignOffersState)),
  getCampaignPlaybook: (): Promise<CampaignPlaybook> => read(cast<CampaignPlaybook>(campaignPlaybookState)),
  getCampaignCompliance: (): Promise<CampaignCompliance> => read(cast<CampaignCompliance>(campaignComplianceState)),

  // ---- Content Studio ----
  getContentKpis: (): Promise<Kpi[]> => read(studio.contentKpis),
  getContentPieces: (): Promise<ContentPiece[]> => read(studio.contentPieces),
  getContentIdeas: (): Promise<ContentIdea[]> => read([...studio.contentIdeas].sort((a, b) => b.score - a.score)),
  getContentPillars: (): Promise<ContentPillar[]> => read(studio.contentPillars),
  getContentCalendar: (): Promise<CalendarDay[]> => read(studio.contentCalendar),

  // ---- YouTube Automation ----
  getYtKpis: (): Promise<Kpi[]> => read(studio.ytKpis),
  getYtVideos: (): Promise<YtVideo[]> => read(studio.ytVideos),
  getThumbnailTests: (): Promise<ThumbnailTest[]> => read(studio.thumbnailTests),
  getYtKeywords: (): Promise<YtKeyword[]> => read([...studio.ytKeywords].sort((a, b) => b.opportunity - a.opportunity)),
  getYtRetention: (): Promise<RetentionPoint[]> => read(studio.ytRetention),
  getYtTrafficSources: (): Promise<{ label: string; value: number; color: string }[]> => read(studio.ytTrafficSources),

  // ---- Video Automation ----
  getVideoKpis: (): Promise<Kpi[]> => read(studio.videoKpis),
  getRenderJobs: (): Promise<RenderJob[]> => read(studio.renderJobs),
  getCreativeConcepts: (): Promise<CreativeConcept[]> => read([...studio.creativeConcepts].sort((a, b) => b.score - a.score)),
  getHookBank: (): Promise<HookEntry[]> => read(studio.hookBank),
  getVideoPipeline: (): Promise<VideoPipelineStage[]> => read(studio.videoPipeline),
  getCreativeStyles: (): Promise<{ label: string; value: number; color: string }[]> => read(studio.creativeStyles),

  // ---- GTM Command ----
  getGtmKpis: (): Promise<Kpi[]> => read(studio.gtmKpis),
  getGtmCampaigns: (): Promise<GtmCampaign[]> => read(studio.gtmCampaigns),
  getGtmFunnel: (): Promise<FunnelStage[]> => read(studio.gtmFunnel),
  getGtmChannels: (): Promise<ChannelMix[]> => read(studio.gtmChannels),
  getGtmLaunches: (): Promise<Launch[]> => read(studio.gtmLaunches),
  getGtmPositioning: (): Promise<Positioning[]> => read(studio.gtmPositioning),
  getGtmReachTrend: (): Promise<number[]> => read(studio.gtmReachTrend)
};

export type Db = typeof db;
export * from "./types";
export * from "./studio-types";
