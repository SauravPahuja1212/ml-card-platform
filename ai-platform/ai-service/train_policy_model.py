"""
train_policy_model.py
---------------------
Trains an expected-reward model for ML-first action policy selection.

Input features: (engineered context + phase + action one-hot)
Target: expected reward

reward = 0.35*completion + 0.20*approval_proxy + 0.10*activation - ux_penalty

Output:
  {MODEL_PATH}/policy_model_v1.pkl
"""

from __future__ import annotations

import os
import sys
from pathlib import Path
from typing import Dict, List

import joblib
import numpy as np
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error, r2_score
from sklearn.model_selection import train_test_split

MODEL_PATH = os.environ.get("MODEL_PATH", "/models")
OUTPUT_FILE = Path(MODEL_PATH) / "policy_model_v1.pkl"

FEATURE_BUILDER_PATH = Path(__file__).resolve().parents[1] / "feature-builder" / "python"
if str(FEATURE_BUILDER_PATH) not in sys.path:
    sys.path.insert(0, str(FEATURE_BUILDER_PATH))

try:
    from feature_builder import FEATURE_NAMES, FEATURE_VERSION, build_feature_map  # type: ignore
except Exception:
    FEATURE_NAMES = [
        "time_spent", "keystrokes", "backspaces", "focus_count", "errors",
        "progress_ratio", "step_index", "phase_code", "field_type_code", "session_age_seconds",
        "hesitation_score", "typing_speed", "error_ratio", "progress_rate", "focus_intensity",
        "focus_switch_rate", "stability_score",
    ]
    FEATURE_VERSION = "fb_v2"

    def build_feature_map(context: Dict, scope: Dict | None = None) -> Dict[str, float]:
        scope = scope or {}
        time_spent = float(context.get("time_spent", 0))
        keystrokes = float(context.get("keystrokes", 0))
        backspaces = float(context.get("backspaces", 0))
        focus_count = float(context.get("focus_count", 0))
        errors = float(context.get("errors", 0))
        progress_ratio = max(0.0, min(1.0, float(context.get("progress_ratio", 0))))
        step_index = max(1.0, float(context.get("step_index", 1)))
        phase_code = 0.0 if context.get("phase") == "pre_form" else 1.0
        session_age_seconds = max(0.0, float(context.get("session_age_ms", 0)) / 1000.0)
        consecutive_valid_inputs = max(0.0, float(context.get("consecutive_valid_inputs", 0)))
        return {
            "time_spent": time_spent,
            "keystrokes": keystrokes,
            "backspaces": backspaces,
            "focus_count": focus_count,
            "errors": errors,
            "progress_ratio": progress_ratio,
            "step_index": step_index,
            "phase_code": phase_code,
            "field_type_code": 0.0,
            "session_age_seconds": session_age_seconds,
            "hesitation_score": time_spent + backspaces * 2.0,
            "typing_speed": keystrokes / max(time_spent, 1.0),
            "error_ratio": backspaces / max(keystrokes, 1.0),
            "progress_rate": progress_ratio / max(session_age_seconds, 1.0),
            "focus_intensity": focus_count / max(keystrokes, 1.0),
            "focus_switch_rate": focus_count / max(time_spent, 1.0),
            "stability_score": consecutive_valid_inputs / max(keystrokes, 1.0),
        }


ACTIONS = ["SHOW_TOOLTIP", "MARK_OPTIONAL", "SHOW_NUDGE", "SHOW_CARD_FIT", "NONE"]
ACTION_UX_PENALTY = {
    "SHOW_TOOLTIP": 0.03,
    "MARK_OPTIONAL": 0.02,
    "SHOW_NUDGE": 0.05,
    "SHOW_CARD_FIT": 0.01,
    "NONE": 0.0,
}
REWARD_WEIGHTS = {"completion": 0.35, "approval_proxy": 0.20, "activation": 0.10}


def _action_effect(action: str, phase: str, friction: float, progress_ratio: float) -> float:
    if action == "SHOW_TOOLTIP":
        return 0.08 if friction > 0.45 else -0.01
    if action == "MARK_OPTIONAL":
        return 0.07 if friction > 0.55 else -0.02
    if action == "SHOW_NUDGE":
        return 0.05 if progress_ratio > 0.4 else -0.03
    if action == "SHOW_CARD_FIT":
        return 0.10 if phase == "pre_form" else -0.08
    return 0.0


