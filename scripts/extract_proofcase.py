#!/usr/bin/env python3
"""Emit a ProofCase JSON stub from a free-text scope/metrics blob.

Purpose
-------
Turning delivered work into a verified proof case is the highest-leverage thing
the agency can do, but it must never invent numbers. This helper takes a rough
text blob describing a piece of delivered work (scope, the pain it solved, the
result, the stack) and produces a ProofCase *stub* matching the shape in
``state/proof-library.json``.

The stub is intentionally conservative:
  - ``status`` is always ``"draft"``.
  - ``confidence`` is always ``"low"``.
  - Fields it cannot confidently extract are left as empty strings or empty
    lists for a human to fill in.

It does this so a person reviews and verifies every claim before the case is
promoted (draft -> needs-approval -> verified). It is a drafting aid, not an
auto-publisher.

Shape (mirrors lib/db/types.ts ProofCase + the Envelope fields)
---------------------------------------------------------------
    id, title, vertical, tier, pain, approach, quantifiedResult,
    architecture, tools[], dealSize, proofAssets[], status, sourceAgent,
    confidence, createdAt, updatedAt

This module is a library plus a CLI with no import-time side effects.
Per the build rules, do not execute it as part of any automated build step.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
STATE = ROOT / "state"
PROOF_LIBRARY = STATE / "proof-library.json"

SOURCE_AGENT = "proof-extractor"

# Valid buyer tiers per lib/db/types.ts BuyerTier.
VALID_TIERS = {"T1", "T2", "T3", "T4"}
DEFAULT_TIER = "T2"

# Loose vertical hints to pre-fill the vertical field. A human confirms it.
VERTICAL_HINTS = {
    "Insurance": ["insur", "claims", "underwrit", "ams360", "policy"],
    "Healthcare": ["health", "patient", "ehr", "clinic", "intake", "scheduling"],
    "Property management": ["hoa", "property", "tenant", "maintenance", "vendor dispatch"],
    "B2B SaaS": ["saas", "seed", "mvp", "founding engineer", "postgres", "production load"],
    "D2C ecommerce": ["d2c", "ecommerce", "klaviyo", "retention", "repeat-purchase", "shopify"],
}

# Result/metric cue words that flag the quantified-result sentence.
RESULT_CUES = re.compile(
    r"(\d+\s*%|reduc|cut|down|up\b|faster|recovered|saved|improv|increase|"
    r"p95|latency|response time|no-shows?|revenue|\$\s*\d)",
    re.IGNORECASE,
)

# Common tool names worth auto-detecting; a human adds the rest.
TOOL_HINTS = [
    "Claude", "Python", "Node", "Next.js", "Postgres", "Redis", "Twilio",
    "Klaviyo", "Triple Whale", "AMS360", "CI/CD", "OpenAI", "LangChain",
]


def slugify(text: str, fallback: str = "proof-case") -> str:
    """Make a kebab-case id fragment from a title. Empty -> ``fallback``."""
    slug = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return slug or fallback


def split_sentences(blob: str) -> list[str]:
    """Split a blob into trimmed sentence-ish fragments on . ; newlines."""
    parts = re.split(r"[.\n;]+", blob)
    return [p.strip() for p in parts if p.strip()]


def guess_vertical(blob: str) -> str:
    """Best-effort vertical from keyword hints. Empty string if unsure."""
    low = blob.lower()
    for vertical, hints in VERTICAL_HINTS.items():
        if any(h in low for h in hints):
            return vertical
    return ""


def detect_tools(blob: str) -> list[str]:
    """Return the subset of TOOL_HINTS mentioned in the blob, order-stable."""
    found = [t for t in TOOL_HINTS if t.lower() in blob.lower()]
    # Claude is the house default; surface it first if present, else leave list.
    return found


def first_result_sentence(sentences: list[str]) -> str:
    """Return the first sentence that reads like a quantified result."""
    for s in sentences:
        if RESULT_CUES.search(s):
            return s
    return ""


def build_stub(
    blob: str,
    *,
    title: str | None = None,
    vertical: str | None = None,
    tier: str | None = None,
    now: str | None = None,
    case_id: str | None = None,
) -> dict[str, Any]:
    """Build a draft ProofCase dict from a text blob plus optional overrides.

    Anything not confidently extractable is left empty for human review. The
    returned dict is JSON-serializable and matches the proof-library.json shape.
    """
    sentences = split_sentences(blob)
    resolved_title = (title or (sentences[0] if sentences else "")).strip()
    resolved_vertical = (vertical or guess_vertical(blob)).strip()

    resolved_tier = (tier or DEFAULT_TIER).strip().upper()
    if resolved_tier not in VALID_TIERS:
        resolved_tier = DEFAULT_TIER

    result_sentence = first_result_sentence(sentences)
    # Pain heuristic: a sentence mentioning a problem, that is not the result.
    pain = ""
    for s in sentences:
        if s == result_sentence:
            continue
        if re.search(r"(pain|problem|manual|slow|lost|drown|fail|overwhelm|stuck|bottleneck)", s, re.IGNORECASE):
            pain = s
            break

    stamp = now or "1970-01-01T00:00:00.000Z"
    resolved_id = case_id or f"proof-{slugify(resolved_title or resolved_vertical)}"

    return {
        "id": resolved_id,
        "title": resolved_title,
        "vertical": resolved_vertical,
        "tier": resolved_tier,
        "pain": pain,
        "approach": "",
        "quantifiedResult": result_sentence,
        "architecture": "",
        "tools": detect_tools(blob),
        "dealSize": "",
        "proofAssets": [],
        "status": "draft",
        "sourceAgent": SOURCE_AGENT,
        "confidence": "low",
        "createdAt": stamp,
        "updatedAt": stamp,
        "_review": (
            "DRAFT STUB. Verify every field before promoting. Fill approach, "
            "architecture, dealSize, proofAssets. Confirm vertical and tier. "
            "Numbers must be real and approved (publicClaims gate) before "
            "external use."
        ),
    }


def read_blob(args: argparse.Namespace) -> str:
    """Resolve the input blob from --text, --file, or stdin."""
    if args.text:
        return args.text
    if args.file:
        return Path(args.file).read_text(encoding="utf-8")
    data = sys.stdin.read()
    if not data.strip():
        raise SystemExit("No input. Provide --text, --file, or pipe text on stdin.")
    return data


def main(argv: list[str] | None = None) -> int:
    """CLI entry point. Prints a ProofCase stub as JSON to stdout.

    This never writes to state/proof-library.json. It only emits a stub for a
    human to review and paste in.
    """
    parser = argparse.ArgumentParser(description=__doc__)
    src = parser.add_mutually_exclusive_group()
    src.add_argument("--text", help="Scope/metrics blob passed inline.")
    src.add_argument("--file", help="Path to a file containing the blob.")
    parser.add_argument("--title", default=None, help="Override the extracted title.")
    parser.add_argument("--vertical", default=None, help="Override the guessed vertical.")
    parser.add_argument("--tier", default=None, help="Buyer tier T1..T4 (default T2).")
    parser.add_argument("--id", dest="case_id", default=None, help="Override the generated id.")
    parser.add_argument(
        "--now",
        default=None,
        help="ISO timestamp for createdAt/updatedAt. Defaults to a fixed epoch for reproducibility.",
    )
    args = parser.parse_args(argv)

    blob = read_blob(args)
    stub = build_stub(
        blob,
        title=args.title,
        vertical=args.vertical,
        tier=args.tier,
        now=args.now,
        case_id=args.case_id,
    )
    json.dump(stub, sys.stdout, indent=2, ensure_ascii=False)
    sys.stdout.write("\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
