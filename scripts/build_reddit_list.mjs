// Build state/reddit-scrape-list.json from the 10-agent discovery swarm.
// Deduped subreddits across our wedge, with buying-signal phrases (lead gold).
import { writeFileSync } from "node:fs";
import { join } from "node:path";

// category | subreddit | ~members | signal phrases (semicolon-separated)
const ROWS = `
startups | startups | ~1.9M | our MVP keeps breaking under real users; our CTO just left; we raised seed but the codebase can't scale; technical debt is killing our velocity
startups | Entrepreneur | ~4.9M | my dev quit and I'm stuck; hired a Fiverr dev now it's a mess; we have revenue but no systems; need to automate client onboarding
startups | EntrepreneurRideAlong | ~640K | spending 30 hours a week on manual tasks; offshore dev delivered unusable code; the tech is slowing us down; need to productize this workflow
startups | ycombinator | ~145K | post-YC and our stack is a mess; funded and need to ship but engineering is bottlenecked; looking for technical help after cofounder left
startups | smallbusiness | ~2M | drowning in manual data entry; need someone to automate invoicing; tried Zapier but couldn't get it working; need a custom CRM
saas | SaaS | ~480K | our MVP was built to validate and now collapses under load; lost our only developer; everything is held together with duct tape; need to rebuild before we raise
saas | microsaas | ~117K | I'm the only one who can touch the codebase; growth outpacing what I can build alone; need to add AI features but no ML background; MVP is holding me back
saas | SaaSales | unknown | our CRM is a disaster and nobody owns it; manually doing things that should be automated; onboarding is a spreadsheet
indie | indiehackers | ~117K | hit MRR but can't scale without a dev; I'm the bottleneck in my own company; looking for someone to take over ops; need a technical partner
indie | SideProject | ~735K | my no-code app is too slow with real users; need a dev to turn my prototype into something scalable; maintenance is eating all my time; ready to invest in a proper build
indie | buildinpublic | ~32K | shipping is so slow without a team; I need to automate this or I'll burn out; my MVP has paying users and I need an engineering partner
indie | nocode | ~120K | Bubble is too slow at scale; Zapier breaks constantly at volume; need to migrate off no-code before we go live; hired a no-code freelancer and the app is a mess
indie | vibecoding | ~279K | my AI-built app breaks every time I add a feature; need someone to clean up this codebase; vibe coded the MVP but investors want production-ready; looking for a dev to take over what Claude built
ai | AI_Agents | ~296K | my agent works in testing but breaks in production; how do I move from demo to something I can charge for; need a production-grade agent for lead qualification; looking for an agency to implement agents
ai | LocalLLaMA | ~700K | built a RAG pipeline locally but can't serve it at scale; inference too slow for daily ops use; need this running 24/7 with monitoring; hosting costs blew up productionizing
ai | LangChain | ~87K | LangChain upgrade broke our agent pipeline; agents hallucinate API endpoints; can't get consistent outputs; need help replacing LangChain
ai | ClaudeAI | ~941K | built a Claude assistant but it hallucinates on edge cases; how to get Claude to follow a 20-step workflow; works 80% of the time, not good enough for clients; need help productionizing a Claude agent
ai | OpenAI | ~2.7M | GPT works in playground but breaks in our app at scale; paying too much on tokens with no system; hired a dev but the AI feature is too unreliable; RAG surfaces wrong chunks
ai | LLMDevs | ~125K | fine-tuning didn't solve reliability; evaluation pipeline is a mess; agentic system fails silently on edge cases; need a consultant who has shipped LLM systems
automation | n8n | ~100K | anyone available to hire to build this; my workflow breaks when volume spikes; too complex for me to build alone; need this production-ready not a demo
automation | automation | ~120K | willing to pay someone to just build this; our Zaps keep breaking and we lost data; what tool should I use or should I just hire someone; automation fails on edge cases
automation | zapier | ~11K | is there anyone who builds Zaps professionally; too complex for me, will pay for help; Zap failing silently; willing to pay a consultant to set this up
automation | marketingautomation | ~25K | need someone to build our HubSpot to CRM flow; our lead routing is broken and costing deals; looking for an automation specialist to audit our stack
forhire | forhire | ~341K | looking to hire a developer for my startup; need someone to build an MVP asap have budget; hiring backend engineer for SaaS paid project
forhire | freelance | ~350K | looking for a dev to take on a contract; need a freelancer to build our internal tool; available for a short-term build with long-term potential
forhire | slavelabour | ~200K | looking for dev help small budget but real project; need someone to build a quick prototype; can pay for someone to set up this automation
marketing | marketing | ~1.3M | manually pulling reports every week; our outreach is unscalable; doing lead scoring by hand in spreadsheets; need a CRM that works for B2B sequences
marketing | sales | ~449K | our CRM data is a disaster; sending cold emails manually it's killing us; how to automate personalized outreach at scale; spending 3 hours a day logging activity
marketing | GrowthHacking | ~188K | automate outreach without getting banned; how to run personalized cold outreach to 10k contacts; automate top-of-funnel so I'm not doing it manually; reporting is all over the place
marketing | leadgeneration | ~44K | automate outbound without hiring 3 more SDRs; lead routing is a mess deals falling through; enrich inbound leads automatically; a system that qualifies and books meetings
ecommerce | shopify | ~349K | drowning in Shopify apps that don't talk to each other; need a custom integration between Shopify and our 3PL; automate order tagging and fulfillment routing; at 2M ARR but everything is manual
ecommerce | ecommerce | ~248K | is anyone using AI for customer support at scale; can't afford a full ops team what do you automate first; wire up Klaviyo Gorgias Triple Whale into one dashboard; inventory forecasting without an analyst
ecommerce | FulfillmentByAmazon | ~118K | PPC eating 40% of revenue can't figure out automation; built a custom repricing tool or hired someone; automate reorder triggers from supplier API; 7 figures and still in spreadsheets
vertical | msp | ~188K | how to onboard 50+ clients without losing my mind; automate RMM alerting and ticketing; automate client reporting; manually doing QBRs for 200 clients
vertical | sysadmin | ~1.3M | automating user offboarding end to end; 200 ticket requests a day without burning out; still doing this manually; a bot to handle password resets
vertical | legaltech | ~28K | what firms use to automate client intake; replaced manual contract review with AI; paralegals buried in repetitive document tasks; automate billing and time tracking
vertical | realestateinvesting | ~290K | managing due diligence at scale without a team; a system to track deals and follow-ups; spreadsheets for 30 properties is a disaster; software for tenant comms and maintenance
vertical | insurance | ~93K | CSRs spend half the day on manual data entry; automate the certificate of insurance process; manually following up on renewals; automate the ACORD form intake
vertical | Accounting | ~1.3M | clients still email us PDFs how to handle at scale; automate monthly client document collection; reconciliation takes 3 days every month; 10-person firm drowning in manual entry
india | developersIndia | ~1.5M | need to automate my startup's ops; looking for someone to build internal tools; what AI tools to ship faster; anyone building AI agents for Indian companies
india | StartUpIndia | ~405K | how to scale without hiring 10 more people; using AI to handle customer support; need a tech partner to build our backend; an agency that understands Indian B2B
india | consulting | ~341K | how to scale delivery without hiring; a firm that builds AI-powered ops systems; using AI to run a consulting practice; a partner who can build and manage the tech
india | webdev | ~1.1M | solo dev trying to build and sell at the same time; client project scope creep is killing me; built the MVP now need help to scale it; handling infra as a one-person shop
`.trim();

