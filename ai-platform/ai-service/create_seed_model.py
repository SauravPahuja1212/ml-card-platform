"""
create_seed_model.py
--------------------
Creates a simple LogisticRegression model trained on synthetic data and saves
it to MODEL_PATH/model_v1.pkl (defaults to /models/model_v1.pkl).

Usage:
    python create_seed_model.py
    MODEL_PATH=/tmp/models python create_seed_model.py
"""

import os
import sys
from pathlib import Path

import joblib
import numpy as np
from sklearn.linear_model import LogisticRegression

MODEL_PATH = os.environ.get("MODEL_PATH", "/models")
OUTPUT_FILE = Path(MODEL_PATH) / "model_v1.pkl"

# ---------------------------------------------------------------------------
# Synthetic training data
# Features: [time_spent, keystrokes, backspaces, focus_count]
# Label   : 1 = engaged (continue), 0 = struggling (intervene/show_help)
# ---------------------------------------------------------------------------
rng = np.random.default_rng(42)

n_samples = 200
X = np.column_stack([
    rng.uniform(0, 300, n_samples),    # time_spent  (seconds)
    rng.integers(0, 500, n_samples),   # keystrokes
    rng.integers(0, 100, n_samples),   # backspaces
    rng.integers(0, 20, n_samples),    # focus_count
])

# Simple heuristic label: high keystrokes + low backspaces → engaged
y = ((X[:, 1] > 200) & (X[:, 2] < 40)).astype(int)

model = LogisticRegression(max_iter=1000, random_state=42)
model.fit(X, y)

# Attach lightweight metadata so the predictor can read model_version
model.metadata = {"model_version": "v1.0.0"}  # type: ignore[attr-defined]

# ---------------------------------------------------------------------------
# Save
# ---------------------------------------------------------------------------
OUTPUT_FILE.parent.mkdir(parents=True, exist_ok=True)
joblib.dump(model, OUTPUT_FILE)
print(f"Seed model saved to {OUTPUT_FILE}")
