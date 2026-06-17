# Outreach OS — Frontend Design Generation Prompt

Paste the block below into a frontend generator (v0, Lovable, Bolt, Claude Artifacts). It is written to produce a distinctive operator command center, not generic SaaS.

---

Build a single-page, dark, high-density **revenue intelligence command center** called **OUTREACH OS — WAR ROOM**. This is the operating cockpit for a 2-person AI agency going from $5k to $30k MRR. Think **Bloomberg Terminal × Palantir Gotham × a NASA mission-control wall** — an operator stares at this all day to decide what to sell, who to contact, and what to approve. It is a *dashboard you run a business from*, not a marketing page.

## HARD ANTI-GENERIC RULES (do not violate)
- NO centered hero, NO marketing copy, NO "Get Started" CTA, NO pricing section, NO testimonials, NO feature-grid landing layout.
- NO purple/indigo gradients, NO glassmorphism blur cards, NO pastel, NO rounded-3xl pillowy cards, NO emoji.
- NO generic 3-column "card with icon + title + lorem" layout. NO soft drop shadows everywhere.
- Density over whitespace. This screen should feel *full of live signal*, like a trading desk. Tight 8px grid, hairline 1px borders, sharp corners (max 4px radius), monospace for all numbers.
- Every panel must show real-looking operational data, not placeholders.

## DESIGN LANGUAGE
- **Background:** near-black deep navy `#0A0E1A`, panels `#111827`, borders `#1E293B` (1px, sharp).
- **Accents:** electric cyan `#00F5FF` (primary/interactive), acid green `#39FF14` (positive/up/live), signal orange `#FF6B35` (alert/threat/needs-approval). White `#FFFFFF` headers, slate `#94A3B8` secondary text.
- **Type:** condensed bold uppercase for section headers (Space Grotesk / Bebas-style), Inter for body, **JetBrains Mono for every number, score, delta, ID, and timestamp** (green/cyan numerals). Tracking-wide, small uppercase labels (10–11px) for field labels.
- **Motion (restrained):** a faint scanline/sweep on the radar; pulsing dot on "LIVE" agents; numbers tick/count-up on load; subtle glow on hovered interactive nodes. No bouncing, no confetti.
- **Texture:** faint dotted grid or circuit-trace pattern barely visible in the background. Thin glowing top border on active panels.

## LAYOUT — 12-col grid, persistent shell
**Left rail (64px, icon nav):** RADAR (pulse) · TARGET (opportunities) · USERS (leads) · FILE (proposals) · SHIELD (approvals) · GAUGE (capacity) · SPARKLE (learning). Active item has a cyan left-bar + glow.

**Top status bar (full width, 48px):** left = `OUTREACH OS // WAR ROOM` wordmark with a live pulsing green dot + `SYSTEMS NOMINAL`. Center = a horizontal **ticker tape** scrolling live signals in mono: `INSURANCE AUTOMATION ▲27%  ·  VOICE-AGENT PRICING ▼40% $3.0k→$2.2k  ·  7 COMPETITORS LAUNCHED VOICE OFFERS  ·  CLAIMS AUTOMATION: PUSH  ·  AI SDR: SATURATED ▼`. Right = clock `2026-06-14 09:41Z`, MRR readout `$5,000 / $30,000`, and an orange badge `4 APPROVALS PENDING`.

**Main grid (the wall):** a mosaic of bordered panels of varying sizes, each with a tiny uppercase header bar (label left, status/cadence right, a `⋯` menu). Layout:

### 1. THE FOUR-TIER PIPELINE (full-width hero panel, top)
A left-to-right horizontal flow diagram of the engine: **SENSE → DECIDE → EXECUTE → LEARN**. Four stages as connected glowing node-clusters with animated data-flow lines (small cyan dots traveling along the connectors).
- SENSE (20%): nodes Market · Competitor · Trend · Hiring · Funding
- DECIDE (40%): nodes Business · Offer · Lead · **OPPORTUNITY** (this one larger, pulsing — "the intersection")
- EXECUTE (30%): nodes Outreach · Sales · Delivery
- LEARN (10%): nodes Outcomes · Source-Weights · Experiments
Each tier shows its effort % as a thin bar. The OPPORTUNITY node has a label "THE MONEY IS HERE."

### 2. LIVE AGENT FLEET (left column panel)
A monospace status table of 8 agents, terminal-log style, each row: status dot + NAME + tier tag + cadence + one-line job. Status colors: `live`=green pulsing, `queued`=cyan, `review`=orange, `draft`=slate.
Rows: Market Signal (External/Daily/LIVE) · Competitor Pricing (External/Daily/LIVE) · Opportunity Ranking (Internal/Continuous/LIVE) · Buying Signal (Internal/Hourly/QUEUED) · Outreach Composer (Execution/On-trigger/REVIEW) · Sales Coach (Execution/Per-deal/DRAFT) · Delivery Plan (Execution/On-win/DRAFT) · Learning Loop (Learning/Weekly/QUEUED).

