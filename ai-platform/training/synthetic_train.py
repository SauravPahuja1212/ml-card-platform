"""
Synthetic training pipeline for drop-off prediction.

Generates 1000+ synthetic behavioral rows across user archetypes:
  - smooth users
  - hesitant users
  - error-prone users
  - drop-off users

Trains a LogisticRegression model on:
  [time_spent, keystrokes, backspaces, focus_count, errors]
Label:
  drop_off (1=abandoned, 0=completed)
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

import joblib
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, confusion_matrix
from sklearn.model_selection import train_test_split


FEATURE_BUILDER_PATH = Path(__file__).resolve().parents[1] / "feature-builder" / "python"
if str(FEATURE_BUILDER_PATH) not in sys.path:
    sys.path.insert(0, str(FEATURE_BUILDER_PATH))

from feature_builder import FEATURE_NAMES, FEATURE_VERSION, build_feature_map  # type: ignore


def _build_segment(rng: np.random.Generator, rows: int, profile: str) -> tuple[np.ndarray, np.ndarray]:
    if profile == "smooth":
        x = np.column_stack([
            rng.uniform(800, 3500, rows),
            rng.integers(8, 22, rows),
            rng.integers(0, 2, rows),
            rng.integers(1, 3, rows),
            rng.integers(0, 1, rows),
        ])
        y = np.zeros(rows, dtype=int)
        return x, y

    if profile == "hesitant":
        x = np.column_stack([
            rng.uniform(5000, 15000, rows),
            rng.integers(1, 8, rows),
            rng.integers(0, 3, rows),
            rng.integers(2, 5, rows),
            rng.integers(0, 2, rows),
        ])
        y = rng.binomial(1, 0.45, rows).astype(int)
        return x, y

    if profile == "error_prone":
        x = np.column_stack([
            rng.uniform(3000, 12000, rows),
            rng.integers(6, 20, rows),
            rng.integers(4, 14, rows),
            rng.integers(2, 6, rows),
            rng.integers(1, 5, rows),
        ])
        y = rng.binomial(1, 0.65, rows).astype(int)
        return x, y

    # drop_off
    x = np.column_stack([
        rng.uniform(6000, 30000, rows),
        rng.integers(0, 6, rows),
        rng.integers(3, 16, rows),
        rng.integers(2, 7, rows),
        rng.integers(1, 6, rows),
    ])
    y = np.ones(rows, dtype=int)
    return x, y


def generate_dataset(total_rows: int, seed: int) -> tuple[np.ndarray, np.ndarray]:
    rng = np.random.default_rng(seed)
    rows_per_segment = max(total_rows // 4, 250)

    segments = [
        _build_segment(rng, rows_per_segment, "smooth"),
        _build_segment(rng, rows_per_segment, "hesitant"),
        _build_segment(rng, rows_per_segment, "error_prone"),
        _build_segment(rng, rows_per_segment, "drop_off"),
    ]

    x = np.vstack([s[0] for s in segments])
    y = np.concatenate([s[1] for s in segments])

    # Mild overlap noise for realism.
    noise = np.column_stack([
        rng.uniform(2000, 8000, rows_per_segment),
        rng.integers(3, 10, rows_per_segment),
        rng.integers(1, 8, rows_per_segment),
        rng.integers(1, 4, rows_per_segment),
        rng.integers(0, 3, rows_per_segment),
    ])
    noise_y = rng.binomial(1, 0.5, rows_per_segment).astype(int)

    x = np.vstack([x, noise])
    y = np.concatenate([y, noise_y])

    x = np.clip(x, 0, None)

    # Apply centralized feature engineering to guarantee training/inference consistency.
    engineered_rows = []
    for row in x:
        context = {
            "time_spent": float(row[0]),
            "keystrokes": float(row[1]),
            "backspaces": float(row[2]),
            "focus_count": float(row[3]),
            "errors": float(row[4]),
            # Synthetic priors for progression-aware features:
            "step_index": float(1 + ((row[1] + row[3]) % 4)),
            "progress_ratio": float(min(1.0, max(0.0, (row[1] / max(row[0], 1.0)) * 25))),
            "session_age_ms": float(row[0]),
        }
        fmap = build_feature_map(context=context, scope={})
        engineered_rows.append([float(fmap[name]) for name in FEATURE_NAMES])

    return np.array(engineered_rows, dtype=float), y


def train_model(total_rows: int, model_version: int, model_dir: Path, seed: int) -> Path:
    x, y = generate_dataset(total_rows=total_rows, seed=seed)

    x_train, x_test, y_train, y_test = train_test_split(
        x, y, test_size=0.2, random_state=seed, stratify=y
    )

    model = LogisticRegression(max_iter=1000, random_state=seed, class_weight="balanced")
    model.fit(x_train, y_train)

    y_pred = model.predict(x_test)
    acc = accuracy_score(y_test, y_pred)
    cm = confusion_matrix(y_test, y_pred)

    print(f"rows={x.shape[0]}")
    print(f"accuracy={acc:.4f}")
    print("confusion_matrix=")
    print(cm)

    model.metadata = {  # type: ignore[attr-defined]
        "model_version": f"v{model_version}",
        "model_type": "binary_drop_off",
        "feature_version": FEATURE_VERSION,
        "features": FEATURE_NAMES,
        "classes": ["completed", "drop_off"],
    }

    model_dir.mkdir(parents=True, exist_ok=True)
    output_path = model_dir / f"model_v{model_version}.pkl"
    joblib.dump(model, output_path)
    print(f"model_saved={output_path}")
    return output_path


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Train synthetic drop-off model")
    parser.add_argument("--rows", type=int, default=1200, help="Total synthetic rows target (1000+ recommended)")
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
