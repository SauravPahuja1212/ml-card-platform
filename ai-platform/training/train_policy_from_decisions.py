"""
Train policy reward model from real decision logs.

This script is used by continuous_retrain.py as the primary training path.
It learns expected reward from observed outcomes in the decisions collection.
"""

from __future__ import annotations

import argparse
import json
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
ORDERED_ACTIONS = ["SHOW_TOOLTIP", "MARK_OPTIONAL", "SHOW_NUDGE", "SHOW_CARD_FIT", "NONE"]


def _phase_code(context: Dict) -> float:
    phase = str(context.get("phase") or "in_form")
    return 0.0 if phase == "pre_form" else 1.0


def _action_one_hot(action: str) -> List[float]:
    normalized = "NONE" if action == "NO_ACTION" else action
    return [1.0 if normalized == a else 0.0 for a in ORDERED_ACTIONS]


def _vectorize(context: Dict, action: str) -> List[float]:
    fmap = build_feature_map(context=context, scope={})
    base = [float(fmap[name]) for name in FEATURE_NAMES]
    return base + [_phase_code(context)] + _action_one_hot(action)


def _extract_market(doc: Dict) -> str:
    request = doc.get("request") or {}
    context = request.get("context") or {}
    market = context.get("market") or request.get("market") or "UNKNOWN"
    return str(market).upper()


def load_rows(mongo_uri: str, journey: str, min_rows: int) -> Tuple[np.ndarray, np.ndarray, List[str]]:
    client = pymongo.MongoClient(mongo_uri)
    try:
        db = client.get_default_database()
        cursor = db["decisions"].find({
            "journey": journey,
            "response.action": {"$in": ACTIONS},
            "outcome_metrics.reward": {"$exists": True},
        })
        rows: List[List[float]] = []
        targets: List[float] = []
        segments: List[str] = []
        for doc in cursor:
            context = ((doc.get("request") or {}).get("context") or {})
            action = ((doc.get("response") or {}).get("action") or "NONE")
            reward = (((doc.get("outcome_metrics") or {}).get("reward")))
            if reward is None:
                continue
            rows.append(_vectorize(context, action))
            targets.append(float(reward))
            segments.append(_extract_market(doc))
    finally:
        client.close()

    if len(rows) < min_rows:
        raise RuntimeError(f"Insufficient labeled rows for policy training: {len(rows)} < {min_rows}")
    return np.array(rows, dtype=float), np.array(targets, dtype=float), segments


def _segment_mae(y_true: np.ndarray, y_pred: np.ndarray, segments: List[str], min_segment_rows: int = 20) -> Dict:
    by_segment: Dict[str, float] = {}
    counts: Dict[str, int] = {}
    for idx, segment in enumerate(segments):
        counts[segment] = counts.get(segment, 0) + 1
    for segment, count in counts.items():
        if count < min_segment_rows:
            continue
        mask = np.array([s == segment for s in segments], dtype=bool)
        mae = mean_absolute_error(y_true[mask], y_pred[mask])
        by_segment[segment] = float(mae)

    if len(by_segment) >= 2:
        values = list(by_segment.values())
        max_gap = float(max(values) - min(values))
    else:
        max_gap = 0.0

    return {
        "mae_by_segment": by_segment,
        "max_segment_mae_gap": max_gap,
    }


def train_and_export(
    X: np.ndarray,
    y: np.ndarray,
    segments: List[str],
    output: Path,
    version: str,
) -> Dict[str, object]:
    X_train, X_test, y_train, y_test, seg_train, seg_test = train_test_split(
        X,
        y,
        segments,
        test_size=0.2,
        random_state=42,
    )
    model = RandomForestRegressor(
        n_estimators=220,
        max_depth=12,
        min_samples_leaf=3,
        random_state=42,
        n_jobs=-1,
    )
    model.fit(X_train, y_train)
    pred = model.predict(X_test)
    mae = float(mean_absolute_error(y_test, pred))
    r2 = float(r2_score(y_test, pred))
    segment_metrics = _segment_mae(y_test, pred, list(seg_test))

    report = {
        "rows": int(len(X)),
        "mae": mae,
        "r2": r2,
        "feature_version": FEATURE_VERSION,
        "model_version": version,
        "model_type": "policy_reward",
        "output": str(output),
        **segment_metrics,
    }

    model.metadata = {  # type: ignore[attr-defined]
        "model_version": version,
        "model_type": "policy_reward",
        "feature_version": FEATURE_VERSION,
        "training_metrics": report,
    }

    output.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(model, output)
    return report


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Train ML-first policy model from decisions collection")
    parser.add_argument("--mongo-uri", default="mongodb://localhost:27017/ai-platform")
    parser.add_argument("--journey", default="card-application")
    parser.add_argument("--min-rows", type=int, default=500)
    parser.add_argument("--output", type=Path, default=Path("./models/policy_model_v2.pkl"))
    parser.add_argument("--version", default="policy-v2.0.0")
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    X, y, segments = load_rows(args.mongo_uri, args.journey, args.min_rows)
    report = train_and_export(X, y, segments, args.output, args.version)
    print(json.dumps(report))


if __name__ == "__main__":
    main()

