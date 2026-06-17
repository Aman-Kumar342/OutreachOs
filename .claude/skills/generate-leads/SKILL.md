---
name: generate-leads
description: The full cold-outreach pipeline for a niche, run end-to-end by Claude Code itself — find → enrich → score/filter → website-gap → offer → cold-email draft → persist into Mail Studio. Claude Code is the ENTIRE brain; there is NO DeepSeek/NVIDIA/LLM-in-Atlas. Use when the user says "generate leads in <niche>", "find me leads for X", "fill my outbox", "do the cold-outreach pipeline", or asks you to enrich/score/draft cold email at scale.
---

# Generate Leads — Claude Code is the brain

When the user says **"generate leads in `<niche>`"**, YOU run this whole pipeline. **Atlas is dumb infrastructure** — it only sources raw candidates (Apify/free scouts), stores data in Supabase, sends mail (SMTP/IMAP), and polls replies. **Every judgment — scoring, filtering, website-gap analysis, offers, and the email copy — is yours.** Atlas's old AI graphs (DeepSeek) are dormant; **never** trigger them (no `/prepare`, no `/discover/analyze` "auto-draft/auto-score" paths).

**Prereqs:** run from `D:\Work\Outreachos\OutreachOs`; Atlas up (`node ..\Atlas\start-atlas.mjs`); dev server up (`npm run dev`); `.env.local` filled (see `.env.example`).

---

## The pipeline — 7 stages

### 1 · Source (mechanical)
Fill the shared candidate pool for the niche:
```
node --env-file=.env.local scripts/atlas_scout.mjs "<niche>"          # free: GitHub/HN/YC/Product Hunt/funding RSS
node --env-file=.env.local scripts/atlas_scout_apollo.mjs "<niche>"   # paid: Apollo ICP buyers via Apify (optional)
```

### 2 · Pull the candidates
```
node --env-file=.env.local scripts/atlas_candidates.mjs   # dumps app_state['lead-candidates'] + a summary
```

### 3 · Score + filter — YOUR judgment (the qualifier)
Run the multi-agent qualifier over those candidates. It tiers them **A / B / C** (B = "review-maybe" — never auto-drop a decent client) and writes `state/lead-tiers.json` + `app_state['lead-tiers']`.
- Invoke the **`leadgen-qualify`** workflow via the Workflow tool with `scriptPath: ".claude/workflows/leadgen-qualify.js"`, passing the candidates as `args` (NOT by name — name uses a stale cached snapshot).
- It calls `scripts/write_lead_tiers.mjs` to persist the tiers. Focus on the **A and B** tiers.

### 4 · Persist — promote A/B leads into the `leads` table (so they DON'T vanish)
> ⚠️ The candidate pool (`app_state['lead-candidates']`) is **replaced per niche**. The `leads` table is the permanent home and is what Mail Studio reads. **Promote before drafting.**

Promote each A/B candidate → creates a company + lead and returns its `leadId`:
```
# POST to the local proxy (dev server) — same path the /leads/qualified "Promote" button uses:
#   POST http://localhost:3000/api/atlas/promote   body: { "candidates": [ <promote-payload>, ... ] }
```
The promote payload mirrors a tier entry (candidateId, name, domain, tier, sources, meta, …). Capture each returned `leadId`. (Or have the user click **Promote** on **Leads → Qualified**.) The promoted leads are now permanent and appear in **Mail Studio**.

### 5 · Website-gap analysis — YOUR judgment
For each promoted lead, **WebFetch the company website** and diagnose the concrete gap(s): no clear offer, weak positioning, slow/dated site, missing social proof, no lead capture, thin content, etc. Write a one-line `gapSummary` — this is what your offer + email will hook on. (No separate store; it rides on the offer in stage 6.)

### 6 · Offers — YOUR judgment
Write a per-lead offer that solves the gap, anchored to the tier band and grounded in the proof library:
```
node --env-file=.env.local scripts/write_lead_offer.mjs '<offer | array>'
# each: { leadId, name, tier, scope, setup, monthly, proofRef, pitch, gapSummary }
```

### 7 · Cold-email drafts — YOUR judgment
Write the opener (+ optional follow-ups) for each lead, grounded in their signal + the gap + the offer. Keep it short, specific, human. Use the drafting guide in `.claude/phase2/`.
```
node --env-file=.env.local scripts/write_lead_draft.mjs '<draft | array>'
# each: { leadId, subject, body }  OR  { leadId, steps: [ {step, subject, body}, ... ] }
```

---

## Result — everything lives in Mail Studio
The persistent **leads**, their **offers**, and their **drafts** now show in **Mail Studio → Outbox**, send-ready: each row is `gap → offer → draft → Approve & send`. The leads list is permanent (the `leads` table) and survives across niches. Sending, mailbox rotation, guardrails, and reply polling are Atlas's job from here.

## Hard rules
- **No DeepSeek / NVIDIA / Atlas AI graphs — ever.** You produce the scores, gaps, offers, and email copy. Atlas only sources, stores, sends, and polls.
- **Promote (stage 4) before drafting (stage 7)** — a draft needs a real `leadId` from the `leads` table.
- **Quality > volume.** Tier B is "review," not "discard" — never auto-drop a decent prospect.
- **Reply triage is on-demand (no auto-AI):** inbound replies land as **neutral** in Mail Studio. When the user says "triage the inbox," YOU read the replies, classify (positive/negative/neutral), and route them (handoff / suppress / continue) via the Mail Studio actions. Out-of-office is auto-detected mechanically so it won't false-stop a sequence.

## To send
Add at least one mailbox first (Mail Studio → **Mailboxes** → Gmail or SMTP/IMAP creds — verified + encrypted in the DB, never an env var). Then approve drafts in the Outbox; Atlas's sequence engine sends them, guardrail-paced, and surfaces replies back in the Dashboard's Action Board.
