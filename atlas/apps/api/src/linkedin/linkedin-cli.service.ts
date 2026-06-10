import { Injectable, Logger } from "@nestjs/common";
import { spawn } from "node:child_process";

/**
 * Bridge to the MIT `linkedin-agent-cli` Python sidecar — Atlas (Node) shells out
 * to its verbs and parses the `--json` contract (one dict on stdout; `error: <type>:
 * <msg>` + non-zero exit on stderr). Self-hosted LinkedIn mechanics; no SaaS, drives
 * the operator's own account on this machine.
 *
 * Lifecycle: a long-lived `session open --session <name>` process OWNS the stealth
 * browser (started by the operator so they can watch it + clear LinkedIn checkpoints);
 * every verb here is a short subprocess that connects to that bound session. The
 * service no-ops with a clear status when the sidecar isn't installed or creds are
 * missing — so it's build-ready before setup.
 */
@Injectable()
export class LinkedinCliService {
  private readonly logger = new Logger(LinkedinCliService.name);

  // The executable, VERBATIM (a path may contain spaces). Leading args (e.g. for "python -m
  // linkedin_cli.cli", set bin=python + args="-m linkedin_cli.cli") go in LINKEDIN_CLI_ARGS.
  private readonly bin = (process.env.LINKEDIN_CLI_BIN || "linkedin-cli").trim();
  private readonly binArgs = (process.env.LINKEDIN_CLI_ARGS || "").trim().split(/\s+/).filter(Boolean);
  private readonly session = process.env.LINKEDIN_CLI_SESSION || "atlas";
  private readonly username = process.env.LINKEDIN_USERNAME || "";
  private readonly password = process.env.LINKEDIN_PASSWORD || "";

  /** Stable error `type` values the CLI emits on stderr (mirrors its exceptions.py). */
  static readonly ERROR_TYPES = [
    "checkpoint_challenge", "authentication", "profile_inaccessible", "skip_profile", "connection_limit",
  ] as const;

  configured(): { ok: boolean; missing: string[] } {
    const missing: string[] = [];
    if (!this.username) missing.push("LINKEDIN_USERNAME");
    if (!this.password) missing.push("LINKEDIN_PASSWORD");
    return { ok: missing.length === 0, missing };
  }

  /** Verify the sidecar is installed + creds present. Never throws. */
  async doctor(): Promise<{ ok: boolean; cliInstalled: boolean; creds: boolean; session: string; message: string }> {
    const creds = this.configured().ok;
    let cliInstalled = false;
    try {
      const r = await this.spawnRaw(["--help"], {}, 20_000);
      cliInstalled = r.code === 0 || /usage:/i.test(r.stdout + r.stderr);
    } catch {
      cliInstalled = false;
    }
    const parts: string[] = [];
    if (!cliInstalled) parts.push("sidecar not found — `pip install linkedin-agent-cli && python -m playwright install chromium`");
    else if (creds) parts.push("ready — start the session owner (`node scripts/linkedin_session.mjs`); automated login enabled");
    else parts.push("ready — start the session owner (`node scripts/linkedin_session.mjs`) and log in IN the browser; no password needed (set LINKEDIN_USERNAME/PASSWORD only for unattended login)");
    // ok = the sidecar is usable; whether the session is logged in is reported separately via whoami.
    // creds are OPTIONAL (manual/SSO login needs none) — they only enable the automated login verb.
    return { ok: cliInstalled, cliInstalled, creds, session: this.session, message: parts.join("; ") };
  }