const parse = (block, fields) => block.split("\n").map((l) => {
  const parts = l.split("|").map((s) => s.trim());
  const o = Object.fromEntries(fields.map((f, i) => [f, parts[i]]));
  o.signals = (o.signals || "").split(";").map((s) => s.trim()).filter(Boolean);
  return o;
});

const subs = parse(ROWS, ["category", "subreddit", "members", "signals"]);
const byCat = {};
for (const s of subs) byCat[s.category] = (byCat[s.category] || 0) + 1;

const out = {
  version: 1,
  purpose: "Step 0 Discovery, Reddit lane (our top lead channel). Subreddits where buyers post problems we solve + operators share content. Unit = subreddit. Mirrors LinkedIn/Twitter intel.",
  status: "scraping",
  createdAt: "2026-06-18",
  discoveredBy: "10-agent discovery swarm (one per category), deduped",
  scrapeTool: { provider: "apify", actor: "trudax~reddit-scraper-lite", note: "Free Reddit JSON API is 403-blocked from datacenter IPs; Apify residential proxy used. Top posts/year per subreddit." },
  categories: byCat,
  subredditCount: subs.length,
  subreddits: subs,
};

writeFileSync(join(process.cwd(), "state/reddit-scrape-list.json"), JSON.stringify(out, null, 2));
console.log("subreddits:", subs.length);
console.log("by category:", JSON.stringify(byCat));
console.log(subs.map((s) => "r/" + s.subreddit).join(" "));
