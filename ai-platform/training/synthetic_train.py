"""
Synthetic training pipeline for drop-off prediction (short-term bootstrap).

Generates realistic behavioral data with overlapping persona distributions:
  - careful_user
  - confused_user
  - fast_user
  - frustrated_user

Labels are outcome-based (drop_off sampled from completion probability),
not hard-threshold rules on raw metrics.
"""

from __future__ import annotations

import argparse
import math
import sys
from pathlib import Path
from typing import Dict

import joblib
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, confusion_matrix
from sklearn.model_selection import train_test_split


FEATURE_BUILDER_PATH = Path(__file__).resolve().parents[1] / "feature-builder" / "python"
if str(FEATURE_BUILDER_PATH) not in sys.path:
    sys.path.insert(0, str(FEATURE_BUILDER_PATH))

from feature_builder import FEATURE_NAMES, FEATURE_VERSION, build_feature_map  # type: ignore


PERSONAS: Dict[str, Dict[str, float]] = {
    "careful_user": {
        "time_mean": 6500,
        "time_std": 1800,
        "keys_mean": 18,
        "keys_std": 5,
        "backspace_ratio_mean": 0.11,
        "errors_mean": 1.2,
        "focus_mean": 3.0,
        "completion_bias": 0.25,
    },
    "confused_user": {
        "time_mean": 15000,
        "time_std": 3500,
        "keys_mean": 13,
        "keys_std": 6,
        "backspace_ratio_mean": 0.36,
        "errors_mean": 2.6,
        "focus_mean": 4.8,
        "completion_bias": -0.10,
    },
    "fast_user": {
        "time_mean": 2800,
        "time_std": 1100,
        "keys_mean": 20,
        "keys_std": 5,
        "backspace_ratio_mean": 0.07,
        "errors_mean": 0.6,
        "focus_mean": 2.0,
        "completion_bias": 0.35,
    },
    "frustrated_user": {
        "time_mean": 19000,
        "time_std": 4200,
        "keys_mean": 10,
        "keys_std": 5,
        "backspace_ratio_mean": 0.45,
        "errors_mean": 3.2,
        "focus_mean": 5.6,
        "completion_bias": -0.35,
    },
}


def _clip(value: float, low: float, high: float) -> float:
    return max(low, min(high, value))


def _sigmoid(value: float) -> float:
    return 1.0 / (1.0 + math.exp(-value))


def _sample_context(rng: np.random.Generator, persona: str) -> Dict[str, float]:
    cfg = PERSONAS[persona]

    phase = "pre_form" if rng.random() < 0.22 else "in_form"
    step_index = 1.0 if phase == "pre_form" else float(rng.integers(1, 5))
    if phase == "pre_form":
        progress_ratio = _clip(rng.normal(0.05, 0.05), 0.0, 0.2)
    else:
        progress_ratio = _clip(rng.normal((step_index - 1.0) / 3.0, 0.18), 0.0, 1.0)

    time_spent = _clip(rng.normal(cfg["time_mean"], cfg["time_std"]), 300.0, 45000.0)
    keystrokes = _clip(rng.normal(cfg["keys_mean"], cfg["keys_std"]), 0.0, 180.0)
    backspace_ratio = _clip(rng.normal(cfg["backspace_ratio_mean"], 0.09), 0.0, 0.95)
    backspaces = _clip(keystrokes * backspace_ratio + rng.normal(0, 2.0), 0.0, 80.0)
    errors = _clip(rng.normal(cfg["errors_mean"], 1.0), 0.0, 12.0)
    focus_count = _clip(rng.normal(cfg["focus_mean"], 1.6), 1.0, 18.0)
    fields_touched = _clip(rng.normal(1 + progress_ratio * 6, 1.5), 1.0, 12.0)
    session_age_ms = max(time_spent, _clip(time_spent + rng.normal(9000, 3500), 500.0, 70000.0))
    consecutive_valid_inputs = _clip(keystrokes - backspaces - errors, 0.0, 200.0)

    return {
        "time_spent": float(time_spent),
        "keystrokes": float(keystrokes),
        "backspaces": float(backspaces),
        "focus_count": float(focus_count),
        "errors": float(errors),
        "progress_ratio": float(progress_ratio),
        "step_index": float(step_index),
        "session_age_ms": float(session_age_ms),
        "fields_touched": float(fields_touched),
        "consecutive_valid_inputs": float(consecutive_valid_inputs),
        "phase": phase,
        "field": "annualIncome",
    }


