"""
train_model.py
--------------
Trains a binary Logistic Regression drop-off model using the shared feature
builder so inference and training stay aligned.

Output:
    {MODEL_PATH}/dropoff_model_v1.pkl
"""

from __future__ import annotations

import os
import sys
from pathlib import Path
from typing import Dict

import joblib
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, confusion_matrix
from sklearn.model_selection import train_test_split

MODEL_PATH = os.environ.get("MODEL_PATH", "/models")
OUTPUT_FILE = Path(MODEL_PATH) / "dropoff_model_v1.pkl"

FEATURE_BUILDER_PATH = Path(__file__).resolve().parents[1] / "feature-builder" / "python"
if str(FEATURE_BUILDER_PATH) not in sys.path:
    sys.path.insert(0, str(FEATURE_BUILDER_PATH))

from feature_builder import FEATURE_NAMES, FEATURE_VERSION, build_feature_map  # type: ignore

rng = np.random.default_rng(42)


def _clip(value: float, low: float, high: float) -> float:
    return max(low, min(high, value))


def _sample_context(profile: str) -> Dict[str, float]:
    phase = "pre_form" if rng.random() < 0.2 else "in_form"
    if profile == "smooth":
        time_spent = _clip(rng.normal(4200, 1200), 300, 25000)
        keystrokes = _clip(rng.normal(20, 5), 0, 180)
        backspaces = _clip(rng.normal(2.2, 1.4), 0, 60)
        errors = _clip(rng.normal(0.6, 0.5), 0, 10)
        focus_count = _clip(rng.normal(2.5, 1.2), 1, 14)
    elif profile == "hesitant":
        time_spent = _clip(rng.normal(13000, 3200), 500, 45000)
        keystrokes = _clip(rng.normal(11, 5), 0, 180)
        backspaces = _clip(rng.normal(5.5, 2.5), 0, 60)
        errors = _clip(rng.normal(1.8, 1.1), 0, 10)
        focus_count = _clip(rng.normal(4.2, 1.8), 1, 18)
    else:  # error_prone
        time_spent = _clip(rng.normal(10500, 2800), 500, 45000)
        keystrokes = _clip(rng.normal(16, 6), 0, 180)
        backspaces = _clip(rng.normal(10.5, 3.2), 0, 80)
        errors = _clip(rng.normal(3.0, 1.4), 0, 12)
        focus_count = _clip(rng.normal(5.3, 2.0), 1, 18)

    step_index = 1.0 if phase == "pre_form" else float(rng.integers(1, 5))
    progress_ratio = _clip((step_index - 1.0) / 3.0 + rng.normal(0, 0.15), 0.0, 1.0)
    session_age_ms = max(time_spent, _clip(time_spent + rng.normal(9000, 3500), 500, 70000))
    consecutive_valid_inputs = _clip(keystrokes - backspaces - errors, 0.0, 220.0)

    return {
        "time_spent": float(time_spent),
        "keystrokes": float(keystrokes),
        "backspaces": float(backspaces),
        "focus_count": float(focus_count),
        "errors": float(errors),
        "step_index": float(step_index),
        "progress_ratio": float(progress_ratio),
        "session_age_ms": float(session_age_ms),
        "fields_touched": float(max(1.0, progress_ratio * 7.0)),
        "consecutive_valid_inputs": float(consecutive_valid_inputs),
        "phase": phase,
        "field": "annualIncome",
    }


def _dropoff_probability(context: Dict[str, float]) -> float:
    keystrokes = max(context["keystrokes"], 1.0)
    error_ratio = context["backspaces"] / keystrokes
    friction = _clip(
        (context["time_spent"] / 26000.0) * 0.42
        + error_ratio * 0.35
        + (context["errors"] / 8.0) * 0.23
        + rng.normal(0, 0.05),
        0.0,
        1.4,
    )
    completion_prob = 1.0 / (1.0 + np.exp(-(1.45 - 2.05 * friction + context["progress_ratio"] * 0.8)))
    return float(_clip(1.0 - completion_prob, 0.02, 0.98))


def main() -> None:
    n_rows = 2200
    profiles = rng.choice(["smooth", "hesitant", "error_prone"], size=n_rows, p=[0.42, 0.31, 0.27])

    rows = []
    labels = []
    for profile in profiles:
        context = _sample_context(str(profile))
        dropoff_prob = _dropoff_probability(context)
        label = int(rng.binomial(1, dropoff_prob))
        fmap = build_feature_map(context=context, scope={"field": context["field"]})
        rows.append([float(fmap[name]) for name in FEATURE_NAMES])
        labels.append(label)

    X = np.array(rows, dtype=float)
    y = np.array(labels, dtype=int)

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    model = LogisticRegression(
        max_iter=3000,
        random_state=42,
        class_weight="balanced",
        solver="liblinear",
    )
    model.fit(X_train, y_train)

    y_pred = model.predict(X_test)
    acc = accuracy_score(y_test, y_pred)
    cm = confusion_matrix(y_test, y_pred)

    print(f"\nAccuracy: {acc:.4f}")
    print(f"Confusion Matrix:\n{cm}")

    model.metadata = {  # type: ignore[attr-defined]
        "model_version": "dropoff-v1.1.0",
        "model_type": "binary_drop_off",
        "feature_version": FEATURE_VERSION,
        "features": FEATURE_NAMES,
        "classes": ["completed", "drop_off"],
    }

    OUTPUT_FILE.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(model, OUTPUT_FILE)
    print(f"\nModel saved to {OUTPUT_FILE}")


if __name__ == "__main__":
    main()