def _simulate_outcomes(context: Dict[str, float], action: str, phase: str, rng: np.random.Generator) -> Dict[str, float]:
    time_spent = context["time_spent"]
    backspaces = context["backspaces"]
    keystrokes = max(context["keystrokes"], 1.0)
    errors = context["errors"]
    progress_ratio = context["progress_ratio"]

    friction = min(1.0, (time_spent / 25000.0) * 0.4 + (backspaces / 16.0) * 0.3 + (errors / 5.0) * 0.3)
    base_completion = max(0.05, min(0.98, 0.78 - friction * 0.6 + progress_ratio * 0.18))
    completion = base_completion + _action_effect(action, phase, friction, progress_ratio) + rng.normal(0, 0.03)
    completion = float(max(0.0, min(1.0, completion)))

    approval_proxy = completion * 0.72 + (1.0 - (errors / 6.0)) * 0.22 + rng.normal(0, 0.02)
    approval_proxy = float(max(0.0, min(1.0, approval_proxy)))

    activation = completion * 0.55 + approval_proxy * 0.35 + rng.normal(0, 0.02)
    activation = float(max(0.0, min(1.0, activation)))

    reward = (
        REWARD_WEIGHTS["completion"] * completion
        + REWARD_WEIGHTS["approval_proxy"] * approval_proxy
        + REWARD_WEIGHTS["activation"] * activation
        - ACTION_UX_PENALTY[action]
    )
    reward = float(max(-0.25, min(1.0, reward)))

    return {
        "completion": completion,
        "approval_proxy": approval_proxy,
        "activation": activation,
        "reward": reward,
    }


def _generate_context(rng: np.random.Generator, phase: str) -> Dict[str, float]:
    if phase == "pre_form":
        time_spent = float(rng.uniform(200, 4500))
        keystrokes = float(rng.integers(0, 6))
        progress_ratio = 0.0
        step_index = 1.0
    else:
        time_spent = float(rng.uniform(1000, 30000))
        keystrokes = float(rng.integers(0, 30))
        progress_ratio = float(rng.uniform(0.0, 1.0))
        step_index = float(rng.integers(1, 5))

    backspaces = float(rng.integers(0, 16))
    focus_count = float(rng.integers(1, 8))
    errors = float(rng.integers(0, 5))
    session_age_ms = max(time_spent, float(rng.uniform(1000, 60000)))
    return {
        "time_spent": time_spent,
        "keystrokes": keystrokes,
        "backspaces": backspaces,
        "focus_count": focus_count,
        "errors": errors,
        "progress_ratio": progress_ratio,
        "step_index": step_index,
        "session_age_ms": session_age_ms,
        "consecutive_valid_inputs": max(0.0, keystrokes - backspaces - errors),
        "phase": phase,
    }


def _row_features(context: Dict[str, float], phase: str, action: str) -> List[float]:
    fmap = build_feature_map(context=context, scope={})
    base = [float(fmap[name]) for name in FEATURE_NAMES]
    phase_code = 0.0 if phase == "pre_form" else 1.0
    action_one_hot = [1.0 if action == a else 0.0 for a in ACTIONS]
    return base + [phase_code] + action_one_hot


def main() -> None:
    rng = np.random.default_rng(42)

    rows = []
    targets = []
    for _ in range(2200):
        phase = "pre_form" if rng.random() < 0.28 else "in_form"
        context = _generate_context(rng, phase)
        for action in ACTIONS:
            reward_metrics = _simulate_outcomes(context, action, phase, rng)
            rows.append(_row_features(context, phase, action))
            targets.append(reward_metrics["reward"])

    X = np.array(rows, dtype=float)
    y = np.array(targets, dtype=float)

    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)
    model = RandomForestRegressor(
        n_estimators=240,
        max_depth=12,
        min_samples_leaf=4,
        random_state=42,
        n_jobs=-1,
    )
    model.fit(X_train, y_train)

    pred = model.predict(X_test)
    mae = mean_absolute_error(y_test, pred)
    r2 = r2_score(y_test, pred)
    print(f"\nPolicy model MAE: {mae:.4f}")
    print(f"Policy model R2:  {r2:.4f}")

    model.metadata = {  # type: ignore[attr-defined]
        "model_version": "policy-v1.0.0",
        "model_type": "policy_reward",
        "feature_version": FEATURE_VERSION,
        "action_space": ACTIONS,
        "reward_weights": REWARD_WEIGHTS,
        "ux_penalty": ACTION_UX_PENALTY,
    }

    OUTPUT_FILE.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(model, OUTPUT_FILE)
    print(f"\nPolicy model saved to {OUTPUT_FILE}")


if __name__ == "__main__":
    main()