def _dropoff_label(rng: np.random.Generator, context: Dict[str, float], persona: str) -> int:
    keystrokes = max(context["keystrokes"], 1.0)
    error_ratio = context["backspaces"] / keystrokes
    friction = (
        (context["time_spent"] / 26000.0) * 0.42
        + error_ratio * 0.33
        + (context["errors"] / 8.0) * 0.25
    )
    friction = _clip(friction + rng.normal(0, 0.06), 0.0, 1.4)
    progress = context["progress_ratio"]
    completion_logit = 1.55 - 2.1 * friction + 0.85 * progress + PERSONAS[persona]["completion_bias"]
    completion_prob = _clip(_sigmoid(completion_logit), 0.02, 0.98)
    completed = bool(rng.binomial(1, completion_prob))
    return 0 if completed else 1


def generate_dataset(total_rows: int, seed: int) -> tuple[np.ndarray, np.ndarray]:
    rng = np.random.default_rng(seed)
    personas = list(PERSONAS.keys())
    weights = np.array([0.28, 0.24, 0.26, 0.22], dtype=float)

    rows = []
    labels = []
    for _ in range(total_rows):
        persona = rng.choice(personas, p=weights)
        context = _sample_context(rng, persona)
        label = _dropoff_label(rng, context, persona)
        fmap = build_feature_map(context=context, scope={"field": context["field"]})
        rows.append([float(fmap[name]) for name in FEATURE_NAMES])
        labels.append(label)

    X = np.array(rows, dtype=float)
    y = np.array(labels, dtype=int)
    return X, y


def train_model(total_rows: int, model_version: int, model_dir: Path, seed: int) -> Path:
    X, y = generate_dataset(total_rows=total_rows, seed=seed)

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=seed, stratify=y
    )

    model = LogisticRegression(
        max_iter=3000,
        random_state=seed,
        class_weight="balanced",
        solver="liblinear",
    )
    model.fit(X_train, y_train)

    y_pred = model.predict(X_test)
    acc = accuracy_score(y_test, y_pred)
    cm = confusion_matrix(y_test, y_pred)

    print(f"rows={X.shape[0]}")
    print(f"accuracy={acc:.4f}")
    print("confusion_matrix=")
    print(cm)

    model.metadata = {  # type: ignore[attr-defined]
        "model_version": f"v{model_version}",
        "model_type": "binary_drop_off",
        "feature_version": FEATURE_VERSION,
        "features": FEATURE_NAMES,
        "classes": ["completed", "drop_off"],
        "personas": list(PERSONAS.keys()),
    }

    model_dir.mkdir(parents=True, exist_ok=True)
    output_path = model_dir / f"model_v{model_version}.pkl"
    joblib.dump(model, output_path)
    print(f"model_saved={output_path}")
    return output_path


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Train synthetic drop-off model")
    parser.add_argument("--rows", type=int, default=1800, help="Total synthetic rows target (1000+ recommended)")
    parser.add_argument("--model-version", type=int, default=1)
    parser.add_argument("--model-dir", type=Path, default=Path("/models"))
    parser.add_argument("--seed", type=int, default=42)
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    if args.rows < 1000:
        raise SystemExit("--rows must be >= 1000")
    train_model(args.rows, args.model_version, args.model_dir, args.seed)


if __name__ == "__main__":
    main()
