"""
train_model.py
--------------
Trains a binary Logistic Regression model to predict drop-off risk.

Features: time_spent, keystrokes, backspaces, focus_count, errors
Label:    drop_off (0 = completes, 1 = drops off)

Usage:
    python train_model.py
    MODEL_PATH=./models python train_model.py

Output:
    {MODEL_PATH}/dropoff_model_v1.pkl
"""

import os
from pathlib import Path

import joblib
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, confusion_matrix
from sklearn.model_selection import train_test_split

MODEL_PATH = os.environ.get("MODEL_PATH", "/models")
OUTPUT_FILE = Path(MODEL_PATH) / "dropoff_model_v1.pkl"

rng = np.random.default_rng(42)
N = 1500  # total samples

# ── Smooth users (drop_off = 0) ──────────────────────────────────────────────
# Fast, confident, few errors
n_smooth = N // 2
smooth = np.column_stack([
    rng.uniform(500,  4000, n_smooth),   # time_spent  (ms) — quick
    rng.integers(6,   20,   n_smooth),   # keystrokes  — normal typing
    rng.integers(0,   2,    n_smooth),   # backspaces  — almost none
    rng.integers(1,   2,    n_smooth),   # focus_count — focused
    rng.integers(0,   1,    n_smooth),   # errors      — no validation errors
])
y_smooth = np.zeros(n_smooth, dtype=int)

# ── High-friction users (drop_off = 1) ───────────────────────────────────────
# Slow, hesitant, many corrections, multiple focus events
n_friction = N - n_smooth
friction = np.column_stack([
    rng.uniform(6000, 30000, n_friction),  # time_spent  — very long dwell
    rng.integers(0,   6,     n_friction),  # keystrokes  — barely typed
    rng.integers(3,   15,    n_friction),  # backspaces  — lots of corrections
    rng.integers(2,   6,     n_friction),  # focus_count — refocused many times
    rng.integers(1,   5,     n_friction),  # errors      — validation failures
])
y_friction = np.ones(n_friction, dtype=int)

# ── Overlap zone (realistic noise) ───────────────────────────────────────────
# Some smooth users have moderate friction and vice versa
n_overlap = N // 5
overlap = np.column_stack([
    rng.uniform(3000, 8000, n_overlap),
    rng.integers(3,   12,   n_overlap),
    rng.integers(1,   6,    n_overlap),
    rng.integers(1,   3,    n_overlap),
    rng.integers(0,   3,    n_overlap),
])
y_overlap = rng.integers(0, 2, n_overlap)

X = np.vstack([smooth, friction, overlap])
y = np.concatenate([y_smooth, y_friction, y_overlap])
X = np.clip(X, 0, None)

# ── Train / test split ────────────────────────────────────────────────────────
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42, stratify=y
)

model = LogisticRegression(max_iter=1000, random_state=42, class_weight="balanced")
model.fit(X_train, y_train)

# ── Evaluation ────────────────────────────────────────────────────────────────
y_pred = model.predict(X_test)
acc = accuracy_score(y_test, y_pred)
cm = confusion_matrix(y_test, y_pred)

print(f"\nAccuracy: {acc:.2f}")
print(f"Confusion Matrix:\n{cm}")

# ── Verify on scenario anchor points ─────────────────────────────────────────
SCENARIOS = {
    "Normal User":    [3000, 8,  1,  1, 0],
    "Hesitant User":  [12000, 3, 0,  2, 0],
    "Error-Prone":    [8000, 15, 10, 3, 2],
    "Near Drop-Off":  [5100,  0, 0,  1, 0],
    "High-Intent":    [1500, 12, 0,  1, 0],
    "Premium User":   [2000, 10, 1,  1, 0],
    "Email Error":    [4000,  8, 5,  2, 3],
}

print("\n── Scenario drop-off risk predictions ──────────────────────────────")
for name, features in SCENARIOS.items():
    proba = model.predict_proba([features])[0]
    risk = proba[1]
    level = "HIGH" if risk >= 0.7 else "MEDIUM" if risk >= 0.4 else "LOW"
    print(f"  {name:20s}  drop_off_risk={risk:.2f}  confidence={level}")

# ── Attach metadata ───────────────────────────────────────────────────────────
model.metadata = {  # type: ignore[attr-defined]
    "model_version": "dropoff-v1.0.0",
    "model_type": "binary_drop_off",
    "feature_version": "fb_v1",
    "features": ["time_spent", "keystrokes", "backspaces", "focus_count", "errors"],
    "classes": ["completes", "drops_off"],
}

# ── Save ──────────────────────────────────────────────────────────────────────
OUTPUT_FILE.parent.mkdir(parents=True, exist_ok=True)
joblib.dump(model, OUTPUT_FILE)
print(f"\nModel saved to {OUTPUT_FILE}")
