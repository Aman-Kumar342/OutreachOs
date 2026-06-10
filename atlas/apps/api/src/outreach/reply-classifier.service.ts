import { Injectable } from "@nestjs/common";

export interface ReplyClassification {
  sentiment: "positive" | "negative" | "neutral" | "auto_reply";
  summary: string;
}

/**
 * Reply intent. **No LLM** — DeepSeek/NVIDIA removed (Claude Code is the brain). Every inbound reply
 * is recorded as NEUTRAL so it surfaces in Mail Studio for the operator to triage (ask Claude Code to
 * read + classify + route the inbox on demand). We keep ONE mechanical check: out-of-office /
 * autoresponder detection by keyword, so an OOO doesn't falsely stop a live sequence. Real
 * positive/negative sentiment is intentionally left to Claude Code, not auto-classified.
 */
@Injectable()
export class ReplyClassifierService {
  private static readonly AUTO_REPLY = /\b(out[- ]of[- ]office|automatic reply|auto[- ]?responder|on vacation|away from (my )?(desk|office|email)|will be back|currently (away|out of (the )?office)|maternity|paternity leave)\b/i;

  async classify(_orgId: string | undefined, subject: string, body: string): Promise<ReplyClassification> {
    if (ReplyClassifierService.AUTO_REPLY.test(`${subject}\n${body || ""}`)) {
      return { sentiment: "auto_reply", summary: "Auto-reply / out-of-office (mechanical match)" };
    }
    // Everything else stays neutral — Claude Code triages the inbox on demand. (Bounces are detected
    // separately by the heuristic in bounce.ts.)
    return { sentiment: "neutral", summary: "" };
  }
}
