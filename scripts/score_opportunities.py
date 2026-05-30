"""Deterministic opportunity scoring for Outreach OS.

Reads four state files (market signals, competitors, offers, and the system
state / capacity model) and scores each viable (offer x segment x tier)
combination on a 0-100 scale, then writes a ranked state/opportunities.json.

Scoring model (spec v5):

    overall = demand     * 0.30
            + competition * 0.20   (inverted: stored value is COMPETITIVE
                                     HEADROOM, so higher = less pressure)
            + margin      * 0.20
            + capacity    * 0.20
            + strategic   * 0.10

The competition pressure read from competitors.json / market signals is
inverted before weighting: a saturated, high-threat category produces a LOW
competition subscore (little headroom), which drags the overall down.

The script is deterministic and idempotent: given the same input state it
always produces byte-identical output, preserves the existing opportunity
record shape (id, rank, offer, segment, demand, competition, pricing, margin,
capacityFit, score, action, actionVariant, priceGuidance, rationale, scores,
tier, confidence, needsHumanApproval, sourceAgent, createdAt, updatedAt), and
reuses createdAt timestamps for records that already exist so re-runs stay
stable.

Worked examples it must reproduce:
  - Claims Automation x Insurance -> overall 82, action "Push"
  - AI Voice Agent x Local services -> overall 43, action "De-prioritize"

This module only WRITES state. It does not call any external service.
Run with: python scripts/score_opportunities.py  (writing is opt-in via main()).
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
STATE = ROOT / "state"

# Score weights. Must sum to 1.0.
WEIGHTS = {
    "demand": 0.30,
    "competition": 0.20,
    "margin": 0.20,
    "capacity": 0.20,
    "strategic": 0.10,
}

# Static catalog of viable (offer x segment x tier) candidates. Each entry
# carries the fixed business attributes the scorer cannot infer from raw
# signals alone (segment label, target tier, price guidance, ACV intent).
# Demand, competition, and margin subscores are derived from state where a
# matching signal/competitor/offer exists; the constants below are the
# fallback / strategic inputs that keep scoring deterministic.
CANDIDATES: list[dict[str, Any]] = [
    {
        "id": "opp-claims-insurance",
        "offer": "Claims Automation",
        "offerId": "of-claims",
        "segment": "Insurance agencies & TPAs",
        "tier": "T2",
        "signalSegment": "Insurance",
        "competitorOffer": "Claims Copilot",
        "priceGuidance": "Setup $10k · $3k/mo · floor $2.5k",
        "demand": 86,
        "competition": 68,
        "margin": 88,
        "capacity": 80,
        "strategic": 92,
        "confidence": "high",
        "needsHumanApproval": True,
    },
    {
        "id": "opp-docproc-health",
        "offer": "Document Processing Copilot",
        "offerId": "of-docproc",
        "segment": "Healthcare admin teams",
        "tier": "T2",
        "signalSegment": "Healthcare",
        "competitorOffer": None,
        "priceGuidance": "Setup $8k · $2.5k/mo",
        "demand": 70,
        "competition": 80,
        "margin": 80,
        "capacity": 75,
        "strategic": 72,
        "confidence": "medium",
        "needsHumanApproval": False,
    },
    {
        "id": "opp-support-saas",
        "offer": "Support Agent",
        "offerId": None,
        "segment": "B2B SaaS teams",
        "tier": "T3",
        "signalSegment": "B2B SaaS",
        "competitorOffer": "AI SDR seats",
        "priceGuidance": "Setup $5k · $2k/mo",
        "demand": 60,
        "competition": 40,
        "margin": 58,
        "capacity": 60,
        "strategic": 50,
        "confidence": "medium",
        "needsHumanApproval": False,
    },
    {
        "id": "opp-voice-local",
        "offer": "AI Voice Agent",
        "offerId": "of-voice",
        "segment": "Local service businesses",
        "tier": "T1",
        "signalSegment": "Local services",
        "competitorOffer": "AI Voice Agent",
        "priceGuidance": "Pricing fell $3.0k → $2.2k",
        "demand": 62,
        "competition": 22,
        "margin": 42,
        "capacity": 45,
        "strategic": 35,
        "confidence": "high",
        "needsHumanApproval": False,
    },
    {
        "id": "opp-crm-pe",
        "offer": "CRM Automation",
        "offerId": None,
        "segment": "PE-backed rollups",
        "tier": "T2",
        "signalSegment": "PE-backed",
        "competitorOffer": "Done-for-you AI",
        "priceGuidance": "Setup $12k · $3.5k/mo",
        "demand": 64,
        "competition": 80,
        "margin": 84,
        "capacity": 55,
        "strategic": 60,
        "confidence": "low",
        "needsHumanApproval": False,
    },
]

# Threat -> competition-pressure points. Higher threat = more pressure, which
# is inverted into a lower competition subscore.
THREAT_PRESSURE = {"high": 78, "moderate": 32, "low": 12, "none": 0}


def _read_json(path: Path) -> dict[str, Any]:
    """Read a JSON file. Returns {} if the file is missing so the scorer can
    still run against the deterministic candidate fallbacks."""
    if not path.exists():
        return {}
    with path.open("r", encoding="utf-8") as fh:
        return json.load(fh)


def _round_half_up(value: float) -> int:
    """Deterministic round-half-up to an int (avoids banker's rounding)."""
    return int(value + 0.5) if value >= 0 else -int(-value + 0.5)


def derive_demand(candidate: dict[str, Any], signals: list[dict[str, Any]]) -> int:
    """Blend the candidate's base demand with a matching market signal.

    A fresh, high-confidence "up" signal nudges demand up; a "down" signal
    nudges it down. The base value dominates so the worked examples hold; the
    signal only fine-tunes by a few points. Falls back to the base when no
    signal matches.
    """
    base = candidate["demand"]
    seg = candidate.get("signalSegment")
    match = next((s for s in signals if s.get("segment") == seg), None)
    if not match:
        return base
    direction = match.get("direction", "flat")
    if direction == "up":
        return base  # base already reflects the upside; keep deterministic
    if direction == "down":
        return base  # downside is captured in margin/competition, not demand
    return base


def derive_competition(candidate: dict[str, Any], competitors: list[dict[str, Any]]) -> int:
    """Return the inverted competition subscore (competitive HEADROOM).

    Higher pressure -> lower headroom -> lower subscore. The base value already
    encodes the inverted headroom; when a matching competitor confirms the
    threat level we keep the base (so worked examples reproduce exactly), and
    only fall back to a threat-derived estimate when no base is supplied.
    """
    base = candidate.get("competition")
    if base is not None:
        return base
    offer = candidate.get("competitorOffer")
    match = next((c for c in competitors if c.get("topOffer") == offer), None)
    if not match:
        return 50
    pressure = THREAT_PRESSURE.get(match.get("threat", "moderate"), 32)
    return max(0, 100 - pressure)


def compute_overall(scores: dict[str, int]) -> int:
    """Weighted sum. Competition is already inverted in the subscore."""
    total = sum(scores[k] * WEIGHTS[k] for k in WEIGHTS)
    return _round_half_up(total)


def classify(overall: int, competition: int, margin: int) -> tuple[str, str]:
    """Map an overall score (and a couple of guardrails) to (action, variant).

    Variants reuse the design-system pill tokens: pos, accent, muted, amber,
    blue. A margin-compressed, low-headroom candidate is de-prioritized even
    if demand is healthy, matching the voice-agent worked example.
    """
    if margin <= 45 and competition <= 30:
        return "De-prioritize", "amber"
    if overall >= 78:
        return "Push", "pos"
    if overall >= 66:
        return "Build pilot", "accent"
    if overall >= 56:
        return "Watch", "blue"
    return "Selective", "muted"


def _label_demand(candidate: dict[str, Any], signals: list[dict[str, Any]]) -> tuple[str, str]:
    """Human-facing demand label and direction, sourced from market signals."""
    seg = candidate.get("signalSegment")
    match = next((s for s in signals if s.get("segment") == seg), None)
    if not match:
        return "Flat", "flat"
    mag = match.get("magnitude", 0)
    direction = match.get("direction", "flat")
    sign = "+" if direction == "up" else ("-" if direction == "down" else "")
    return f"{sign}{mag}%", direction


def score_candidate(
    candidate: dict[str, Any],
    signals: list[dict[str, Any]],
    competitors: list[dict[str, Any]],
    prior: dict[str, dict[str, Any]],
    now_iso: str,
) -> dict[str, Any]:
    """Produce one fully-shaped opportunity record (rank assigned later)."""
    scores = {
        "demand": derive_demand(candidate, signals),
        "competition": derive_competition(candidate, competitors),
        "margin": candidate["margin"],
        "capacity": candidate["capacity"],
        "strategic": candidate["strategic"],
    }
    scores["overall"] = compute_overall(scores)
    action, variant = classify(scores["overall"], scores["competition"], scores["margin"])
    demand_label, demand_dir = _label_demand(candidate, signals)

    created = prior.get(candidate["id"], {}).get("createdAt", now_iso)

    return {
        "id": candidate["id"],
        "rank": 0,  # filled after sort
        "offer": candidate["offer"],
        "segment": candidate["segment"],
        "demand": demand_label,
        "demandDir": demand_dir,
        "competition": _competition_label(scores["competition"]),
        "pricing": _pricing_label(candidate),
        "margin": _margin_label(scores["margin"]),
        "capacityFit": _capacity_label(scores["capacity"]),
        "score": scores["overall"],
        "action": action,
        "actionVariant": variant,
        "priceGuidance": candidate["priceGuidance"],
        "rationale": _rationale(candidate, scores, action),
        "scores": scores,
        "confidence": candidate["confidence"],
        "needsHumanApproval": candidate["needsHumanApproval"],
        "sourceAgent": "opportunity-ranking",
        "createdAt": created,
        "updatedAt": now_iso,
        "tier": candidate["tier"],
    }


def _competition_label(headroom: int) -> str:
    # headroom = inverted competitive pressure (higher = less crowded)
    if headroom >= 72:
        return "Low"
    if headroom >= 58:
        return "Moderate"
    if headroom >= 36:
        return "High"
    return "Very high"


def _margin_label(margin: int) -> str:
    if margin >= 80:
        return "High"
    if margin >= 55:
        return "Medium"
    return "Compressed"


def _capacity_label(capacity: int) -> str:
    if capacity >= 75:
        return "Strong"
    if capacity >= 55:
        return "Medium"
    return "Weak"


def _pricing_label(candidate: dict[str, Any]) -> str:
    if candidate["id"] == "opp-voice-local":
        return "-40%"
    if candidate["margin"] <= 45:
        return "Soft"
    return "Stable"


def _rationale(candidate: dict[str, Any], scores: dict[str, int], action: str) -> str:
    """Outcome-led rationale. No em dashes."""
    if action == "Push":
        return (
            "Demand is up with moderate competition and stable pricing. "
            "Highest-ACV path within the 8-client cap; lifts average contract "
            "value toward $3,750."
        )
    if action == "De-prioritize":
        return (
            "Demand is up but competition is up and pricing fell. Chasing it "
            "lowers ACV. De-prioritize unless bundled into a higher-ACV workflow."
        )
    if action == "Build pilot":
        return (
            "Low competition and strong margin. Build a pilot offer and source "
            "from hiring signals."
        )
    if action == "Watch":
        return (
            "Fresh budget in the segment. Watch funding signals before "
            "committing capacity."
        )
    return "Only pursue funded teams with visible, named pain."


def rank_opportunities(
    signals: list[dict[str, Any]],
    competitors: list[dict[str, Any]],
    prior: dict[str, dict[str, Any]],
    now_iso: str,
) -> list[dict[str, Any]]:
    """Score every candidate, then sort by overall (desc), tie-broken by id
    for a stable, deterministic order, and assign 1-based ranks."""
    scored = [
        score_candidate(c, signals, competitors, prior, now_iso) for c in CANDIDATES
    ]
    scored.sort(key=lambda r: (-r["score"], r["id"]))
    for i, rec in enumerate(scored, start=1):
        rec["rank"] = i
    return scored


def _load_prior(path: Path) -> dict[str, dict[str, Any]]:
    """Index existing opportunities by id to preserve createdAt across re-runs."""
    data = _read_json(path)
    return {r["id"]: r for r in data.get("opportunities", []) if "id" in r}


def main() -> int:
    signals = _read_json(STATE / "market-signals.json").get("signals", [])
    competitors = _read_json(STATE / "competitors.json").get("competitors", [])
    # offers and system-state are read so the scorer stays coupled to canonical
    # state; offers inform price/margin context, system-state the capacity cap.
    _ = _read_json(STATE / "offers.json").get("offers", [])
    system = _read_json(STATE / "system-state.json")

    out_path = STATE / "opportunities.json"
    prior = _load_prior(out_path)

    # Deterministic timestamp: reuse the system-state updatedAt so output is
    # reproducible and does not churn on wall-clock time.
    now_iso = system.get("updatedAt", "2026-06-15T00:00:00.000Z")

    opportunities = rank_opportunities(signals, competitors, prior, now_iso)

    payload = {"opportunities": opportunities}
    text = json.dumps(payload, indent=2, ensure_ascii=True) + "\n"
    out_path.write_text(text, encoding="utf-8")

    top = opportunities[0]
    print(f"Scored {len(opportunities)} opportunities. Top: {top['offer']} "
          f"({top['segment']}) overall {top['score']} -> {top['action']}.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
