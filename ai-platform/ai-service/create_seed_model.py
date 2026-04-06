"""
create_seed_model.py
--------------------
Creates a RandomForest model trained on realistic behavioral data that
correctly classifies the four demo scenarios:

  Scenario         Metrics pattern                    Expected action
  ─────────────────────────────────────────────────────────────────────
  Normal User      time_spent≥2000, ks≥6, bs/ks<0.3  continue  → NO_ACTION
  Hesitant User    time_spent≥6000, ks≤5, bs/ks<0.3  show_help → SHOW_HELP
  Error-Prone      any time,        ks≥8, bs/ks≥0.4  intervene → SIMPLIFY_FORM
  Near Drop-Off    time_spent≥5000, ks=0              show_help → SHOW_HELP

Usage:
    python create_seed_model.py
    MODEL_PATH=./models python create_seed_model.py
"""

import os
from pathlib import Path

import joblib
import numpy as np
from sklearn.ensemble import RandomForestClassifier

MODEL_PATH = os.environ.get("MODEL_PATH", "/models")
OUTPUT_FILE = Path(MODEL_PATH) / "model_v1.pkl"

# ---------------------------------------------------------------------------
# Class labels (must match predictor.py _score_to_action thresholds)
# We use a 3-class classifier directly:
#   0 = intervene  (SIMPLIFY_FORM)
#   1 = show_help  (SHOW_HELP)
#   2 = continue   (NO_ACTION)
# ---------------------------------------------------------------------------
INTERVENE = 0
SHOW_HELP = 1
CONTINUE  = 2

rng = np.random.default_rng(42)

def jitter(base, scale, n):
    """Add Gaussian noise to a base value."""
    return np.clip(base + rng.normal(0, scale, n), 0, None)

N = 300  # samples per class

# ── Class 2: Normal / engaged user ──────────────────────────────────────────
# Good typing pace, moderate time, low error rate
normal_ts  = jitter(4000,  800, N)   # 2–8s on field
normal_ks  = jitter(10,    3,   N)   # 7–15 keystrokes
normal_bs  = jitter(1,     1,   N)   # 0–3 backspaces
normal_fc  = jitter(1.2,   0.4, N)   # 1–2 focus events
X_normal   = np.column_stack([normal_ts, normal_ks, normal_bs, normal_fc])
y_normal   = np.full(N, CONTINUE)

# ── Class 1: Hesitant / slow user ───────────────────────────────────────────
# Long dwell time, very few keystrokes, low error rate
hesitant_ts = jitter(10000, 2000, N)  # 6–14s on field
hesitant_ks = jitter(3,     1.5, N)   # 1–6 keystrokes
hesitant_bs = jitter(0.5,   0.5, N)   # 0–2 backspaces
hesitant_fc = jitter(2,     0.5, N)   # 1–3 focus events
X_hesitant  = np.column_stack([hesitant_ts, hesitant_ks, hesitant_bs, hesitant_fc])
y_hesitant  = np.full(N, SHOW_HELP)

# ── Class 1: Near drop-off (inactivity) ─────────────────────────────────────
# Long time, zero keystrokes — user stalled
dropoff_ts = jitter(5500, 500, N)   # 5–6.5s
dropoff_ks = jitter(0.3,  0.5, N)  # 0–1 keystrokes
dropoff_bs = jitter(0,    0.2, N)  # 0 backspaces
dropoff_fc = jitter(1,    0.3, N)  # 1 focus event
X_dropoff  = np.column_stack([dropoff_ts, dropoff_ks, dropoff_bs, dropoff_fc])
y_dropoff  = np.full(N, SHOW_HELP)

# ── Class 0: Error-prone user ────────────────────────────────────────────────
# High backspace ratio (≥40% of keystrokes), multiple focus events
error_ts = jitter(6000, 2000, N)   # variable time
error_ks = jitter(14,   4,   N)    # 8–20 keystrokes
# backspaces ≥ 40% of keystrokes
error_bs = error_ks * rng.uniform(0.4, 0.8, N)
error_fc = jitter(3,    1,   N)    # 2–5 focus events
X_error  = np.column_stack([error_ts, error_ks, error_bs, error_fc])
y_error  = np.full(N, INTERVENE)

# ── Combine ──────────────────────────────────────────────────────────────────
X = np.vstack([X_normal, X_hesitant, X_dropoff, X_error])
y = np.concatenate([y_normal, y_hesitant, y_dropoff, y_error])

# Clip negatives from jitter
X = np.clip(X, 0, None)

# ── Train ────────────────────────────────────────────────────────────────────
model = RandomForestClassifier(
    n_estimators=100,
    max_depth=8,
    random_state=42,
    class_weight='balanced',
)
model.fit(X, y)

# Attach metadata
model.metadata = {  # type: ignore[attr-defined]
    "model_version": "v2.0.0",
    "model_type": "action",
    "feature_version": "fb_v1",
}

# ── Verify on scenario anchor points ─────────────────────────────────────────
LABEL_NAMES = {INTERVENE: "intervene", SHOW_HELP: "show_help", CONTINUE: "continue"}
EXPECTED = {
    "Normal User":    ([3000, 8,  1,  1], CONTINUE),
    "Hesitant User":  ([12000, 3, 0,  2], SHOW_HELP),
    "Error-Prone":    ([8000, 15, 10, 3], INTERVENE),
    "Near Drop-Off":  ([5100,  0, 0,  1], SHOW_HELP),
}

print("\n── Scenario verification ──────────────────────────────────────────")
all_ok = True
for name, (features, expected_label) in EXPECTED.items():
    pred = model.predict([features])[0]
    proba = model.predict_proba([features])[0]
    ok = "✓" if pred == expected_label else "✗"
    if pred != expected_label:
        all_ok = False
    print(f"  {ok} {name:20s}  predicted={LABEL_NAMES[pred]:10s}  "
          f"expected={LABEL_NAMES[expected_label]:10s}  "
          f"confidence={max(proba):.2f}")

if not all_ok:
    print("\n⚠  Some scenarios did not predict as expected.")
    print("   The override rules in defaultRules.js will act as a safety net.")
else:
    print("\n✓  All scenarios predict correctly.")

# ── Save ─────────────────────────────────────────────────────────────────────
OUTPUT_FILE.parent.mkdir(parents=True, exist_ok=True)
joblib.dump(model, OUTPUT_FILE)
print(f"\nModel saved to {OUTPUT_FILE}")
