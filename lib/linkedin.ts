// LinkedIn posting integration (server only).
//
// Publishes OUR OWN approved drafts to a personal profile via the current
// Posts API (POST /rest/posts). Identity comes from /v2/userinfo (the `sub`
// becomes the author URN). Nothing here posts as anyone else or scrapes.
//
// Secrets live in .secrets/ (gitignored), never in state/ or the repo:
//   .secrets/linkedin.json        { clientId, clientSecret, redirectUri }
//   .secrets/linkedin-token.json  { accessToken, expiresAt, authorUrn, ... }
//
// The whole thing stays dormant until .secrets/linkedin.json exists and a
// human completes the OAuth consent. Until then status.configured is false.

import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
const SECRETS_DIR = join(ROOT, ".secrets");
const CONFIG_FILE = join(SECRETS_DIR, "linkedin.json");
const TOKEN_FILE = join(SECRETS_DIR, "linkedin-token.json");

// Bump when LinkedIn sunsets a version. Format YYYYMM.
export const LINKEDIN_VERSION = "202606";
export const SCOPES = "openid profile w_member_social";

export type LinkedinConfig = { clientId: string; clientSecret: string; redirectUri: string };
export type LinkedinToken = {
  accessToken: string;
  expiresAt: number;
  refreshToken?: string;
  refreshExpiresAt?: number;
  scope?: string;
  authorUrn?: string;
  authorName?: string;
  connectedAt?: number;
};

export function loadConfig(): LinkedinConfig | null {
  try {
    const c = JSON.parse(readFileSync(CONFIG_FILE, "utf8"));
    if (!c.clientId || !c.clientSecret) return null;
    return { clientId: c.clientId, clientSecret: c.clientSecret, redirectUri: c.redirectUri || "http://localhost:3000/api/linkedin/callback" };
  } catch {
    return null;
  }
}

export function loadToken(): LinkedinToken | null {
  try {
    const t = JSON.parse(readFileSync(TOKEN_FILE, "utf8"));
    return t.accessToken ? t : null;
  } catch {
    return null;
  }
}

export function saveToken(t: LinkedinToken) {
  if (!existsSync(SECRETS_DIR)) mkdirSync(SECRETS_DIR, { recursive: true });
  writeFileSync(TOKEN_FILE, JSON.stringify(t, null, 2));
}

export type LinkedinStatus = {
  configured: boolean;
  connected: boolean;
  expired: boolean;
  authorName?: string;
  expiresAt?: number;
  scope?: string;
};

export function getStatus(): LinkedinStatus {
  const cfg = loadConfig();
  const tok = loadToken();
  const expired = tok ? Date.now() >= tok.expiresAt : false;
  return {
    configured: !!cfg,
    connected: !!tok && !expired,
    expired,
    authorName: tok?.authorName,
    expiresAt: tok?.expiresAt,
    scope: tok?.scope,
  };
}

export function buildAuthUrl(state: string): string | null {
  const cfg = loadConfig();
  if (!cfg) return null;
  const p = new URLSearchParams({
    response_type: "code",
    client_id: cfg.clientId,
    redirect_uri: cfg.redirectUri,
    state,
    scope: SCOPES,
  });
  return `https://www.linkedin.com/oauth/v2/authorization?${p.toString()}`;
}

export async function exchangeCode(code: string): Promise<LinkedinToken> {
  const cfg = loadConfig();
  if (!cfg) throw new Error("LinkedIn not configured");
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    redirect_uri: cfg.redirectUri,
    client_id: cfg.clientId,
    client_secret: cfg.clientSecret,
  });
  const res = await fetch("https://www.linkedin.com/oauth/v2/accessToken", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!res.ok) throw new Error(`token exchange failed: ${res.status} ${await res.text()}`);
  const j = await res.json();
  const token: LinkedinToken = {
    accessToken: j.access_token,
    expiresAt: Date.now() + (j.expires_in ?? 0) * 1000,
    refreshToken: j.refresh_token,
    refreshExpiresAt: j.refresh_token_expires_in ? Date.now() + j.refresh_token_expires_in * 1000 : undefined,
    scope: j.scope,
    connectedAt: Date.now(),
  };
  // Resolve identity so we have the author URN ready for posting.
  const id = await fetchIdentity(token.accessToken);
  token.authorUrn = id.urn;
  token.authorName = id.name;
  saveToken(token);
  return token;
}

export async function fetchIdentity(accessToken: string): Promise<{ urn: string; name: string; sub: string }> {
  const res = await fetch("https://api.linkedin.com/v2/userinfo", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error(`userinfo failed: ${res.status} ${await res.text()}`);
  const j = await res.json();
  return { urn: `urn:li:person:${j.sub}`, name: j.name ?? j.given_name ?? "you", sub: j.sub };
}

// LinkedIn Posts API "little text" reserved characters must be backslash-escaped
// in `commentary` or the call is rejected. The backslash itself is rendered away.
export function escapeCommentary(text: string): string {
  return text.replace(/([\\(){}\[\]<>@|~_*#])/g, "\\$1");
}

export type PublishResult = { ok: true; postUrn: string; postUrl: string } | { ok: false; error: string; status?: number };

export async function publishPost(text: string): Promise<PublishResult> {
  const tok = loadToken();
  if (!tok) return { ok: false, error: "not connected" };
  if (Date.now() >= tok.expiresAt) return { ok: false, error: "token expired, reconnect" };
  let authorUrn = tok.authorUrn;
  if (!authorUrn) {
    try {
      authorUrn = (await fetchIdentity(tok.accessToken)).urn;
    } catch (e) {
      return { ok: false, error: `identity lookup failed: ${(e as Error).message}` };
    }
  }

  const body = {
    author: authorUrn,
    commentary: escapeCommentary(text),
    visibility: "PUBLIC",
    distribution: { feedDistribution: "MAIN_FEED", targetEntities: [], thirdPartyDistributionChannels: [] },
    lifecycleState: "PUBLISHED",
    isReshareDisabledByAuthor: false,
  };

  const res = await fetch("https://api.linkedin.com/rest/posts", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${tok.accessToken}`,
      "Content-Type": "application/json",
      "X-Restli-Protocol-Version": "2.0.0",
      "LinkedIn-Version": LINKEDIN_VERSION,
    },
    body: JSON.stringify(body),
  });

  if (res.status !== 201 && !res.ok) {
    return { ok: false, error: await res.text(), status: res.status };
  }
  // The created post URN comes back in a response header.
  const postUrn = res.headers.get("x-restli-id") || res.headers.get("x-linkedin-id") || "";
  const activityId = postUrn.replace("urn:li:share:", "").replace("urn:li:ugcPost:", "");
  const postUrl = postUrn ? `https://www.linkedin.com/feed/update/${postUrn}/` : "https://www.linkedin.com/in/me/recent-activity/all/";
  return { ok: true, postUrn, postUrl: activityId ? postUrl : postUrl };
}
