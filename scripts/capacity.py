"""Deterministic capacity ceiling calculator for Outreach OS.

Reads state/system-state.json and computes the delivery capacity ceiling from
the capacity model:

    capacityCeiling = engineers
                    * deliveryMultiplier
                    * (1 + productizationOffload)

Then prints the current growth stage and the headroom (ceiling minus active
clients) against the 8-client cap. With the locked model (2 engineers, 3.5x
delivery multiplier, 0 productization offload) the ceiling is 7 clients.

The capacity ceiling is the real scarcity constraint behind the "8-client cap"
positioning: it caps how much delivery the team can carry before quality or
margin slips. Productization offload (reusable, packaged delivery) raises the
ceiling without hiring.

This module only READS state and PRINTS. It does not write any file and does
not call any external service. It is idempotent and safe to re-run.
Run with: python scripts/capacity.py
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
STATE = ROOT / "state"


def _read_json(path: Path) -> dict[str, Any]:
    if not path.exists():
        raise FileNotFoundError(f"Missing state file: {path}")
    with path.open("r", encoding="utf-8") as fh:
        return json.load(fh)


def compute_capacity_ceiling(capacity_model: dict[str, Any]) -> float:
    """capacityCeiling = engineers * deliveryMultiplier * (1 + offload).

    Returns an unrounded float so callers can floor or round as needed.
    """
    engineers = capacity_model.get("engineers", 0)
    multiplier = capacity_model.get("deliveryMultiplier", 0)
    offload = capacity_model.get("productizationOffload", 0)
    return engineers * multiplier * (1 + offload)


def headroom(ceiling: float, active_clients: int) -> float:
    """Remaining delivery slots before the ceiling. May be negative if the
    team is over capacity."""
    return ceiling - active_clients


def current_stage(system: dict[str, Any]) -> dict[str, Any] | None:
    """Resolve the current stage record from system-state.

    Prefers the explicit currentStage id; falls back to the stage flagged
    current=True; returns None if neither is present.
    """
    stages = system.get("stages", [])
    current_id = system.get("currentStage")
    if current_id:
        match = next((s for s in stages if s.get("id") == current_id), None)
        if match:
            return match
    return next((s for s in stages if s.get("current")), None)


def report(system: dict[str, Any]) -> dict[str, Any]:
    """Compute the full capacity report as a plain dict (testable, no I/O)."""
    model = system.get("capacityModel", {})
    ceiling = compute_capacity_ceiling(model)
    # Floor the ceiling to whole clients: a partial slot is not a client.
    ceiling_clients = int(ceiling)
    active = model.get("activeClients", system.get("capacity", {}).get("activeClients", 0))
    stage = current_stage(system)
    return {
        "stage": stage,
        "engineers": model.get("engineers", 0),
        "deliveryMultiplier": model.get("deliveryMultiplier", 0),
        "productizationOffload": model.get("productizationOffload", 0),
        "capacityCeilingRaw": ceiling,
        "capacityCeiling": ceiling_clients,
        "activeClients": active,
        "headroom": headroom(ceiling_clients, active),
    }


def main() -> int:
    system = _read_json(STATE / "system-state.json")
    r = report(system)

    stage = r["stage"]
    stage_id = stage.get("id") if stage else "unknown"
    stage_horizon = stage.get("horizon", "") if stage else ""

    print("Outreach OS capacity model")
    print(
        f"  ceiling = {r['engineers']} engineers "
        f"* {r['deliveryMultiplier']} delivery "
        f"* (1 + {r['productizationOffload']} offload) "
        f"= {r['capacityCeiling']} clients"
    )
    print(f"  stage: {stage_id} ({stage_horizon})")
    print(
        f"  active: {r['activeClients']} / ceiling {r['capacityCeiling']} "
        f"-> headroom {r['headroom']} client(s)"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
