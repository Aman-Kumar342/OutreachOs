# Atlas ↔ OutreachOS integration (loose coupling)

OutreachOS and **Atlas** stay two separate apps that meet only in a **shared
Supabase** project. Atlas (running 24/7 on a spare laptop) sources leads and
sends/sequences email; OutreachOS reads those leads and can *drive* Atlas
(search + bulk send) from its own UI.

```
 Atlas (spare laptop, always on)          OutreachOS (opened on demand)
   search · enrich · email · schedule   ── drives via REST ──►  Search / Send buttons
        │ writes leads/companies/contacts                       reads app_state.leads
        ▼                                                            ▲
        └──────────────  SHARED SUPABASE  ──[sync bridge]────────────┘
```

## What was built (in OutreachOS)

| Piece | File |
|---|---|
| Lead transform + read (shared core) | `lib/atlas/sync.mjs` |
| CLI sync (`npm run sync:atlas`) | `scripts/atlas_sync.mjs` |
| Atlas REST client (auth + calls) | `lib/atlas/client.ts` |
| Sync API route (UI button) | `app/api/atlas/sync/route.ts` |
| Search API route | `app/api/atlas/search/route.ts` |
| Bulk send API route | `app/api/atlas/send-all/route.ts` |
| Leads action bar (Search / Sync / Send to all) | `app/(app)/leads/AtlasActions.tsx` |
| `Lead.email` field | `lib/db/types.ts` |

## One-time setup

1. **Point both apps at the same Supabase.** In Atlas's `.env` and OutreachOS's
   `.env.local`, `NEXT_PUBLIC_SUPABASE_URL` + keys must match the same project.
   Atlas runs its Drizzle migrations to create its tables; OutreachOS keeps its
   `app_state` table. (No table-name overlap.)
2. **Add the Atlas vars to `.env.local`** — copy from `.env.atlas.example`:
   - `ATLAS_ORG_ID` — your Atlas org (leave blank for single-tenant Atlas).
   - `ATLAS_API_URL` — Atlas API base URL. **Network-dependent:**
     - same Wi-Fi/LAN → `http://<spare-laptop-LAN-IP>:4000`
     - tunnel (Tailscale recommended) → `http://<tailscale-name>:4000`
     - same machine → `http://localhost:4000`
   - `ATLAS_USER_EMAIL` / `ATLAS_USER_PASSWORD` — the Atlas login OutreachOS
     authenticates as (Atlas guards its API with a Supabase JWT).
3. **Connect a mailbox in Atlas** (Settings → Sending Accounts / Gmail). Atlas
   refuses to send without one.

## Daily flow

- **Search** — type a query in the Leads page → *Search Atlas*. Atlas discovers
  asynchronously and writes to Supabase.
- **Sync** — click *Sync from Atlas* (or `npm run sync:atlas`) to pull the new
  leads into the grid.
- **Send to all** — bulk-prepares drafts + approves + starts sequences in Atlas
  for the shown leads. Because Atlas generates drafts on a queue, the first
  click may send only the ready ones — click again shortly to catch the rest.

## Transform decisions (defaults in `lib/atlas/sync.mjs`)

- **Tier:** Atlas size band → OutreachOS segment — `A→T1, B→T2, C→T3, D→T4`.
- **Readiness:** from `priority_score` — `≥70 Hot, ≥40 Warm, else Cold`.
- **Confidence:** from `overall_score` — `≥70 high, ≥40 medium, else low`.

Adjust the maps at the top of `sync.mjs` to taste.

## Boundaries / notes

- **One-way, read-only on Atlas's data.** OutreachOS never writes Atlas's
  tables — only its own `app_state`. Sending happens in Atlas, not OutreachOS.
- **Swapping Atlas internals (e.g. NVIDIA→DeepSeek) does not affect this** — the
  contract is the Supabase table schema, not Atlas's AI provider. Only renaming
  Atlas's `leads`/`companies`/`contacts` columns would.
- **Send-to-all overrides Atlas's per-lead review gate** and sends from one
  mailbox — watch Gmail's ~500/day cap and spam risk on large batches.

## LinkedIn Studio — go-live runbook

The LinkedIn channel runs through the `linkedin-agent-cli` sidecar (a headed,
guardrail-paced browser). Activate it in this order — **the account-register
step is required**; without it every action no-ops with `no_active_account`:

1. **Install the sidecar** (one-time): `pip install linkedin-agent-cli && python -m playwright install chromium`.
2. **Start the session owner** (leave the terminal open): `node scripts/linkedin_session.mjs`
   — a real Chrome window opens. On Windows this uses `linkedin_session_owner.py`, which shims the
   Unix-only `signal.pause()` the package's `session open` would otherwise crash on.
3. **Sign in to LinkedIn _in that window_** — email + password, Google, or passkey — and clear any
   checkpoint there. **No password is stored anywhere**; cookies persist in the session profile, so
   you only do this when the cookie expires. _(Optional, for unattended auto-login only: set
   `LINKEDIN_USERNAME`/`LINKEDIN_PASSWORD` in `Atlas/.env` and run `linkedin-cli login --session atlas`.)_
4. **Verify health**: `node scripts/linkedin_doctor.mjs` → should report logged-in.
5. **Register the account** (the required step): LinkedIn Studio → **Accounts** →
   *Register this account* (or `POST /api/v1/linkedin/accounts`). This creates the
   `active` `linkedin_accounts` row — derived from `whoami` — that the guardrail,
   scout, and sequence all act from.
6. **Scout**: `node scripts/linkedin_scout.mjs "<niche>" --titles "CTO,VP Engineering"`
   → candidates flow into the shared qualifier/`/leads/qualified` pool.
7. **Outreach**: promote a Tier-A LinkedIn lead → the agent drafts + approves →
   the guardrail-paced sequence runs, visible in the Studio Dashboard.
