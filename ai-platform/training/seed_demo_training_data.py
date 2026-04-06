"""
Seed realistic local decision/outcome data for ML-first policy training demos.

This script writes directly to the `decisions` collection using the same shape as
gateway decision logs so `train_policy_from_decisions.py` can train on it.
"""

from __future__ import annotations

import argparse
import json
import random
from collections import Counter
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Dict, List, Tuple

import pymongo


ACTIONS = ["SHOW_TOOLTIP", "MARK_OPTIONAL", "SHOW_NUDGE", "SHOW_CARD_FIT", "NO_ACTION"]
TENANTS = ["tenant-uk", "tenant-us", "tenant-in"]

UX_PENALTY_BY_ACTION = {
    "SHOW_TOOLTIP": 0.03,
    "MARK_OPTIONAL": 0.02,
    "SHOW_NUDGE": 0.05,
    "SHOW_CARD_FIT": 0.01,
    "NO_ACTION": 0.0,
}


@dataclass
class Sample:
    tenant_id: str
    journey: str
    session_id: str
    phase: str
    decision_type: str
    context: Dict[str, float]
    action: str
    outcome: str
    completion: float
    approval_proxy: float
    activation: float
    reward: float


def clamp(value: float, low: float = 0.0, high: float = 1.0) -> float:
    return max(low, min(high, value))


def pick_tenant(rng: random.Random) -> str:
    # Bias toward UK because demo market defaults often use tenant-uk.
    draw = rng.random()
    if draw < 0.5:
        return "tenant-uk"
    if draw < 0.8:
        return "tenant-us"
    return "tenant-in"


def generate_context(rng: random.Random, phase: str, profile: str) -> Dict[str, float]:
    if phase == "pre_form":
        step_index = 1
        progress_ratio = 0.0
        base_time = rng.uniform(300, 4500)
        base_keys = rng.randint(0, 6)
    else:
        step_index = rng.randint(1, 4)
        progress_ratio = clamp((step_index - 1) / 3 + rng.uniform(-0.1, 0.15))
        base_time = rng.uniform(2500, 32000)
        base_keys = rng.randint(3, 28)

    profile_mods = {
        "smooth": (0.8, 0.5, 0.4),
        "hesitant": (1.5, 0.7, 0.8),
        "error_prone": (1.2, 2.5, 2.0),
        "dropoff_risk": (1.8, 1.6, 1.4),
        "high_intent": (0.65, 0.35, 0.3),
    }
    time_mult, backspace_mult, error_mult = profile_mods[profile]

    keystrokes = max(0, int(base_keys + rng.randint(-2, 4)))
    backspaces = max(0, int((keystrokes * rng.uniform(0.03, 0.25)) * backspace_mult))
    errors = max(0, int((rng.uniform(0.0, 2.2)) * error_mult))
    focus_count = max(1, int(1 + rng.uniform(0, 6)))
    time_spent = max(200, int(base_time * time_mult))

    fields_touched = max(1, min(8, int(progress_ratio * 8 + rng.uniform(0, 2))))
    session_age_ms = max(time_spent, int(time_spent + rng.uniform(800, 18000)))

    return {
        "time_spent": float(time_spent),
        "keystrokes": float(keystrokes),
        "backspaces": float(backspaces),
        "focus_count": float(focus_count),
        "errors": float(errors),
        "progress_ratio": float(progress_ratio),
        "step_index": float(step_index),
        "fields_touched": float(fields_touched),
        "session_age_ms": float(session_age_ms),
    }


def infer_friction(ctx: Dict[str, float]) -> float:
    return clamp(
        (ctx["time_spent"] / 28000.0) * 0.40
        + (ctx["backspaces"] / 16.0) * 0.35
        + (ctx["errors"] / 6.0) * 0.25
    )


def choose_action(rng: random.Random, phase: str, decision_type: str, ctx: Dict[str, float], profile: str) -> str:
    friction = infer_friction(ctx)
    progress = ctx["progress_ratio"]

    if phase == "pre_form" or decision_type == "card_fit":
        if profile in {"high_intent", "smooth"} and rng.random() < 0.8:
            return "SHOW_CARD_FIT"
        return "NO_ACTION" if rng.random() < 0.65 else "SHOW_CARD_FIT"

    # in_form
    if profile == "dropoff_risk" and progress >= 0.5 and friction >= 0.45:
        return "SHOW_NUDGE"
    if profile == "error_prone" and friction >= 0.5:
        return "MARK_OPTIONAL" if rng.random() < 0.55 else "SHOW_TOOLTIP"
    if profile == "hesitant" and friction >= 0.4:
        return "SHOW_TOOLTIP"
    if profile == "high_intent":
        return "NO_ACTION"

    return rng.choices(
        population=["NO_ACTION", "SHOW_TOOLTIP", "MARK_OPTIONAL", "SHOW_NUDGE"],
        weights=[0.55, 0.2, 0.1, 0.15],
        k=1,
    )[0]


