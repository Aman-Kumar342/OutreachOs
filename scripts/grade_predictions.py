#!/usr/bin/env python3
"""Grade intel-report predictions against actual outcomes and propose source-weight deltas.

This is a deterministic, side-effect-light learning loop for Outreach OS.

What it does
------------
1. Reads predictions from ``state/intel-reports.json`` (the ``current.predictions``
   list plus any closed entries already living in the learning log).
2. Reads deal closes from ``state/deals.json`` (Won/Lost stages) to ground a
   subset of predictions in observed revenue outcomes.
3. Reads the existing ``state/learning-log.json`` so prior grading is preserved
   and only re-graded where new actuals exist.
4. For every prediction that has both a predicted value and an observed actual,
   computes an accuracy score (0..100) and a per-source weight delta.
5. Aggregates deltas per source. It only proposes a weight change for a source
   when a minimum sample size is met (``MIN_SAMPLE_SIZE``, default 3). Below the
   floor, the source weight is left unchanged and a note records why.
6. Writes the regraded ``state/learning-log.json`` in place (same shape the
   validator and UI expect), and writes a *suggested* source-weights file to
   ``state/source-weights.suggested.json``. It never overwrites
   ``state/source-weights.json`` directly: a human reviews and applies.

Design rules honored
---------------------
- Pure/deterministic: given the same input state, output is identical. No clock
  reads beyond an explicit ``--now`` override (defaults to the newest timestamp
  found in state, so reruns are stable).
- The learning-log shape stays compatible with scripts/validate_state.py:
  every entry keeps id/prediction/accuracy/source/sourceAgent/createdAt/updatedAt,
  and any entry carrying ``recommendedUpdates`` also carries ``sampleSize`` so the
  experiment gate is satisfied.
- Source weights in the suggestion file are clamped to 0..100.

This module is a library plus a CLI. Importing it has no side effects.
Run it explicitly to produce files. Per the build rules, do not execute it as
part of any automated build step.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path
from typing import Any, Iterable

# --------------------------------------------------------------------------- #
# Paths and tunables
# --------------------------------------------------------------------------- #

ROOT = Path(__file__).resolve().parent.parent
STATE = ROOT / "state"

INTEL_REPORTS = STATE / "intel-reports.json"
DEALS = STATE / "deals.json"
LEARNING_LOG = STATE / "learning-log.json"
SOURCE_WEIGHTS = STATE / "source-weights.json"
SOURCE_WEIGHTS_SUGGESTED = STATE / "source-weights.suggested.json"

SOURCE_AGENT = "learning-loop"

# Minimum graded samples per source before we trust a weight change.
MIN_SAMPLE_SIZE = 3

# How accuracy maps to a weight nudge. A graded prediction that lands above the
# neutral band pushes its source up, below it pushes the source down. The
# magnitude is bounded so a single noisy sample cannot swing a weight hard.
ACCURACY_NEUTRAL = 70          # accuracy at which a sample contributes 0 delta
MAX_DELTA_PER_SAMPLE = 10      # clamp for one sample's contribution
MAX_AGGREGATE_DELTA = 15       # clamp for the per-source aggregate suggestion

WEIGHT_MIN = 0
WEIGHT_MAX = 100

WON_STAGES = {"won", "closed won", "closed-won"}
LOST_STAGES = {"lost", "closed lost", "closed-lost"}


# --------------------------------------------------------------------------- #
# IO helpers
# --------------------------------------------------------------------------- #

def load_json(path: Path, default: Any = None) -> Any:
    """Load JSON from ``path``; return ``default`` if the file is absent.

    Raises on malformed JSON so a corrupt state file fails loudly rather than
    silently producing wrong grades.
    """
    if not path.exists():
        return default
    with path.open("r", encoding="utf-8") as fh:
        return json.load(fh)


def write_json(path: Path, data: Any) -> None:
    """Write ``data`` as pretty JSON with a trailing newline (stable diffs)."""
    with path.open("w", encoding="utf-8") as fh:
        json.dump(data, fh, indent=2, ensure_ascii=False)
        fh.write("\n")


# --------------------------------------------------------------------------- #
# Parsing predicted / actual values
# --------------------------------------------------------------------------- #

_NUM_RE = re.compile(r"[-+]?\d+(?:\.\d+)?")


def parse_signed_number(text: str | float | int | None) -> float | None:
    """Extract a signed numeric magnitude from a free-text claim.

    Handles forms like ``"+27%"``, ``"-38%"``, ``"↑ 27%"``, ``"down 12"``,
    ``"$13000"`` and bare numbers. Returns ``None`` when nothing numeric is
    present so the caller can skip ungradable predictions.

    The direction glyphs and words are normalized to a sign:
      - ``↑`` / ``"up"`` / leading ``+`` imply positive
      - ``↓`` / ``"down"`` / leading ``-`` imply negative
    """
    if text is None:
        return None
    if isinstance(text, (int, float)):
        return float(text)

    s = str(text).strip()
    if not s:
        return None

    # Determine an explicit direction word/glyph if the number itself is unsigned.
    lower = s.lower()
    direction = 1.0
    if "↓" in s or re.search(r"\b(down|falls?|fell|drop|decline|cooling|cooled)\b", lower):
        direction = -1.0
    elif "↑" in s or re.search(r"\b(up|rise|rises?|grew|grows?|climb)\b", lower):
        direction = 1.0

    m = _NUM_RE.search(s)
    if not m:
        return None
    value = float(m.group(0))

    # If the number already carried its own sign, respect it. Otherwise apply
    # the direction inferred from words/glyphs.
    if m.group(0).lstrip().startswith(("+", "-")):
        return value
    return abs(value) * direction


def accuracy_from_pair(predicted: float, actual: float) -> int:
    """Score how close a prediction was to the actual, on a 0..100 scale.

    Uses a symmetric relative error so that ``+27%`` vs ``+22%`` scores high and
    ``+14%`` vs ``+6%`` scores low, matching the spirit of the seeded log.
    A perfect match is 100. A miss as large as the magnitude itself is 0.
    """
    denom = max(abs(predicted), abs(actual), 1e-9)
    rel_err = abs(predicted - actual) / denom
    score = round((1.0 - rel_err) * 100)
    return int(max(0, min(100, score)))


def clamp(value: float, low: float, high: float) -> float:
    """Clamp ``value`` into the inclusive ``[low, high]`` range."""
    return max(low, min(high, value))


def sample_weight_delta(accuracy: int) -> float:
    """Map one graded sample's accuracy to a bounded weight nudge.

    Accuracy at ``ACCURACY_NEUTRAL`` contributes 0. Above it the source is
    rewarded, below it the source is penalized. Linear, then clamped so a single
    sample cannot dominate.
    """
    raw = (accuracy - ACCURACY_NEUTRAL) / (100 - ACCURACY_NEUTRAL) * MAX_DELTA_PER_SAMPLE
    return clamp(raw, -MAX_DELTA_PER_SAMPLE, MAX_DELTA_PER_SAMPLE)


# --------------------------------------------------------------------------- #
# Outcome grounding from deals
# --------------------------------------------------------------------------- #

def summarize_deal_closes(deals: Iterable[dict]) -> dict[str, Any]:
    """Roll up deal stages into an observed-outcome summary.

    Returned dict reports won/lost counts and total won value, which the grader
    surfaces in the log as the evidentiary basis for any demand-related claim.
    This keeps the loop honest: predictions are graded against numbers, and
    those numbers are anchored to real closes where possible.
    """
    won = 0
    lost = 0
    won_value = 0.0
    for d in deals:
        stage = str(d.get("stage", "")).strip().lower()
        if stage in WON_STAGES:
            won += 1
            won_value += float(d.get("value", 0) or 0)
        elif stage in LOST_STAGES:
            lost += 1
    decided = won + lost
    win_rate = round(won / decided * 100) if decided else None
    return {
        "won": won,
        "lost": lost,
        "decided": decided,
        "wonValue": won_value,
        "winRate": win_rate,
    }


# --------------------------------------------------------------------------- #
# Core grading
# --------------------------------------------------------------------------- #

def index_existing_log(log: dict) -> dict[str, dict]:
    """Index existing learning entries by their prediction text for reuse.

    The prediction text is the natural key linking an intel prediction to a
    previously graded learning entry. Falls back to id when text is missing.
    """
    out: dict[str, dict] = {}
    for entry in log.get("learning", []):
        key = entry.get("prediction") or entry.get("id")
        if key:
            out[str(key)] = entry
    return out


def latest_timestamp(*collections: Iterable[dict]) -> str:
    """Return the newest updatedAt/createdAt found across collections.

    Used as a deterministic 'now' so reruns over unchanged state produce
    identical timestamps. Falls back to a fixed epoch string when nothing is
    present, keeping output reproducible.
    """
    newest = ""
    for coll in collections:
        for item in coll:
            for field in ("updatedAt", "createdAt"):
                ts = item.get(field)
                if isinstance(ts, str) and ts > newest:
                    newest = ts
    return newest or "1970-01-01T00:00:00.000Z"


def grade(
    intel: dict,
    deals_data: dict,
    existing_log: dict,
    now: str,
    min_sample: int = MIN_SAMPLE_SIZE,
) -> tuple[dict, dict, dict]:
    """Grade predictions and compute per-source weight suggestions.

    Returns a tuple ``(new_log, weight_suggestions, debug)`` where:
      - ``new_log`` is the full learning-log document to persist.
      - ``weight_suggestions`` maps source -> proposed delta (only for sources
        that met the sample-size gate); below-floor sources are recorded in the
        accompanying notes instead.
      - ``debug`` carries per-source sample counts and notes for the report.

    Pure function: it does not touch the filesystem.
    """
    predictions = intel.get("current", {}).get("predictions", [])
    by_text = index_existing_log(existing_log)
    deal_summary = summarize_deal_closes(deals_data.get("deals", []))

    graded_entries: list[dict] = []
    # Per-source accumulators.
    source_deltas: dict[str, float] = {}
    source_counts: dict[str, int] = {}

    # Carry forward any prior learning entries that already have actuals, so we
    # preserve the seeded history and only append/refresh as new actuals arrive.
    seen_keys: set[str] = set()
    for key, prior in by_text.items():
        predicted = parse_signed_number(prior.get("predicted"))
        actual = parse_signed_number(prior.get("actual"))
        source = prior.get("source")
        if predicted is None or actual is None or not source:
            # Keep ungradable prior entries as-is.
            graded_entries.append(prior)
            seen_keys.add(key)
            continue

        accuracy = accuracy_from_pair(predicted, actual)
        delta = sample_weight_delta(accuracy)
        source_deltas[source] = source_deltas.get(source, 0.0) + delta
        source_counts[source] = source_counts.get(source, 0) + 1

        entry = dict(prior)
        entry["accuracy"] = accuracy
        entry["sourceAgent"] = SOURCE_AGENT
        entry["updatedAt"] = now
        graded_entries.append(entry)
        seen_keys.add(key)

    # New predictions from the current intel report that are not yet in the log.
    # These are recorded as graded only if they expose an actual; otherwise they
    # are logged as open (no accuracy contribution to weights).
    for i, pred in enumerate(predictions):
        claim = pred.get("claim", "")
        if claim in seen_keys or not claim:
            continue
        actual_text = pred.get("actual")
        predicted = parse_signed_number(claim if pred.get("predicted") is None else pred.get("predicted"))
        actual = parse_signed_number(actual_text)
        source = pred.get("source") or pred.get("sourceLabel")

        base = {
            "id": f"le-pred-{i + 1}",
            "prediction": claim,
            "predicted": pred.get("predicted") or claim,
            "source": source or "Unknown",
            "sourceAgent": SOURCE_AGENT,
            "confidence": pred.get("confidence", "low"),
            "createdAt": now,
            "updatedAt": now,
        }

        if predicted is not None and actual is not None and source:
            accuracy = accuracy_from_pair(predicted, actual)
            base["actual"] = actual_text
            base["accuracy"] = accuracy
            delta = sample_weight_delta(accuracy)
            source_deltas[source] = source_deltas.get(source, 0.0) + delta
            source_counts[source] = source_counts.get(source, 0) + 1
        else:
            # Open prediction: no actual yet. Accuracy is unknown; record 0 with
            # status open so it is clearly ungraded rather than graded-as-wrong.
            base["accuracy"] = 0
            base["status"] = "open"

        graded_entries.append(base)
        seen_keys.add(claim)

    # Decide which sources clear the sample-size gate.
    weight_suggestions: dict[str, float] = {}
    gate_notes: list[str] = []
    for source, count in sorted(source_counts.items()):
        agg = clamp(source_deltas[source], -MAX_AGGREGATE_DELTA, MAX_AGGREGATE_DELTA)
        if count >= min_sample:
            weight_suggestions[source] = round(agg)
        else:
            gate_notes.append(
                f"{source}: {count} sample(s) < {min_sample} minimum, weight left unchanged"
            )

    # Stamp the gate result onto each graded entry so the validator's
    # experiment gate is satisfied wherever we propose an update.
    for entry in graded_entries:
        source = entry.get("source")
        if source in weight_suggestions:
            entry["sampleSize"] = source_counts.get(source, 0)
            entry["weightDelta"] = weight_suggestions[source]
            entry["recommendedUpdates"] = [
                {"source": source, "weightDelta": weight_suggestions[source]}
            ]

    new_log = {
        "learning": graded_entries,
        "meta": {
            "gradedAt": now,
            "minSampleSize": min_sample,
            "dealOutcomes": deal_summary,
            "gateNotes": gate_notes,
            "note": (
                "Source-weight changes are only proposed when a source has at "
                f"least {min_sample} graded samples. Suggestions are written to "
                "source-weights.suggested.json for human review and are not "
                "applied to source-weights.json automatically."
            ),
        },
    }

    debug = {
        "sourceCounts": source_counts,
        "sourceDeltas": {k: round(v, 2) for k, v in source_deltas.items()},
        "gateNotes": gate_notes,
        "dealSummary": deal_summary,
    }
    return new_log, weight_suggestions, debug


def build_suggested_weights(
    current_weights: dict,
    suggestions: dict[str, float],
    now: str,
    min_sample: int,
) -> dict:
    """Apply gated deltas to a copy of the current weights, clamped to 0..100.

    Sources without a gated suggestion are passed through unchanged. The output
    document mirrors source-weights.json plus a ``meta`` block explaining what
    changed and why, so a human can apply or reject it confidently.
    """
    sources_in = current_weights.get("sources", [])
    out_sources: list[dict] = []
    changes: list[dict] = []

    known = set()
    for w in sources_in:
        name = w.get("source")
        known.add(name)
        new_w = dict(w)
        if name in suggestions:
            before = float(w.get("weight", 0) or 0)
            after = clamp(before + suggestions[name], WEIGHT_MIN, WEIGHT_MAX)
            new_w["weight"] = int(round(after))
            if after > before:
                new_w["trend"] = "up"
            elif after < before:
                new_w["trend"] = "down"
            else:
                new_w["trend"] = "flat"
            changes.append(
                {
                    "source": name,
                    "before": int(round(before)),
                    "after": new_w["weight"],
                    "delta": suggestions[name],
                }
            )
        out_sources.append(new_w)

    # Surface any gated source that does not yet exist in source-weights.json.
    for name, delta in suggestions.items():
        if name not in known:
            start = clamp(50 + delta, WEIGHT_MIN, WEIGHT_MAX)
            out_sources.append(
                {"source": name, "weight": int(round(start)), "trend": "flat"}
            )
            changes.append(
                {"source": name, "before": None, "after": int(round(start)), "delta": delta}
            )

    return {
        "sources": out_sources,
        "meta": {
            "suggestedAt": now,
            "minSampleSize": min_sample,
            "changes": changes,
            "note": (
                "SUGGESTION ONLY. Review and copy into source-weights.json by "
                "hand. Generated by grade_predictions.py. Weights are clamped "
                "to 0..100."
            ),
        },
    }


# --------------------------------------------------------------------------- #
# CLI
# --------------------------------------------------------------------------- #

def run(write: bool, now_override: str | None, min_sample: int) -> dict:
    """Load state, grade, and (optionally) write outputs. Returns a summary dict."""
    intel = load_json(INTEL_REPORTS, default={"current": {"predictions": []}})
    deals_data = load_json(DEALS, default={"deals": []})
    existing_log = load_json(LEARNING_LOG, default={"learning": []})
    current_weights = load_json(SOURCE_WEIGHTS, default={"sources": []})

    now = now_override or latest_timestamp(
        deals_data.get("deals", []),
        existing_log.get("learning", []),
    )

    new_log, suggestions, debug = grade(
        intel, deals_data, existing_log, now, min_sample=min_sample
    )
    suggested_weights = build_suggested_weights(
        current_weights, suggestions, now, min_sample
    )

    if write:
        write_json(LEARNING_LOG, new_log)
        write_json(SOURCE_WEIGHTS_SUGGESTED, suggested_weights)

    return {
        "wrote": write,
        "learningEntries": len(new_log["learning"]),
        "suggestions": suggestions,
        "debug": debug,
        "suggestedWeightsPath": str(SOURCE_WEIGHTS_SUGGESTED),
        "learningLogPath": str(LEARNING_LOG),
    }


def main(argv: list[str] | None = None) -> int:
    """CLI entry point. By default this performs a dry run and prints a summary.

    Pass ``--write`` to persist state/learning-log.json and
    state/source-weights.suggested.json. The script never overwrites
    state/source-weights.json.
    """
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--write",
        action="store_true",
        help="Persist outputs. Without this flag the script only prints a summary.",
    )
    parser.add_argument(
        "--now",
        default=None,
        help="ISO timestamp to stamp on entries. Defaults to the newest timestamp in state.",
    )
    parser.add_argument(
        "--min-sample",
        type=int,
        default=MIN_SAMPLE_SIZE,
        help=f"Minimum graded samples per source before a weight change is proposed (default {MIN_SAMPLE_SIZE}).",
    )
    args = parser.parse_args(argv)

    summary = run(write=args.write, now_override=args.now, min_sample=args.min_sample)
    json.dump(summary, sys.stdout, indent=2, ensure_ascii=False)
    sys.stdout.write("\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
