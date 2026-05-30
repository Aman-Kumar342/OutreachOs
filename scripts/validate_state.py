from __future__ import annotations

import json
import re
from pathlib import Path
import sys


ROOT = Path(__file__).resolve().parents[1]
STATE = ROOT / "state"

# --- severity collectors -----------------------------------------------------
ERRORS: list[str] = []
WARNINGS: list[str] = []


def err(msg: str) -> None:
    ERRORS.append(msg)


def warn(msg: str) -> None:
    WARNINGS.append(msg)


REQUIRED_FILES = [
    "system-state.json",
    "run-log.json",
    "market-signals.json",
    "competitors.json",
    "opportunities.json",
    "leads.json",
    "deals.json",
    "learning-log.json",
    "war-room-report.json",
]

CONFIDENCE = {"low", "medium", "high"}
ISO = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}")

# Business-record files: (filename, wrapper_key, [required keys per record], require_confidence)
RECORD_FILES = [
    ("opportunities.json", "opportunities", ["id", "offer", "segment", "rank", "sourceAgent", "createdAt", "updatedAt"], True),
    ("leads.json",         "leads",         ["id", "company", "buyerTier", "readiness", "budgetBand", "matchedOffer", "sourceAgent", "createdAt", "updatedAt"], True),
    ("deals.json",         "deals",         ["id", "company", "offer", "stage", "sourceAgent", "createdAt", "updatedAt"], True),
    ("competitors.json",   "competitors",   ["id", "name", "threat", "sourceAgent", "createdAt", "updatedAt"], True),
    ("market-signals.json","signals",       ["id", "source", "topic", "direction", "magnitude", "sourceAgent", "createdAt", "updatedAt"], True),
    ("learning-log.json",  "learning",      ["id", "prediction", "accuracy", "source", "sourceAgent", "createdAt", "updatedAt"], True),
    ("offers.json",        "offers",        ["id", "name", "tier", "lifecycle", "sourceAgent", "createdAt", "updatedAt"], True),
    ("trends.json",        "trends",        ["id", "name", "status", "sourceAgent", "createdAt", "updatedAt"], True),
]

APPROVAL_KINDS = {"Pricing", "Outreach", "Proposal", "Public Claim", "Guarantee"}
APPROVAL_STATUS = {"pending", "approved", "rejected"}
BUYER_TIERS = {"T1", "T2", "T3", "T4"}
READINESS = {"Hot", "Warm", "Cold"}
PRODUCTIZATION_LEVELS = {"none", "L1", "L2", "L3"}
# Spec §2: these actions must always require a human. Enforced, not just documented.
HARD_GATES = ["pricing", "guarantees", "outreachSend", "proposalSend", "publicClaims"]
STALE_SIGNAL_DAYS = 14


def load_json(name: str, required: bool = True):
    path = STATE / name
    if not path.exists():
        if required:
            err(f"Missing required state file: state/{name}")
        return None
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        err(f"Invalid JSON in state/{name}: {exc}")
        return None


def check_iso(value, label: str) -> None:
    if not isinstance(value, str) or not ISO.match(value):
        warn(f"{label}: timestamp is not ISO-8601 ('{value}')")


def check_envelope_files() -> None:
    for name, key, keys, need_conf in RECORD_FILES:
        data = load_json(name, required=name in REQUIRED_FILES)
        if data is None:
            continue
        records = data.get(key)
        if not isinstance(records, list):
            err(f"state/{name}: '{key}' must be an array")
            continue
        for i, rec in enumerate(records):
            label = f"state/{name}[{i}]"
            if not isinstance(rec, dict):
                err(f"{label}: record must be an object")
                continue
            missing = [k for k in keys if k not in rec]
            if missing:
                err(f"{label}: missing required keys: {', '.join(missing)}")
            if need_conf:
                conf = rec.get("confidence")
                if conf not in CONFIDENCE:
                    err(f"{label}: confidence must be one of {sorted(CONFIDENCE)} (got {conf!r})")
            if "createdAt" in rec:
                check_iso(rec["createdAt"], label)
            if "updatedAt" in rec:
                check_iso(rec["updatedAt"], label)


