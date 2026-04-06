"""
Continuous policy retraining entrypoint (ML-first).

Primary path:
1) fetch real labeled rows from decisions
2) train candidate policy reward model
3) apply quality gates
4) promote candidate as next policy_model_v{N}.pkl
5) optionally trigger AI-service reload endpoint
"""

from __future__ import annotations

import argparse
import json
import os
import re
from pathlib import Path
from typing import Dict, Optional
from urllib import request as urllib_request

import joblib
import pymongo

from train_policy_from_decisions import load_rows, train_and_export


POLICY_FILE_RE = re.compile(r"^policy_model_v(?P<version>\d+)\.pkl$")


def next_policy_version(model_dir: Path) -> int:
    max_version = 0
    if model_dir.exists():
        for entry in model_dir.iterdir():
            match = POLICY_FILE_RE.match(entry.name)
            if match:
                max_version = max(max_version, int(match.group("version")))
    return max_version + 1


def labeled_row_count(mongo_uri: str, journey: str) -> int:
    client = pymongo.MongoClient(mongo_uri)
    try:
        db = client.get_default_database()
        return db["decisions"].count_documents({
            "journey": journey,
            "outcome_metrics.reward": {"$exists": True},
            "response.action": {"$exists": True},
        })
    finally:
        client.close()


def load_champion_metrics(model_dir: Path) -> Optional[Dict]:
    versions = []
    if model_dir.exists():
        for entry in model_dir.iterdir():
            m = POLICY_FILE_RE.match(entry.name)
            if m:
                versions.append((int(m.group("version")), entry))
    if not versions:
        return None
    _, champion_path = sorted(versions, key=lambda x: x[0])[-1]
    artifact = joblib.load(champion_path)
    metadata = getattr(artifact, "metadata", {}) or {}
    metrics = metadata.get("training_metrics")
    if isinstance(metrics, dict):
        return metrics
    return None


def passes_quality_gates(candidate: Dict, champion: Optional[Dict], args: argparse.Namespace) -> tuple[bool, Dict]:
    reasons = []

    if candidate["rows"] < args.min_train_rows:
        reasons.append(f"rows<{args.min_train_rows}")
    if candidate["r2"] < args.min_r2:
        reasons.append(f"r2<{args.min_r2}")
    if candidate["mae"] > args.max_mae:
        reasons.append(f"mae>{args.max_mae}")
    if candidate.get("max_segment_mae_gap", 0.0) > args.max_segment_mae_gap:
        reasons.append(f"segment_gap>{args.max_segment_mae_gap}")

    if champion:
        r2_threshold = champion.get("r2", -1.0) + args.min_r2_uplift
        if candidate["r2"] < r2_threshold:
            reasons.append("r2_regression_vs_champion")
        if candidate["mae"] - args.max_mae_regression > champion.get("mae", 1e9):
            reasons.append("mae_regression_vs_champion")

    return len(reasons) == 0, {
        "passed": len(reasons) == 0,
        "reasons": reasons,
    }


def trigger_reload(reload_url: str, reload_key: str) -> None:
    req = urllib_request.Request(
        reload_url,
        method="POST",
        headers={"Content-Type": "application/json", "X-Model-Reload-Key": reload_key},
        data=b"{}",
    )
    with urllib_request.urlopen(req, timeout=10) as resp:  # nosec B310
        payload = resp.read().decode("utf-8")
        print(f"reload_response={payload}")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Continuous threshold-based policy retraining with promotion gates")
    parser.add_argument("--journey", default="card-application")
    parser.add_argument("--threshold", type=int, default=500, help="minimum labeled rows required to attempt retraining")
    parser.add_argument("--min-rows", type=int, default=500, help="minimum rows to build a training matrix")
    parser.add_argument("--model-dir", type=Path, default=Path("/models"))
    parser.add_argument("--mongo-uri", default=os.getenv("MONGODB_URI", "mongodb://localhost:27017/ai-platform"))
    parser.add_argument("--reload-url", default=os.getenv("AI_MODEL_RELOAD_URL", ""))
    parser.add_argument("--reload-key", default=os.getenv("MODEL_RELOAD_KEY", ""))

    # Promotion gates
    parser.add_argument("--min-train-rows", type=int, default=700)
    parser.add_argument("--min-r2", type=float, default=0.2)
    parser.add_argument("--max-mae", type=float, default=0.16)
    parser.add_argument("--max-segment-mae-gap", type=float, default=0.06)
    parser.add_argument("--min-r2-uplift", type=float, default=-0.02)
    parser.add_argument("--max-mae-regression", type=float, default=0.01)
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    labels = labeled_row_count(args.mongo_uri, args.journey)
    print(json.dumps({"journey": args.journey, "labeled_rows": labels, "threshold": args.threshold}))
    if labels < args.threshold:
        print("skip_training=threshold_not_met")
        return

    version_num = next_policy_version(args.model_dir)
    candidate_path = args.model_dir / f"policy_model_candidate_v{version_num}.pkl"
    final_path = args.model_dir / f"policy_model_v{version_num}.pkl"
    version_label = f"policy-v{version_num}.0.0"

    X, y, segments = load_rows(args.mongo_uri, args.journey, args.min_rows)
    candidate_metrics = train_and_export(
        X=X,
        y=y,
        segments=segments,
        output=candidate_path,
        version=version_label,
    )
    champion_metrics = load_champion_metrics(args.model_dir)
    passed, gate_report = passes_quality_gates(candidate_metrics, champion_metrics, args)

    print(json.dumps({
        "candidate_metrics": candidate_metrics,
        "champion_metrics": champion_metrics,
        "quality_gate": gate_report,
    }))

    if not passed:
        print(f"skip_promotion=quality_gate_failed candidate={candidate_path}")
        return

    candidate_path.replace(final_path)
    print(f"promoted_model={final_path}")

    if args.reload_url:
        trigger_reload(args.reload_url, args.reload_key)


if __name__ == "__main__":
    main()
