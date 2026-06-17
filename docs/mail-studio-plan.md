# Mail Studio — full data contract + integration plan

> The all-in-one mail control surface. Claude Code is the intelligence layer; Atlas is the
> engine; Apify/Prospeo/Smartlead are the external pipes; Mail Studio is where you review,
> generate offers, and send. This doc is the build spec. Keys come later — everything on our
> end is built so it lights up the moment a key lands.

## 1. Roles (who does what)

| Layer | Tool | Owns |
|---|---|---|
| **Intelligence** | **Claude Code (me, on demand)** | generate leads, find gaps, generate offers, personalize drafts — written into the shared store when you ask |
| **Lead sourcing** | Apify | discover companies (Atlas `/discover`) |
| **Email enrichment** | Prospeo | find + verify contact emails (new Atlas provider) |
| **Sending** | Smartlead (SMTP) | the SMTP relay; registered as Atlas sending accounts |
| **Engine** | Atlas (NestJS + BullMQ) | drafts, sequences, sends, reply polling, status — already running |
| **Control surface** | Mail Studio (OutreachOS) | Inbox · Action Board · **Outbox/Review** · **Mailboxes** |

No Anthropic API key. The "Claude" in "personalized mails made with Claude" is me, in this session,
writing drafts into Atlas's `outreach_drafts` using the 9/9 hybrid prompt in `.claude/phase2/` as my guide.

## 2. Data contract — where every entity lives

Everything except per-lead offers already lives in Atlas's shared Supabase. We add ONE new store.

| Entity | Store | Status |
|---|---|---|
| Leads / companies / contacts | Atlas `leads`, `companies`, `contacts` | exists |
| **Gap** (opportunity + audit) | Atlas `leads.top_opportunities`, `website_audits`, `leads.suggested_asset` | exists (Atlas computes) |
| **Personalized email draft** | Atlas `outreach_drafts` (subject/body/step/status per lead) | exists — I write via edit endpoint |
| Sent / received emails | Atlas `emails` | exists |
| Sequence state | Atlas `outreach_sequence_state` | exists |
| Sending mailboxes | Atlas `sending_accounts` (gmail \| smtp) | exists |
| **Offer (per lead)** | **NEW: OutreachOS `state/lead-offers.json` + Supabase `app_state['lead-offers']`** | I populate |

### The new offer store shape
```jsonc
// state/lead-offers.json
{
  "generatedAt": "2026-06-24",
  "offers": {
    "<atlas-lead-uuid>": {
      "leadId": "<atlas-lead-uuid>",
      "name": "Production Readiness Audit + Hot-Path Rebuild",
      "tier": "B",
      "scope": "2-week audit → targeted rewrite of the 3 worst query paths",
      "setup": 15000,
      "monthly": 4500,
      "proofRef": "proof-saas-rebuild",
      "pitch": "one-paragraph why-this-for-them",
      "gapSummary": "p95 4.2s, table-scan analytics queries, no connection pooling",
      "status": "draft",          // draft | approved
      "createdAt": "..."
    }
  }
}
```
Mail Studio's Outbox joins Atlas (`lead` + `draft` + gap) with this store **by leadId**.

## 3. How I (Claude Code) generate content — the on-demand contract

When you ask me in a session, I run these and write to the stores above:

| You say | I do | Writes to |
|---|---|---|
| "generate leads for `<niche>`" | `POST /api/atlas/search` (Apify) → wait → `npm run sync:atlas` | Atlas leads → app_state |
| "enrich these leads" | trigger Atlas enrichment waterfall (incl. Prospeo) per lead | Atlas contacts |
| "find gaps" | read Atlas opportunities/audits; write a concise gap summary per lead | offer store `gapSummary` |
| "generate offers" | match tier + proof case → write offer per lead | `state/lead-offers.json` |
| "personalize the drafts" | write a per-lead email (hybrid prompt) | Atlas `outreach_drafts` via `/api/atlas/draft-edit` |

Each is a script I run (`scripts/write_lead_offer.mjs`, etc.) or a direct edit + Supabase push — same
pattern as the inspo-posts / atlas-sync flows already in the repo.

## 4. Integrations — code-complete now, light up on key

### 4a. Apify (sourcing) — DONE
Connector exists in Atlas; the free-tier result-cap fix (25/run) is already shipped. Top up credit → works.

### 4b. Prospeo (enrichment) — NEW provider, build now
Atlas's enrichment waterfall (`enrichment.service.ts`) already has a provider interface (site, pattern,
osint, hunter, apollo, rocketreach). **Add a `prospeo.provider.ts`** mirroring `hunter.provider.ts`:
- `enabled(orgId)` → true if a `prospeo` connector key exists (env or `connector_credentials`)
- `find(input)` → POST `https://api.prospeo.io/email-finder` with `{ company, first_name, last_name, domain }`,
  return `{ emails: [{ value, status, source: 'prospeo' }] }`
