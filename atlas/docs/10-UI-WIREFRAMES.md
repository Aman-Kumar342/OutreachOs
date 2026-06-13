# 10 — UI Wireframes

Design language: **Linear/Vercel/Stripe/Clay** — dense, fast, keyboard-first.
Dark + light mode, subtle glassmorphism on overlays, Framer Motion micro-interactions.
shadcn/ui primitives + a shared `packages/ui` token set.

## 0. App Shell

```
┌───────────────────────────────────────────────────────────────────────────┐
│ ◴ ATLAS   [⌘K Global Search ............................]      ◐ theme  ◔ org│
├──────────┬────────────────────────────────────────────────────────────────┤
│ Dashboard│                                                                  │
│ Discover │                      < page content >                            │
│ Leads    │                                                                  │
│ CRM      │                                                                  │
│ Campaigns│                                                                  │
│ Outreach │                                                                  │
│ Reports  │                                                                  │
│ Settings │                                                                  │
└──────────┴────────────────────────────────────────────────────────────────┘
```
- **Command Palette (⌘K):** jump to lead/company, run search, create campaign,
  toggle theme, navigate. Global search hits leads/companies/reports.
- **Realtime:** badges + grids update live via Supabase channels.

## 1. Dashboard (`/dashboard`)

```
┌── New Leads (by tier) ──┐ ┌── High-Intent ──┐ ┌── AI Opportunities ──┐ ┌── Replies ──┐
│ A 42  B 31  C 58  D 27  │ │      19         │ │        134           │ │     12      │
│ ▁▃▅▂▇  sparkline        │ │  ▲ +6 vs wk     │ │  ▲ +22               │ │ ▲ +3        │
└─────────────────────────┘ └─────────────────┘ └──────────────────────┘ └─────────────┘
┌── Revenue Pipeline (by tier) ───────────────┐ ┌── Industry Trends ───────────────────┐
│ A $86k ███████████   B $24k ████             │ │ • AI receptionists surging (Tier A)  │
│ C $9k  ██            D $14k ███              │ │ • Newsletter automation (Tier C)     │
│ stacked bar, click→CRM filtered by tier      │ │ • ...from Market Research Agent       │
└──────────────────────────────────────────────┘ └──────────────────────────────────────┘
┌── Competitor Alerts ──┐ ┌── Emails Sent / Meetings ──┐ ┌── Active Saved Searches ──────┐
│ 3 new offers detected │ │ Sent 240 · Booked 7        │ │ Dental AU Tier A · next Mon 07 │
└───────────────────────┘ └────────────────────────────┘ │ HVAC US Tier A+B · daily      │
                                                          └────────────────────────────────┘
```

## 2. Discover (`/discover`) — the tier-first search

```
┌─ TIER SELECTOR (always visible, top) ────────────────────────────────────────┐
│ ┌───────────┐ ┌───────────┐ ┌───────────┐ ┌───────────┐                       │
│ │ ☑ TIER A  │ │ ☑ TIER B  │ │ ☐ TIER C  │ │ ☐ TIER D  │   (toggle cards)      │
│ │ Established│ │ Small biz │ │ Solo      │ │ No website│                       │
│ │ 5–200 emp │ │ 1–20 emp  │ │ 1 emp     │ │ —         │                       │
│ │ $1k–$10k+ │ │ $500–$3k  │ │ $200–$1k  │ │ $500–$3k  │                       │
│ │ Dental,Law│ │ Consult…  │ │ Creators… │ │ Restaurants│                      │
│ └───────────┘ └───────────┘ └───────────┘ └───────────┘   (min 1 required)    │
├─ QUICK FILTERS ──────────────────────────────────────────────────────────────┤
│ Country [US][CA][AU][UK]+more   AI Gaps [No chatbot][No booking][No CRM][No    │
│ lead capture]   Min score ●────────── 65                                       │
├─ SEARCH BAR ─────────────────────────────────────────────────────────────────┤
│ 🔍 business name / city / keyword / industry .................   [ Search ▸ ]   │
│                                                              [ Save as campaign ]│
├─ RESULTS (sortable: overall ▼ | AI opp | budget) ────────────────────────────┤
│ TIER │ Company           │ Location   │ Industry │ Emp │ Source     │ Top Opps        │ Overall │ AI │
│ [A]  │ BrightSmile Dental│ Sydney, AU │ Dental   │ 24  │ GoogleMaps │ No booking,chat │ 🟢 82   │ 88 │
│ [B]  │ Nimbus Consulting │ Austin, US │ Consult  │ 6   │ Apollo     │ No CRM          │ 🟡 71   │ 64 │
│ [D]  │ Tony's Pizzeria   │ Leeds, UK  │ Food     │ —   │ GoogleMaps │ Website+AI bndl │ 🟢 80   │ 90 │
│ ...  rows stream in live as discovery completes                                 │
└────────────────────────────────────────────────────────────────────────────────┘
```
- Pills: 🟢 ≥80, 🟡 65–79, 🔴 <65. Row click → Lead Detail.
- Empty/loading: skeleton rows; "discovering…" progress tied to apify_run.