  /**
   * Run a fully-formed verb arg list and parse the JSON result or structured error. Positional
   * (data-derived) args MUST come after a "--" end-of-options separator so a value starting with
   * "-" can never be parsed as a flag (argv injection). The wrappers build that ordering.
   */
  async runVerb<T = any>(args: string[], timeoutMs = 60_000): Promise<VerbResult<T>> {
    // No creds gate: the sidecar authenticates off the bound browser SESSION (cookies), so a session
    // you logged into manually (email, SSO, passkey) needs no LINKEDIN_USERNAME/PASSWORD. Env creds are
    // used only by the `login` verb to auto-fill the form; if absent AND not logged in, the CLI raises a
    // clear `authentication` error (which we surface), rather than us pre-blocking a working session.
    let raw: RawResult;
    try {
      raw = await this.spawnRaw(args, {
        LINKEDIN_USERNAME: this.username,
        LINKEDIN_PASSWORD: this.password,
        LINKEDIN_CLI_SESSION: this.session,
      }, timeoutMs);
    } catch (e) {
      return { ok: false, errorType: "spawn_failed", message: redact((e as Error).message, this.password) };
    }
    if (raw.code === 0) {
      const line = lastJsonLine(raw.stdout);
      if (line === null) return { ok: false, errorType: "bad_output", message: "no JSON on stdout" };
      try {
        return { ok: true, data: JSON.parse(line) as T };
      } catch {
        return { ok: false, errorType: "bad_output", message: "unparseable JSON on stdout" };
      }
    }
    const err = parseStderrError(raw.stderr);
    return { ok: false, errorType: err.type, message: redact(err.message, this.password) };
  }

  /** Global flags first (so they're never swallowed by --), then the end-of-options separator. */
  private base(verb: string, ...flags: string[]): string[] {
    return [verb, "--json", "--session", this.session, ...flags];
  }

  // ---- typed verb wrappers (L0/L1 surface) ---------------------------------

  whoami() {
    return this.runVerb<{ self: SelfProfile }>(this.base("whoami"), 20_000);
  }

  /** Login can stall on a LinkedIn checkpoint a human resolves in the live browser. */
  login(timeoutMs = 180_000) {
    return this.runVerb<{ account: string; self: SelfProfile }>(this.base("login"), timeoutMs);
  }

  search(keywords: string, opts: { network?: "first" | "second" | "third"; page?: number } = {}) {
    const flags: string[] = [];
    if (opts.network) flags.push("--network", opts.network);
    if (opts.page && opts.page > 1) flags.push("--page", String(opts.page));
    return this.runVerb<SearchResult>([...this.base("search", ...flags), "--", keywords], 90_000);
  }

  profile(handle: string) {
    return this.runVerb<ProfileResult>([...this.base("profile"), "--", handle], 60_000);
  }

  // ---- L3 write/read verbs (connect / status / message / thread) -----------

  connect(handle: string) {
    return this.runVerb<StatusResult>([...this.base("connect"), "--", handle], 60_000);
  }
  status(handle: string) {
    return this.runVerb<StatusResult>([...this.base("status"), "--", handle], 45_000);
  }
  message(handle: string, text: string) {
    // Collapse newlines to spaces: in LinkedIn's composer a bare Enter SENDS, so the sidecar's
    // char-by-char typing would fire a multi-line draft as fragmented partial messages. Single-line
    // is the safe contract until the sidecar emits Shift+Enter for soft breaks.
    const single = text.replace(/\s*\r?\n\s*/g, "  ").trim();
    // --text=<value> binds the (dash-leading) message to the flag; the handle goes after --.
    return this.runVerb<MessageResult>([...this.base("message"), `--text=${single}`, "--", handle], 60_000);
  }
  thread(handle: string) {
    return this.runVerb<ThreadResult>([...this.base("thread"), "--", handle], 60_000);
  }

  /** Best-effort: confirm the session is logged in, attempting login once if not. */
  async ensureLoggedIn(opts: { loginTimeoutMs?: number } = {}): Promise<{ ready: boolean; self?: SelfProfile; reason?: string }> {
    const who = await this.whoami();
    if (who.ok) return { ready: true, self: who.data.self };
    // whoami failed — try a login. Short timeout on the automated path: if the session owner isn't
    // running, fail fast rather than block the request to the 3-minute interactive ceiling.
    const login = await this.login(opts.loginTimeoutMs ?? 25_000);
    if (login.ok) return { ready: true, self: login.data.self };
    // The CLI emits `error: usage: no open session ...` (the most common failure: the session owner
    // isn't running / wrong --session name) — map it to the actionable reason, not the raw token.
    const noSession = ["spawn_failed", "timeout", "usage"].includes(login.errorType);
    return { ready: false, reason: noSession ? "session_owner_not_running" : (login.errorType ?? login.message) };
  }

  // ---- raw spawn -----------------------------------------------------------