- cost slot ~5 (paid waterfall tier, runs before/after Hunter)
- Add `prospeo` to the `connector_kind` enum (one migration line) so it stores like the others.
- **I build the provider + migration now.** Lights up when you paste the Prospeo key in Atlas Settings → Connectors.

### 4c. Smartlead (sending) — almost zero new code
Atlas's `SendingAccountService.sendVia` ALREADY branches `gmail` vs `smtp`, and the sequence engine
rotates across active mailboxes under daily caps. **Smartlead gives SMTP creds per mailbox**, so:
- **Send: nothing new.** Register each Smartlead mailbox as an `smtp` sending account via Atlas's
  existing `POST /api/v1/sending/smtp` (host/port/user/pass/fromEmail/fromName/dailyCap).
- I'll add a small **OutreachOS helper** to register Smartlead mailboxes in bulk from a pasted list,
  and the **Mailboxes tab** to see them (warmup status, cap, sent-today — all already in `sending_accounts`).
- **Reply detection is the ONE real gap:** Atlas's reply poller is Gmail-API-only. SMTP inboxes need either
  (a) Smartlead's reply **webhook** → a new Atlas `POST /webhooks/smartlead/reply` receiver (public, like the
  Apify webhook), or (b) IMAP polling. **I build the webhook receiver now**; it lights up when you set the
  webhook URL in Smartlead + provide the signing secret.

## 5. Mail Studio layout (the control surface)

```
/mail
├─ Action Board   (BUILT) urgency queue: handoff, negative, bounce, drafts-ready, prep-failed, stalled
├─ Inbox          (BUILT) threaded conversations, sentiment, one-click actions
├─ Outbox/Review  (NEW)   per lead: gap · offer · personalized draft · edit · approve · Send
└─ Mailboxes      (NEW)   sending accounts: type, warmup, daily cap, sent-today, rotation, health
```

### Outbox/Review row (the heart of it)
Per lead (those with a draft prepared OR an offer generated), one card showing:
- **Gap** — top opportunity + audit findings (from Atlas)
- **Offer** — name, scope, setup/monthly, proof anchor (from offer store) + "Regenerate offer" (asks me)
- **Draft** — subject + body, inline-editable; "AI" chip if I personalized it; "Re-personalize" (asks me)
- **Actions** — Edit · Approve · **Send** (→ `/api/atlas/approve` → Atlas sequence → Smartlead SMTP)
- Status pill: needs-offer / needs-draft / ready-to-send / sent

### Send flow
`Send` → `POST /api/atlas/approve {leadId}` (exists) → Atlas approves drafts + starts the sequence →
sends step 1 via the rotated Smartlead SMTP mailbox → schedules follow-ups → polls replies (Gmail) or
receives Smartlead webhook (SMTP) → reply sentiment → handoff → all surfaced back in Inbox + Action Board.

## 6. What I build now (no keys) vs what lights up on key

**Build now (this + next sessions):**
1. Offer data contract: `state/lead-offers.json` + `lib/db` getter + `scripts/write_lead_offer.mjs`
2. Mail Studio **Outbox/Review** tab (joins Atlas drafts/leads + offer store)
3. Mail Studio **Mailboxes** tab (reads Atlas `sending_accounts`)
4. Atlas **Prospeo provider** + `connector_kind` migration
5. Atlas **Smartlead reply webhook** receiver
6. OutreachOS Smartlead mailbox bulk-register helper
7. Adversarial review workflow on the whole thing

**Lights up when you provide:**
- Apify credit → live lead sourcing
- Prospeo key (Atlas Settings → Connectors) → email enrichment
- Smartlead SMTP creds (per mailbox) + reply webhook secret → sending + reply detection

## 7. Build phases (sequenced)
- **2a** Offer store + Outbox/Review tab (the control surface you asked for) — biggest visible piece
- **2b** Mailboxes tab + Smartlead mailbox register helper
- **2c** Prospeo provider + migration (Atlas)
- **2d** Smartlead reply webhook (Atlas)
- **2e** Adversarial review → fix → ship
- **2f** (later) Auto-reply rules engine — Phase 4 from the original plan

## 8. Open risks / notes
- **Smartlead reply detection** is the one architectural choice: webhook (recommended, real-time) vs IMAP poll.
  Webhook needs Atlas reachable from Smartlead (the spare-laptop must be internet-reachable → Tailscale Funnel
  or a tunnel). If the laptop isn't publicly reachable, fall back to IMAP polling (Atlas-initiated, no inbound).
- **Deliverability**: raw-SMTP cold sending needs warmup. Smartlead does warmup on its mailboxes; keep daily
  caps conservative (Atlas default 35/mailbox/day) and ramp.
- **Offer store is OutreachOS-domain** (pricing/tier logic lives here), deliberately not in Atlas — keeps Atlas
  as the pure sourcing+sending engine and OutreachOS as the strategy brain.