def check_system_state(s: dict | None) -> None:
    if not s:
        return
    for k in ["id", "name", "version", "goals", "capacity", "agency", "approvalPolicy"]:
        if k not in s:
            err(f"system-state.json: missing key '{k}'")
    # Approval policy may not be silently weakened.
    policy = s.get("approvalPolicy", {})
    for gate in HARD_GATES:
        if policy.get(gate) != "human_required":
            err(f"system-state.json: approvalPolicy.{gate} must be 'human_required' (got {policy.get(gate)!r})")
    # Capacity must be internally consistent.
    cap = s.get("capacity", {})
    if isinstance(cap, dict):
        if cap.get("activeClients", 0) > cap.get("maxActiveClients", 0):
            err("system-state.json: activeClients exceeds maxActiveClients")
        if cap.get("usedOnboardingSlotsThisMonth", 0) > cap.get("onboardingSlotsPerMonth", 0):
            err("system-state.json: usedOnboardingSlotsThisMonth exceeds onboardingSlotsPerMonth")
    if "throttle" not in s:
        warn("system-state.json: no 'throttle' block, capacity-aware qualification cannot tighten")
    # v5: capacity is a formula, not a fixed cap. Validate the model if present.
    cm = s.get("capacityModel")
    if isinstance(cm, dict):
        expected = round(cm.get("engineers", 0) * cm.get("deliveryMultiplier", 0) * (1 + cm.get("productizationOffload", 0)))
        if cm.get("capacityCeiling", 0) > expected + 1:
            warn(f"system-state.json: capacityCeiling ({cm.get('capacityCeiling')}) exceeds formula ceiling ({expected})")
        if cm.get("activeClients", 0) > cm.get("capacityCeiling", 0):
            err("system-state.json: capacityModel.activeClients exceeds capacityCeiling")
    else:
        warn("system-state.json: no 'capacityModel' (v5 capacity formula). Using fixed cap only.")
    if "stages" not in s:
        warn("system-state.json: no 'stages' (v5 staged S1-S4 targets)")


def check_approvals() -> None:
    data = load_json("approvals.json", required=False)
    if data is None:
        warn("state/approvals.json absent — human-in-the-loop queue has no backing store")
        return
    items = data.get("approvals")
    if not isinstance(items, list):
        err("state/approvals.json: 'approvals' must be an array")
        return
    for i, a in enumerate(items):
        label = f"state/approvals.json[{i}]"
        for k in ["id", "kind", "status", "requestedBy", "createdAt", "updatedAt"]:
            if k not in a:
                err(f"{label}: missing required key '{k}'")
        if a.get("kind") not in APPROVAL_KINDS:
            err(f"{label}: kind must be one of {sorted(APPROVAL_KINDS)} (got {a.get('kind')!r})")
        if a.get("status") not in APPROVAL_STATUS:
            err(f"{label}: status must be one of {sorted(APPROVAL_STATUS)} (got {a.get('status')!r})")


def check_leads_v5(leads_data: dict | None) -> None:
    """v5: leads carry buyerTier (T1-T4) and readiness (Hot/Warm/Cold) as separate axes."""
    if not leads_data:
        return
    for i, l in enumerate(leads_data.get("leads", [])):
        if not isinstance(l, dict):
            continue
        label = f"state/leads.json[{i}]"
        if l.get("buyerTier") not in BUYER_TIERS:
            err(f"{label}: buyerTier must be one of {sorted(BUYER_TIERS)} (got {l.get('buyerTier')!r})")
        if l.get("readiness") not in READINESS:
            err(f"{label}: readiness must be one of {sorted(READINESS)} (got {l.get('readiness')!r})")


