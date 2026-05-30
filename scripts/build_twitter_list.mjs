// Build state/twitter-scrape-list.json from the discovery-swarm results.
// Deduped across 12 niche agents. scrapeHandles = operator-creators we scrape;
// rosterOnly = brand/company/mega accounts kept for context, not scraped.
import { writeFileSync } from "node:fs";
import { join } from "node:path";

// handle | name | category | ~followers | positioning
const SCRAPE = `
liamottley_ | Liam Ottley | ai-agency-operator | ~19K | Morningside AI, coined "AI Automation Agency", DFY AI for enterprises
nicksaraev | Nick Saraev | ai-agency-operator | ~2K | Maker School + LeftClick, AI automation agency operator-educator
nateherk | Nate Herk | ai-agency-operator | ~15K | AI Automation Society, n8n agent builds, ex-Goldman
jonocatliff | Jono Catliff | ai-agency-operator | unknown | Automatable, builds/sells AI automation workflows
codyschneiderxx | Cody Schneider | ai-agency-operator | ~59K | Swell AI, AI content automation, growth/distribution
hasantoxr | Hasan Toor | ai-agency-operator | ~421K | AI & tech educator, practical AI for business
GadzhiIman | Iman Gadzhi | ai-agency-coach | ~818K | Agency Navigator, agency-scaling course OG, pivoting to AI
rileybrown_ai | Riley Brown | automation-builder | ~201K | AI agent OS, vibe-coding educator
JulianGoldieSEO | Julian Goldie | automation-builder | ~129K | n8n templates, AI SEO automation, paid community
cole_medin | Cole Medin | automation-builder | ~2K | AI agent educator, n8n + Pydantic AI / LangGraph
leonvz | Leon van Zyl | automation-builder | ~2K | step-by-step AI agents + n8n tutorials
tomcrawshaw01 | Tom Crawshaw | automation-builder | unknown | 8+ yrs automation, $25M client revenue, n8n
levelsio | Pieter Levels | build-in-public-saas | ~892K | solo AI builder, PhotoAI/InteriorAI, public revenue
tibo_maker | Tibo Louis-Lucas | build-in-public-saas | ~193K | serial AI SaaS builder, sold Taplio $8m
marc_louvion | Marc Lou | build-in-public-saas | ~170K | ShipFast/CodeFast, solo AI micro-SaaS
tdinh_me | Tony Dinh | build-in-public-saas | ~186K | TypingMind $137K/m, solo dev
arvidkahl | Arvid Kahl | build-in-public-saas | ~125K | Zero to Sold author, Podscan, build-in-public
dannypostmaa | Danny Postma | build-in-public-saas | ~158K | HeadshotPro $1M+, AI SaaS distribution
pbteja1998 | Bhanu Teja P | build-in-public-saas | ~53K | SiteGPT, AI support chatbot for B2B
NickAbraham12 | Nick Abraham | ai-sdr-gtm | ~28K | Leadbird, pay-per-meeting cold outreach agency
itsalexvacca | Alex Vacca | ai-sdr-gtm | ~31K | ColdIQ, $7M ARR GTM agency, Clay partner
vxanand | Varun Anand | ai-sdr-gtm | ~9K | co-founder Clay, coined "GTM engineer"
ENowoslawski | Eric Nowoslawski | ai-sdr-gtm | ~4K | Growth Engine X, largest Clay agency by volume
gtmskool | Naufal Nugroho | ai-sdr-gtm | unknown | GTM engineer, Clay + Make builds, teardowns
yassin_baum | Yassin Baum | ai-sdr-gtm | ~14K | Mailscale, cold email infra for 3000+ agencies
jasparcjack | Jaspar Carmichael-Jack | ai-sdr-gtm | ~2K | Artisan AI, autonomous AI BDR, YC, $35M raised
awilkinson | Andrew Wilkinson | mvp-dev-studio | ~368K | Tiny / MetaLab, original design-build studio
volodarik | Aleksandr Volodarsky | mvp-dev-studio | ~67K | Lemon.io, vetted dev marketplace for startups
johnrushx | John Rush | mvp-dev-studio | ~117K | 30 startups, MVP Wizards directory, holdco of AI tools
dasjoshua | Joshua Davidson | mvp-dev-studio | ~12K | Chop Dawg Studios, 350+ apps shipped
SergioRocks | Sergio Pereira | fractional-cto | ~45K | fractional CTO, startup teams, salvaging AI MVPs
michael_rispoli | Michael Rispoli | fractional-cto | unknown | "no bullsh*t CTO", fractional CTO + product dev agency
AmazingCTO | Stephan Schmidt | fractional-cto | unknown | CTO coach 40+ yrs, interim/fractional CTO
rom1trs | Romain Torres | d2c-ai-marketing | ~33K | Arcads, AI UGC video ads for D2C
foreplayzach | Zachary Murray | d2c-ai-marketing | ~7K | Foreplay, ad creative swipe + AI brief builder
iamshackelford | Nick Shackelford | d2c-ai-marketing | ~74K | 127+ D2C brands, AI ad tooling, Structured Agency
codyplof | Cody Plofker | d2c-ai-marketing | ~67K | CEO Jones Road Beauty, AI Meta creative strategy
alxberman | Alex Berman | ai-agency-coach | ~75K | Cold Email King, agency-growth + cold email
CharlieImperium | Charlie Morgan | ai-agency-coach | ~30K | $40M info, Acquisition OS for agencies/coaches
JordanPlatten | Jordan Platten | ai-agency-coach | ~6K | Affluent Academy, mentor to 4500+ agency owners
thebrettway | Brett Malinowski | ai-agency-coach | ~182K | voice AI agency courses, trends/futurist
ravi_abuvala | Ravi Abuvala | ai-agency-coach | ~1K | Scaling With Systems, eliminate-delegate-automate
aryanXmahajan | Aryan Mahajan | india-ai | unknown | INSTIG8 AI / NexForge, AI architect for B2B (your seed)
VaibhavSisinty | Vaibhav Sisinty | india-ai | ~153K | GrowthSchool, AI community, ex-Uber
waitin4agi_ | Varun Mayya | india-ai | ~312K | Aeos Labs, AI content at scale
Ishansharma7390 | Ishan Sharma | india-ai | ~224K | MarkitUp agency + AI education
iuditg | Udit Goenka | india-ai | ~60K | TinyCheque, India AI-SaaS venture studio
Hiteshdotcom | Hitesh Choudhary | india-ai | ~76K | ChaiCode, coding education, AI tools
theo | Theo Browne | ai-coding | ~243K | T3 stack/chat, Cursor investor, ships products
leerob | Lee Robinson | ai-coding | ~234K | VP DevEx at Cursor, agent-native dev
swyx | Shawn Wang | ai-coding | ~121K | AI Engineer, Latent Space, defines "AI engineer"
NickADobos | Nick Dobos | ai-coding | ~52K | indie dev, benchmarks Cursor/Claude Code/Bolt
gregisenberg | Greg Isenberg | ai-coding | ~667K | Late Checkout, AI-native startup ideas + builds (cross-platform seed)
danmartell | Dan Martell | outcome-led-consultant | ~99K | Buy Back Your Time, AI automations without new hires
searchbrat | Kieran Flanagan | outcome-led-consultant | ~21K | agentic GTM systems, ex-Zapier CMO
jakezward | Jake Ward | outcome-led-consultant | ~30K | AI-powered organic growth, $20M client revenue
coreyhainesco | Corey Haines | outcome-led-consultant | unknown | AI marketing consultant, ConversionFactory
EverydayAI_ | Jordan Wilson | outcome-led-consultant | ~3K | Everyday AI, enterprise AI consulting + media
`.trim();

