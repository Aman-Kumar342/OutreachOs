# 11 — Security Architecture

## 1. Tenancy Isolation (the foundation)

- **Postgres RLS on every tenant table**, keyed on `organization_id` via
  `organization_members` ↔ `auth.uid()` (see Database Design §14).
- Web tier queries run as the **authenticated user** → RLS enforced by Postgres.
- Worker tier uses the **service role** but every query is explicitly scoped by
  `organization_id`, and runs set `request.org_id` for defense-in-depth (a
  belt-and-suspenders policy can validate it).
- No cross-org foreign keys; all child rows carry their own `organization_id`.

## 2. AuthN / AuthZ

- **Supabase Auth** (email/password + OAuth providers + magic links). JWT carries
  `sub` (user) → org membership resolved server-side.
- **Roles:** owner > admin > member > viewer, enforced both in RLS policies (for
  sensitive tables) and in API route guards (see API Design §5).
- **API keys** (for programmatic access) are org-scoped, hashed at rest, with
  granular scopes; revocable.
- Session cookies: `HttpOnly`, `Secure`, `SameSite=Lax`; short-lived access +
  rotating refresh tokens.

## 3. Secrets & Credentials

- Connector secrets (Apify/Apollo/Claude keys, OAuth refresh tokens) stored in
  `connector_credentials.encrypted_secret` as **AES-256-GCM** ciphertext.
- Encryption key from a managed KMS / Vercel+Supabase env secret, **never** in DB
  or client bundles. Per-org data key derivation (envelope encryption) for
  rotation.
- Secrets are **never** returned to the client — only status/metadata. Decryption
  happens worker-side at call time.
- OAuth tokens auto-refresh; on refresh failure the connector is marked
  `needs_reauth` and surfaced in Settings.

## 4. Input & Output Safety

- **Zod validation** on every API input and every external dataset item.
- **Agent output** is JSON-schema-constrained (no executing model text); outputs
  are treated as data, never as code or SQL.
- **Prompt-injection mitigation:** scraped web/social content is wrapped as
  untrusted data with explicit delimiters; agents are instructed to treat it as
  content to analyze, not instructions to follow. Tool access in agents is
  whitelisted (no arbitrary fetch/exec).
- **SSRF protection:** website-analysis fetches go through an allowlist/denylist
  (block internal IP ranges, metadata endpoints); crawling delegated to Apify
  where possible.

## 5. Outreach Compliance (legal surface)

- **Suppression list** per org (unsubscribed / do-not-contact); enforced before
  any send.
- **CAN-SPAM / CASL / UK PECR / GDPR e-privacy:** outreach emails include sender
  identity + unsubscribe affordance; honor opt-outs immediately.
- **Region awareness:** companies/contacts tagged with country/region; outreach
  templates and consent handling adapt (e.g. stricter EU/UK).
- Rate-limited sending per connected inbox to protect deliverability + comply
  with provider ToS.

## 6. Data Protection & Privacy

- **GDPR/CCPA:** data-subject delete/export at the contact level (`deleted_at` +
  hard-purge job); processing records via `activities`/`connector_logs`.
- **PII minimization:** only business-contact data; no special-category data.
- **Encryption in transit** (TLS everywhere) and **at rest** (Supabase managed +
  app-level for secrets).
- **Data retention** policies per org (auto-archive/purge stale leads).
- **Right to be forgotten:** purge cascade across leads/contacts/emails/activities.

## 7. Webhooks

- Apify/Gmail/Stripe webhooks verify **HMAC signatures**; reject unsigned.
- Idempotent processing keyed on provider event id.
- Webhook endpoints are unauthenticated-by-user but signature-gated + rate-limited.

## 8. Application Security Controls

- Security headers (CSP, HSTS, X-Frame-Options, Referrer-Policy) via Next config.
- CSRF protection on mutations (SameSite + token for non-idempotent server actions).
- Rate limiting per org/IP on auth + heavy endpoints.
- Dependency scanning + `pnpm audit` in CI; Dependabot.
- **Sentry** with PII scrubbing (no secrets/tokens in breadcrumbs).
- Least-privilege service accounts (Apify token scoped, Google OAuth minimal scopes).

## 9. Auditability

- `activities` (business events), `connector_logs` (external calls), `agent_runs`
  (AI calls) form an immutable-ish audit trail per org.
- Admin actions (role changes, credential updates, deletions) logged with actor.
- SOC2-readiness: access logs, change logs, encryption, RBAC, retention — designed
  in from day one.

## 10. Threat Model (top risks → mitigations)

| Threat | Mitigation |
|--------|-----------|
| Cross-tenant data leak | RLS + explicit org scoping + tests asserting isolation |
| Leaked API keys | Envelope encryption, KMS, never client-side, rotation |
| Prompt injection via scraped content | Untrusted-data framing, whitelisted tools, output schema |
| Runaway cost (Apify/Claude) | Budget caps + usage_ledger guard + pause/alert |
| Email deliverability/legal | Suppression, unsubscribe, rate limits, region rules |
| SSRF via website analysis | IP allowlist/denylist, Apify-mediated crawl |
| Webhook spoofing | HMAC signature verification + idempotency |
| Privilege escalation | Role checks in RLS + API; admin-only sensitive tables |