### 3. SIGNAL RADAR (square panel, top-right)
A circular sonar/radar scope with a sweeping cyan beam (animated rotation) and a faint range grid. Plot blips for market signals positioned by angle, sized by magnitude, colored by direction (green up / orange down). Blips: "Insurance +27%", "Healthcare flat", "Real estate ▼", "Voice pricing ▼40%". Center label `MARKET RADAR // LIVE`.

### 4. OPPORTUNITY RANKING (large central table — the centerpiece)
A ranked, sortable table titled `WHAT TO SELL NEXT // OFFER × SEGMENT`. Columns: RANK · OFFER · SEGMENT · DEMAND · COMPETITION · PRICING · MARGIN · CAPACITY FIT · OVERALL (0–100 mono score with a tiny inline bar) · ACTION pill. Rows (use exactly these):
| 1 | Claims Automation | Insurance agencies & TPAs | ▲ +27% | Moderate | Stable | High | Strong | **82** | `PUSH` (green) |
| 2 | Document Processing Copilot | Healthcare admin | ▲ +14% | Low | Stable | High | Strong | 71 | `BUILD PILOT` (cyan) |
| 3 | Support Agent | B2B SaaS | ▲ +9% | High | Soft | Med | Med | 54 | `SELECTIVE` (slate) |
| 4 | AI Voice Agent | Local services | ▲ +18% | Very High | ▼ −40% | Compressed | Weak | 43 | `DE-PRIORITIZE` (orange) |
Rank 1 row is highlighted with a cyan glow + left bar. Each ACTION pill is color-coded. A right-side detail drawer opens on row click showing rationale + price guidance (`Setup $10k / $3k/mo, floor $2.5k`) + an orange `NEEDS HUMAN APPROVAL` flag.

### 5. WEEKLY REVENUE INTELLIGENCE REPORT (4 stacked strips)
Four tight strips, each an accent-bordered row: **MARKET** (green) "Insurance demand ▲27%, healthcare stable, real-estate cooling" · **COMPETITOR** (cyan) "7 competitors launched voice offers; avg price $3.0k→$2.2k" · **OPPORTUNITY** (acid green) "Claims automation: demand up, competition moderate, pricing stable — PUSH" · **THREAT** (orange) "AI SDR + generic voice agencies saturating — lower priority". Header: `WEEK OF 2026-06-09 // ACT ON THIS`.

### 6. CAPACITY & ECONOMICS (right column)
A **capacity gauge** (radial or segmented bar): `0 / 8 CLIENTS · 0 / 2 ONBOARDING SLOTS`, qualification mode `NORMAL`. Below it, the three-path table to $30k MRR with Path B highlighted green as the chosen route:
| PATH | CLIENTS | AVG MRR | TOTAL | FIT |
| A | 8 | $3,000 | $24,000 | SHORT |
| **B** | **8** | **$3,750** | **$30,000** | **WITHIN CAP ✓** |
| C | 10 | $3,000 | $30,000 | NEEDS HIRE |
A thin progress bar shows `$5,000 ▸▸▸▸▸▸ $30,000` (≈17%).

### 7. APPROVALS QUEUE (right column, orange-accented panel)
`HUMAN-IN-THE-LOOP // 4 PENDING`. A list of approval cards, each: orange dot + kind tag (PRICING / OUTREACH / PROPOSAL / PUBLIC CLAIM) + one-line payload + `APPROVE` (green) / `REJECT` (red ghost) buttons + requested-by agent + timestamp. e.g. "PRICING — Claims Automation proposal at $3k/mo floor exception", "OUTREACH — 3 hot insurance leads, signal-triggered sequence".

### 8. BOTTOM STRIP — RUN LOG / TERMINAL FEED (full width, short)
A monospace, auto-scrolling activity log like a server console: timestamped lines, agent tags, green/cyan text:
`09:41:02 [opportunity-ranking] scored 12 offer×segment pairs · claims-automation rank↑1`
`09:40:55 [competitor-pricing] voice-agent band ▼ $3.0k→$2.2k · demoting offer`
`09:38:10 [market-signal] insurance automation demand ▲27% · freshness 2d`
Blinking cursor at the bottom.

## INTERACTIONS
- Clicking an opportunity row opens the right detail drawer. Clicking an agent row expands its inputs/outputs. Approve/Reject animates the card out and decrements the pending badge. Hovering a tier node highlights its downstream connections. The ticker, radar sweep, and run-log scroll continuously.

## DELIVERABLE
Single responsive page (desktop-first, graceful down to tablet), production React + Tailwind, real mock data hard-coded as shown, all numbers in monospace, all the panels above present and populated. It must look like a live operations console an operator would refuse to close — dense, sharp, glowing, and unmistakably *not* a generic AI-generated landing page.