// handle | name | category | reason kept roster-only (not scraped)
const ROSTER = `
n8n_io | n8n.io | platform | platform account, not a creator
N8nBuilder | N8N Builder | platform | community brand account
AutomateItAI | AutomateIt | platform | multi-tool brand account
unifygtm | Unify | platform | product/company account
elise_ai | EliseAI | platform | product/company account
motionapp_ | Motion | platform | product/company account
foreplay_co | Foreplay.co | platform | product/company account
Creatify_AI | Creatify AI | platform | product/company account
metalab | MetaLab | dev-studio-brand | studio brand account, personal @awilkinson scraped
thoughtbot | thoughtbot | dev-studio-brand | studio brand account
RootstrapInc | Rootstrap | dev-studio-brand | studio brand account
nearform | NearForm | dev-studio-brand | studio brand account
altar_tech | Altar.io | dev-studio-brand | MVP studio brand account
lemoneyeo | Lemon.io | dev-studio-brand | brand account, personal @volodarik scraped
HealthcareAIGuy | Healthcare AI Guy | news | newsletter/news account
karpathy | Andrej Karpathy | mega-context | coined "vibe coding", context not competitor
kunalb11 | Kunal Shah | mega-context | CRED founder, India ecosystem context
ShivdevRao | Shiv Rao | vertical-ai-founder | Abridge (healthcare AI), enterprise founder
punitsoni | Punit Soni | vertical-ai-founder | Suki AI (healthcare), enterprise founder
minnasong | Minna Song | vertical-ai-founder | EliseAI, enterprise founder
winstonweinberg | Winston Weinberg | vertical-ai-founder | Harvey (legal AI), enterprise founder
mitch_troy | Mitchell Troyanovsky | vertical-ai-founder | Basis (accounting AI), enterprise founder
nickromito | Nick Romito | vertical-ai-founder | VTS (CRE AI), enterprise founder
`.trim();

const parse = (block, fields) => block.split("\n").map((l) => {
  const parts = l.split("|").map((s) => s.trim());
  return Object.fromEntries(fields.map((f, i) => [f, parts[i]]));
});

const scrapeHandles = parse(SCRAPE, ["handle", "name", "category", "followers", "positioning"]);
const rosterOnly = parse(ROSTER, ["handle", "name", "category", "reason"]);

const byCat = {};
for (const r of scrapeHandles) byCat[r.category] = (byCat[r.category] || 0) + 1;

const out = {
  version: 1,
  purpose: "Step 0 Discovery, X/Twitter lane. Real creators/operators in our wedge to scrape for content intel (outliers, hooks, topics). Mirrors the LinkedIn lane.",
  status: "scraping",
  createdAt: "2026-06-18",
  discoveredBy: "12-agent discovery swarm (one per niche), deduped",
  scrapeTool: { provider: "apify", actor: "apidojo~tweet-scraper", note: "Handles from real X profiles surfaced by the swarm; never invented. Followers are agent-estimated and unverified." },
  categories: byCat,
  scrapeCount: scrapeHandles.length,
  rosterOnlyCount: rosterOnly.length,
  scrapeHandles,
  rosterOnly,
};

writeFileSync(join(process.cwd(), "state/twitter-scrape-list.json"), JSON.stringify(out, null, 2));
console.log("scrape handles:", scrapeHandles.length, "| roster-only:", rosterOnly.length);
console.log("by category:", JSON.stringify(byCat));
console.log("handles:", scrapeHandles.map((r) => r.handle).join(" "));