def check_v5_files() -> None:
    """v5 entities: tiers, proof library, productization, source platforms. WARN if absent."""
    tiers = load_json("tiers.json", required=False)
    if not tiers:
        warn("state/tiers.json absent (T1-T4 taxonomy)")
    else:
        ids = {t.get("tier") for t in tiers.get("tiers", []) if isinstance(t, dict)}
        missing = BUYER_TIERS - ids
        if missing:
            warn(f"tiers.json missing tier defs: {sorted(missing)}")
    if not load_json("proof-library.json", required=False):
        warn("state/proof-library.json absent (ProofCase backfill is highest-leverage)")
    prod = load_json("productization.json", required=False)
    if prod:
        for i, p in enumerate(prod.get("candidates", [])):
            if isinstance(p, dict) and p.get("level") not in PRODUCTIZATION_LEVELS:
                err(f"state/productization.json[{i}]: level must be one of {sorted(PRODUCTIZATION_LEVELS)} (got {p.get('level')!r})")
    if not load_json("source-platforms.json", required=False):
        warn("state/source-platforms.json absent (platform sourcing stack)")


def check_compliance(leads_data: dict | None) -> None:
    """Spec §7: compliance must be present on outreach-eligible leads. WARN until added."""
    if not leads_data:
        return
    leads = leads_data.get("leads", [])
    missing = [l.get("id", "?") for l in leads if isinstance(l, dict) and "compliance" not in l]
    if missing:
        warn(
            f"{len(missing)} lead(s) missing 'compliance' (canEmail/requiresOptOut/region) "
            f"required by the outreach-sales skill before any send: {', '.join(missing[:6])}"
            + (" …" if len(missing) > 6 else "")
        )


def check_signal_freshness(signals_data: dict | None) -> None:
    if not signals_data:
        return
    stale = []
    for s in signals_data.get("signals", []):
        if isinstance(s, dict) and isinstance(s.get("freshnessDays"), (int, float)):
            if s["freshnessDays"] > STALE_SIGNAL_DAYS:
                stale.append(s.get("id", "?"))
    if stale:
        warn(f"{len(stale)} market signal(s) older than {STALE_SIGNAL_DAYS}d — sensing may be stale: {', '.join(stale[:6])}")


def check_source_weights() -> None:
    data = load_json("source-weights.json", required=False)
    if not data:
        return
    for i, w in enumerate(data.get("sources", [])):
        val = w.get("weight")
        if not isinstance(val, (int, float)) or not (0 <= val <= 100):
            err(f"state/source-weights.json[{i}]: weight must be clamped to 0..100 (got {val!r})")


def check_learning_samples() -> None:
    data = load_json("learning-log.json", required=True)
    if not data:
        return
    for i, e in enumerate(data.get("learning", [])):
        if isinstance(e, dict) and e.get("recommendedUpdates") and "sampleSize" not in e:
            warn(f"state/learning-log.json[{i}]: proposes updates without 'sampleSize' — experiment gate not satisfied")


def check_run_log() -> int:
    data = load_json("run-log.json", required=True)
    if not data:
        return 0
    runs = data.get("runs")
    if not isinstance(runs, list):
        err("run-log.json: 'runs' must be an array")
        return 0
    return len(runs)


def check_report() -> None:
    report = load_json("war-room-report.json", required=True)
    if not report:
        return
    for k in ["outputPath", "pageCount", "validation"]:
        if k not in report:
            err(f"war-room-report.json: missing key '{k}'")
    out = report.get("outputPath")
    if out and report.get("pageCount", 0) >= 1 and not (ROOT / out).exists():
        warn(f"war-room-report.json points to a missing PDF: {out}")


def main() -> int:
    system = load_json("system-state.json", required=True)
    check_system_state(system)
    check_envelope_files()
    check_approvals()
    leads_data = load_json("leads.json", required=True)
    check_leads_v5(leads_data)
    check_v5_files()
    check_compliance(leads_data)
    check_signal_freshness(load_json("market-signals.json", required=True))
    check_source_weights()
    check_learning_samples()
    runs = check_run_log()
    check_report()

    legacy = ROOT / "Outreach-OS-master"
    if legacy.exists():
        print("legacy-reference-present: Outreach-OS-master is present but excluded from tooling")

    for w in WARNINGS:
        print(f"WARN: {w}")

    if ERRORS:
        for e in ERRORS:
            print(f"state-error: {e}", file=sys.stderr)
        print(f"state-FAILED errors={len(ERRORS)} warnings={len(WARNINGS)}", file=sys.stderr)
        return 1

    print("state-ok")
    print(f"files={len(REQUIRED_FILES)} runs={runs} warnings={len(WARNINGS)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
