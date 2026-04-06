"""
Train policy reward model from real decision logs.

Expected source fields per row:
  - request.context
  - response.action
  - outcome
  - outcome_metrics.reward
"""

from __future__ import annotations

import argparse
from pathlib import Path
from typing import Dict, List, Tuple

import joblib
import numpy as np
import pymongo
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error, r2_score
from sklearn.model_selection import train_test_split

try:
    from ai_platform.feature_builder.python.feature_builder import FEATURE_NAMES, FEATURE_VERSION, build_feature_map  # type: ignore
except Exception:
    import sys
    FEATURE_BUILDER_PATH = Path(__file__).resolve().parents[1] / "feature-builder" / "python"
    if str(FEATURE_BUILDER_PATH) not in sys.path:
        sys.path.insert(0, str(FEATURE_BUILDER_PATH))
    from feature_builder import FEATURE_NAMES, FEATURE_VERSION, build_feature_map  # type: ignore


ACTIONS = ["SHOW_TOOLTIP", "MARK_OPTIONAL", "SHOW_NUDGE", "SHOW_CARD_FIT", "NONE", "NO_ACTION"]


def _phase_code(context: Dict) -> float:
    phase = str(context.get("phase") or "in_form")
    return 0.0 if phase == "pre_form" else 1.0


def _action_one_hot(action: str) -> List[float]:
    normalized = "NONE" if action == "NO_ACTION" else action
    ordered = ["SHOW_TOOLTIP", "MARK_OPTIONAL", "SHOW_NUDGE", "SHOW_CARD_FIT", "NONE"]
    return [1.0 if normalized == a else 0.0 for a in ordered]


def _vectorize(context: Dict, action: str) -> List[float]:
    fmap = build_feature_map(context=context, scope={})
    base = [float(fmap[name]) for name in FEATURE_NAMES]
    return base + [_phase_code(context)] + _action_one_hot(action)


def load_rows(mongo_uri: str, journey: str, min_rows: int) -> Tuple[np.ndarray, np.ndarray]:
    client = pymongo.MongoClient(mongo_uri)
    try:
        db = client.get_default_database()
        cursor = db["decisions"].find({
            "journey": journey,
            "response.action": {"$in": ACTIONS},
            "outcome_metrics.reward": {"$exists": True},
        })
        rows = []
        targets = []
        for doc in cursor:
            context = ((doc.get("request") or {}).get("context") or {})
            action = ((doc.get("response") or {}).get("action") or "NONE")
            reward = (((doc.get("outcome_metrics") or {}).get("reward")))
            if reward is None:
                continue
            rows.append(_vectorize(context, action))
            targets.append(float(reward))
    finally:
        client.close()

    if len(rows) < min_rows:
        raise RuntimeError(f"Insufficient labeled rows for policy training: {len(rows)} < {min_rows}")
    return np.array(rows, dtype=float), np.array(targets, dtype=float)


def train_and_export(X: np.ndarray, y: np.ndarray, output: Path, version: str) -> None:
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)
    model = RandomForestRegressor(
        n_estimators=220,
        max_depth=12,
        min_samples_leaf=3,
        random_state=42,
        n_jobs=-1,
    )
    model.fit(X_train, y_train)
    pred = model.predict(X_test)
    mae = mean_absolute_error(y_test, pred)
    r2 = r2_score(y_test, pred)

    model.metadata = {  # type: ignore[attr-defined]
        "model_version": version,
        "model_type": "policy_reward",
        "feature_version": FEATURE_VERSION,
    }

    output.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(model, output)
    print(f"rows={len(X)}")
    print(f"mae={mae:.4f}")
    print(f"r2={r2:.4f}")
    print(f"model_saved={output}")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Train ML-first policy model from decisions collection")
    parser.add_argument("--mongo-uri", default="mongodb://localhost:27017/ai-platform")
    parser.add_argument("--journey", default="card-application")
    parser.add_argument("--min-rows", type=int, default=500)
    parser.add_argument("--model-dir", type=Path, default=Path("./models"))
    parser.add_argument("--version", default="policy-v2.0.0")
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    X, y = load_rows(args.mongo_uri, args.journey, args.min_rows)
    output = args.model_dir / "policy_model_v2.pkl"
    train_and_export(X, y, output, args.version)


if __name__ == "__main__":
    main()