def simulate_outcome(
    rng: random.Random,
    phase: str,
    action: str,
    ctx: Dict[str, float],
) -> Tuple[str, float, float, float, float]:
    friction = infer_friction(ctx)
    progress = ctx["progress_ratio"]

    action_effect = 0.0
    if action == "SHOW_TOOLTIP":
        action_effect = 0.07 if friction > 0.42 else -0.01
    elif action == "MARK_OPTIONAL":
        action_effect = 0.08 if friction > 0.5 else -0.02
    elif action == "SHOW_NUDGE":
        action_effect = 0.08 if progress > 0.45 else -0.05
    elif action == "SHOW_CARD_FIT":
        action_effect = 0.11 if phase == "pre_form" else -0.08

    base_completion = clamp(0.8 - friction * 0.65 + progress * 0.22)
    completion = clamp(base_completion + action_effect + rng.uniform(-0.03, 0.03))
    approval_proxy = clamp(completion * 0.72 + (1 - friction) * 0.2 + rng.uniform(-0.03, 0.03))
    activation = clamp(completion * 0.55 + approval_proxy * 0.35 + rng.uniform(-0.03, 0.03))
    ux_penalty = UX_PENALTY_BY_ACTION.get(action, 0.0)
    reward = clamp(0.35 * completion + 0.2 * approval_proxy + 0.1 * activation - ux_penalty, -1.0, 1.0)
    outcome = "completion" if completion >= 0.5 else "drop_off"
    return outcome, completion, approval_proxy, activation, reward


def build_sample(rng: random.Random, journey: str, idx: int) -> Sample:
    tenant_id = pick_tenant(rng)
    profile = rng.choices(
        population=["smooth", "hesitant", "error_prone", "dropoff_risk", "high_intent"],
        weights=[0.30, 0.18, 0.18, 0.22, 0.12],
        k=1,
    )[0]
    phase = "pre_form" if rng.random() < 0.24 else "in_form"
    decision_type = "card_fit" if phase == "pre_form" else rng.choices(
        population=["abandonment", "quality_guidance", "auto"],
        weights=[0.45, 0.25, 0.30],
        k=1,
    )[0]
    context = generate_context(rng, phase, profile)
    action = choose_action(rng, phase, decision_type, context, profile)
    outcome, completion, approval_proxy, activation, reward = simulate_outcome(rng, phase, action, context)
    session_id = f"seed-{tenant_id}-{idx // 3}"
    return Sample(
        tenant_id=tenant_id,
        journey=journey,
        session_id=session_id,
        phase=phase,
        decision_type=decision_type,
        context=context,
        action=action,
        outcome=outcome,
        completion=completion,
        approval_proxy=approval_proxy,
        activation=activation,
        reward=reward,
    )


def insert_samples(
    mongo_uri: str,
    journey: str,
    rows: int,
    seed: int,
    clear_existing: bool,
) -> Dict[str, object]:
    rng = random.Random(seed)
    now = datetime.now(tz=timezone.utc)
    docs: List[Dict] = []

    action_counter: Counter[str] = Counter()
    tenant_counter: Counter[str] = Counter()
    outcome_counter: Counter[str] = Counter()

    for idx in range(rows):
        sample = build_sample(rng, journey=journey, idx=idx)
        action_counter[sample.action] += 1
        tenant_counter[sample.tenant_id] += 1
        outcome_counter[sample.outcome] += 1

        created_at = now - timedelta(minutes=rng.randint(0, 60 * 24 * 14))
        docs.append({
            "requestId": f"seed-req-{idx}-{seed}",
            "tenantId": sample.tenant_id,
            "journey": sample.journey,
            "sessionId": sample.session_id,
            "createdAt": created_at,
            "updatedAt": created_at,
            "request": {
                "context": sample.context,
                "phase": sample.phase,
                "decision_type": sample.decision_type,
            },
            "ml": {
                "action": sample.action,
                "confidence": round(clamp(sample.reward, 0.0, 1.0), 4),
                "model_version": "seed-policy-local-v1",
            },
            "rule": {
                "ruleId": None,
                "matched": False,
            },
            "experiment": {
                "experimentId": "seed-local",
                "variant": "seeded",
            },
            "response": {
                "action": sample.action,
                "message": "",
                "confidence": round(clamp(sample.reward, 0.0, 1.0), 4),
                "rule_id": None,
                "experiment_variant": "seeded",
                "model_version": "seed-policy-local-v1",
                "scope": {"type": "PAGE", "page": "journey"},
                "metadata": {
                    "seeded": True,
                    "phase": sample.phase,
                    "decision_type": sample.decision_type,
                },
                "latency_ms": rng.randint(20, 140),
            },
            "outcome": sample.outcome,
            "outcome_metrics": {
                "completion": round(sample.completion, 4),
                "approval_proxy": round(sample.approval_proxy, 4),
                "activation": round(sample.activation, 4),
                "ux_penalty": UX_PENALTY_BY_ACTION.get(sample.action, 0.0),
                "reward": round(sample.reward, 4),
            },
        })

    client = pymongo.MongoClient(mongo_uri)
    try:
        db = client.get_default_database()
        decisions = db["decisions"]
        if clear_existing:
            decisions.delete_many({"journey": journey})
        decisions.insert_many(docs, ordered=False)
    finally:
        client.close()

    return {
        "rows_inserted": rows,
        "journey": journey,
        "action_distribution": dict(action_counter),
        "tenant_distribution": dict(tenant_counter),
        "outcome_distribution": dict(outcome_counter),
    }


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Seed local training data for policy model retraining")
    parser.add_argument("--mongo-uri", default="mongodb://localhost:27017/ai-platform")
    parser.add_argument("--journey", default="card-application")
    parser.add_argument("--rows", type=int, default=2500)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--clear-existing", action="store_true")
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    summary = insert_samples(
        mongo_uri=args.mongo_uri,
        journey=args.journey,
        rows=args.rows,
        seed=args.seed,
        clear_existing=args.clear_existing,
    )
    print(json.dumps(summary))


if __name__ == "__main__":
    main()