  // There is exactly ONE bound browser session — every verb drives the same page. Serialize ALL
  // spawns process-wide so two concurrent verbs can't interleave navigation (wrong-recipient send
  // / mis-read status). Each call waits for the previous to finish, regardless of its outcome.
  private chain: Promise<unknown> = Promise.resolve();

  private spawnRaw(args: string[], extraEnv: Record<string, string>, timeoutMs: number): Promise<RawResult> {
    const exec = () => new Promise<RawResult>((resolve, reject) => {
      const child = spawn(this.bin, [...this.binArgs, ...args], {
        // Force UTF-8 Python I/O: Windows defaults stdout to cp1252, which crashes the CLI mid-write on
        // any non-Latin1 char in LinkedIn data (accented names, emoji, smart quotes). The bridge decodes
        // stdout as UTF-8, so the subprocess MUST emit UTF-8. extraEnv still wins if a caller overrides.
        env: { ...process.env, PYTHONUTF8: "1", PYTHONIOENCODING: "utf-8", ...extraEnv },
        windowsHide: true,
        shell: false,
      });
      child.stdout.setEncoding("utf8");
      child.stderr.setEncoding("utf8");
      let stdout = "", stderr = "";
      const timer = setTimeout(() => { child.kill("SIGKILL"); reject(new Error(`timeout after ${timeoutMs}ms`)); }, timeoutMs);
      child.stdout.on("data", (d) => { stdout += d.toString(); });
      child.stderr.on("data", (d) => { stderr += d.toString(); });
      child.on("error", (e) => { clearTimeout(timer); reject(e); });
      child.on("close", (code) => { clearTimeout(timer); resolve({ code: code ?? -1, stdout, stderr }); });
    });
    const run = this.chain.then(exec, exec);
    this.chain = run.then(() => undefined, () => undefined); // keep the chain alive past failures
    return run;
  }
}

// ---- types ------------------------------------------------------------------

export type VerbResult<T> = { ok: true; data: T } | { ok: false; errorType: string; message: string };
type RawResult = { code: number; stdout: string; stderr: string };
export type SelfProfile = { public_identifier: string; urn: string; full_name: string };
export type SearchProfile = { public_identifier: string; url: string };
export type SearchResult = { query: string; page: number; network?: string[]; profiles: SearchProfile[] };
export type ProfileResult = {
  url: string; urn: string; public_identifier: string; full_name: string;
  headline?: string; summary?: string; location_name?: string;
  positions?: Array<{ title?: string; company_name?: string }>;
  educations?: Array<Record<string, unknown>>;
  connection_degree?: string;
};
export type StatusResult = { public_identifier: string; state: "Connected" | "Pending" | "Qualified" };
export type MessageResult = { public_identifier: string; sent: boolean };
// messages is null (not []) for a no-conversation thread — consumers must coalesce (`messages ?? []`).
export type ThreadResult = { public_identifier: string; messages: Array<{ sender?: string; text?: string; timestamp?: string }> | null };

/** Last non-empty line of stdout that parses as a JSON object (logs may precede it). */
function lastJsonLine(stdout: string): string | null {
  const lines = stdout.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  for (let i = lines.length - 1; i >= 0; i--) {
    const l = lines[i]!;
    if (l.startsWith("{") || l.startsWith("[")) return l;
  }
  return null;
}

/** Parse the CLI's `error: <type>: <message>` stderr contract (type may have digits/hyphens). */
function parseStderrError(stderr: string): { type: string; message: string } {
  const line = stderr.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).reverse()
    .find((l) => l.toLowerCase().startsWith("error:"));
  if (line) {
    const m = /^error:\s*([a-z0-9_-]+)\s*:\s*(.*)$/i.exec(line);
    if (m) return { type: m[1]!.toLowerCase(), message: m[2]! };
    return { type: "error", message: line.slice(6).trim() };
  }
  return { type: "unknown", message: (stderr.trim().split(/\r?\n/).pop() || "verb failed").slice(0, 300) };
}

/** Strip a secret from any message before it's logged or returned (defense-in-depth). */
function redact(message: string, secret: string): string {
  if (secret && message.includes(secret)) return message.split(secret).join("***");
  return message.slice(0, 400);
}
