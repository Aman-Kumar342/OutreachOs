# Outreach OS — Frontend Design Prompt (Modern Minimal variant)

Paste into v0 / Lovable / Bolt / Claude Artifacts. Calm, spacious, product-grade — the opposite of the dense War Room variant.

---

Build a clean, modern **revenue intelligence dashboard** called **Outreach OS** for a small AI agency scaling from $5k to $30k MRR. Aesthetic: **Linear × Vercel × Stripe dashboard** — calm, confident, generous whitespace, restrained. It should look like a beautifully designed SaaS product, not a flashy template.

## DESIGN PRINCIPLES
- Light theme by default (offer a dark toggle). Lots of breathing room, soft 12–16px radius, one subtle shadow level, 1px `#E5E7EB` borders.
- Neutral base: white `#FFFFFF` surfaces on `#FAFAFA` canvas, text `#0F172A` / muted `#64748B`. **One** accent: indigo-to-cyan is overused — use a confident emerald `#059669` for positive + a single neutral-dark for primary actions. Orange `#EA580C` only for "needs attention."
- Type: Inter throughout. Large semibold section titles, calm 14px body, tabular-nums for all metrics. No uppercase tracking everywhere — sentence case, friendly.
- Restraint: no gradients on cards, no glow, no neon. Color carries meaning, not decoration. Micro-interactions only: gentle fade/slide on mount, smooth hover lift, animated number count-up.

## LAYOUT
- **Left sidebar (240px):** logo + workspace switcher at top. Nav: Overview · Opportunities · Leads · Pipeline · Approvals · Capacity · Learning. Clean icons, subtle active state (light fill + bold label). User avatar pinned bottom.
- **Top bar:** page title left; right = a search field, a "This week" date pill, and a small avatar. Thin border under it.
- **Content:** max-width container, comfortable 24–32px gutters, responsive card grid.

## OVERVIEW PAGE (build this fully)

**1. KPI row — 4 stat cards:** Current MRR `$5,000` (with `+0%` vs target chip), Target MRR `$30,000`, Active Clients `0 / 8`, Onboarding Slots `0 / 2`. Each card: small label, large tabular number, tiny trend line or delta chip. Quiet, even.

**2. "What to sell next" — the primary card (spans 2 cols):** a clean ranked table. Columns: Offer · Segment · Demand · Competition · Margin · Score · Action. Rows:
- Claims Automation · Insurance agencies · ▲ +27% · Moderate · High · **82** · `Push` (emerald pill)
- Document Processing Copilot · Healthcare admin · ▲ +14% · Low · High · 71 · `Pilot` (neutral pill)
- Support Agent · B2B SaaS · ▲ +9% · High · Medium · 54 · `Selective` (gray pill)
- AI Voice Agent · Local services · ▲ +18% · Very high · Compressed · 43 · `De-prioritize` (orange pill)
Score shown as a number + thin progress bar. Hovering a row reveals a subtle "View →". Top row gently emphasized (faint emerald left border).

**3. Weekly summary card:** title "This week" + 4 calm list items with small colored dots: Market (emerald) "Insurance demand up 27%, healthcare stable, real estate cooling" · Competitors (slate) "7 launched voice offers; avg price fell $3.0k→$2.2k" · Opportunity (emerald) "Claims automation — push" · Threat (orange) "AI SDR & voice agencies saturating".

**4. Path to $30k card:** a simple segmented bar `$5k ──────── $30k` (~17% filled) + three quiet rows: Path A — 8 clients × $3,000 = $24,000 (Short) · **Path B — 8 × $3,750 = $30,000 (Recommended, emerald check)** · Path C — 10 × $3,000 = $30,000 (Needs hire). Path B subtly highlighted.

**5. Approvals card:** header "Needs your approval · 4". List rows, each: small orange dot + type label (Pricing / Outreach / Proposal) + one-line description + a primary `Approve` button + ghost `Decline`. e.g. "Pricing — Claims Automation at $3k/mo floor", "Outreach — 3 hot insurance leads". Clicking Approve fades the row out smoothly and decrements the count.

**6. Agents strip (bottom, full width):** a horizontal row of 8 small status chips — Market Signal · Competitor Pricing · Opportunity Ranking · Buying Signal · Outreach Composer · Sales Coach · Delivery Plan · Learning Loop — each with a tiny status dot (green=live, blue=queued, amber=review, gray=draft) and cadence in muted text. Quiet, single line.

## INTERACTIONS
- Smooth page-mount fade. Numbers count up once on load. Cards lift slightly on hover. Approve/Decline animates the row out. Sidebar nav transitions are instant and crisp. Everything feels fast and unfussy.

## DELIVERABLE
Single responsive page, production React + Tailwind, real mock data hard-coded as above, tabular-nums on every metric, light theme with a working dark toggle. The result should feel like a senior product designer's clean SaaS dashboard — calm, legible, and obviously usable — not a busy or templated AI page.