## 3. Lead Detail (`/leads/:id`)

```
┌ [TIER A] BrightSmile Dental · Sydney, AU · Dental · 24 emp ·  🟢 82  [Add to CRM ▾]┐
├ Tabs: Overview | Audit | Opportunities | Competitors | Social | Outreach | Activity│
├ OVERVIEW ─────────────────────────────────────────────────────────────────────────┤
│ Scores: ICP 90  Opp 78  Budget 85  AI-Ready 40  Automation 70   Priority 79         │
│ Est. value: $3,200/mo   Decision maker: Dr. Lee (Owner) · lee@brightsmile.au        │
│ Top opportunities: ① No online booking ($1.4k/mo) ② No chatbot ③ Manual follow-up   │
├ AUDIT ─ health/seo/conversion/mobile/AI bars + findings + [Export to Google Doc]    │
├ OUTREACH ─ per-tier generated assets:                                               │
│   ✉ Full audit email · 🔗 LinkedIn msg · 🎬 Loom script · 📄 Proposal · 3-touch seq │
│   [Edit] [Send ▸]                                                                    │
└─────────────────────────────────────────────────────────────────────────────────────┘
```
Tier D variant: Audit tab shows "No website detected → website + AI bundle"
hero; Outreach shows the website+AI pitch assets.

## 4. CRM (`/crm`) — pipeline board

```
Filter: Tier [A][B][C][D]  Owner [..]  Sort [Priority]
┌ Lead Found ┐┌ Qualified ┐┌ Contacted ┐┌ Interested ┐┌ Meeting ┐┌ Proposal ┐┌ Won ┐┌ Lost ┐
│ 58 · $42k  ││ 31 · $51k ││ 22 · $38k ││ 12 · $29k  ││ 7·$33k  ││ 4 · $22k ││2·$9k││  5   │
│ [card]     ││ [card]    ││ [card]    ││ [card]     ││ [card]  ││ [card]   ││     ││      │
│ tier badge ││ drag→     ││           ││            ││         ││          ││     ││      │
└────────────┘└───────────┘└───────────┘└────────────┘└─────────┘└──────────┘└─────┘└──────┘
Per-tier metrics strip: A: 33 leads/$120k · B: 41/$48k · C: 60/$14k · D: 27/$21k
```
Drag-and-drop stage changes; each column header shows count + revenue potential;
metrics recomputed per selected tier filter.

## 5. Campaigns (`/campaigns`)

```
Saved searches table: Name · Tiers · Countries · Cadence · Next run · Last yield · [Run][Edit]
"Dental AU Tier A"  [A]  AU   weekly Mon 07:00   in 3d   84 leads   [▶][✎]
"HVAC US A+B"       [A][B] US daily 06:00        in 14h  31 leads   [▶][✎]
New campaign = Discover panel state saved + schedule picker (cadence, time, tz).
```

## 6. Outreach (`/outreach`)

```
Tabs: Drafts | Sequences | Sent | Replies
Drafts grid grouped by tier; bulk select → Send. Sequence editor (touch 1/2/3,
delay, channel). Reply inbox shows threaded emails synced from Gmail.
```

## 7. Reports (`/reports`)

```
Filter by kind: Daily | Weekly | Opportunity | Competitor | Market Gap | Industry
Card list with summary + [Open] (rich view) + [Export to Google Doc].
```

## 8. Settings (`/settings`)

```
Tabs: Organization · Members · Connectors · Usage & Budget · ICP · Billing
Connectors: card per connector (Apify/Apollo/Gmail/Google/Claude/Supabase) with
  status dot, [Connect]/[Test], last healthcheck.
Usage & Budget: Apify $ / Claude $ this period vs caps (progress bars), ledger.
ICP: view/edit per-tier personas, pains, triggers, objections, weights.
```

## 9. Cross-cutting UI

- **Dark/Light** via CSS variables; system default + toggle.
- **Glassmorphism** on command palette, modals, popovers.
- **Charts:** Recharts (sparklines, stacked bars, score gauges).
- **Advanced filters & saved views** on Leads/CRM (persist as saved_searches).
- **Exports:** CSV (Leads) + Google Sheets/Docs (reports/audits).
- **Tier selector component** (`packages/ui/TierSelector`) reused on Discover,
  Campaigns, and any future search screen — single source of truth.
- **Accessibility:** keyboard nav, focus rings, ARIA on interactive cards.
