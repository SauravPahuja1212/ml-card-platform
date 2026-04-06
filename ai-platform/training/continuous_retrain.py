"""
Threshold-based continuous training entrypoint.

- Checks event volume in MongoDB.
- Trains next model version when threshold is met.
- Optionally triggers AI-service model reload endpoint.
"""

from __future__ import annotations

import argparse
import json
import os
import re
from pathlib import Path
from urllib import request as urllib_request

import pymongo

from synthetic_train import train_model


MODEL_FILE_RE = re.compile(r"^model_v(?P<version>\d+)\.pkl$")


def next_model_version(model_dir: Path) -> int:
    max_version = 0
    if model_dir.exists():
        for entry in model_dir.iterdir():
            match = MODEL_FILE_RE.match(entry.name)
            if match:
                max_version = max(max_version, int(match.group("version")))
    return max_version + 1


def event_count(mongo_uri: str, journey: str) -> int:
    client = pymongo.MongoClient(mongo_uri)
    try:
        db = client.get_default_database()
        return db["events"].count_documents({"journey": journey})
    finally:
        client.close()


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
    parser = argparse.ArgumentParser(description="Continuous threshold-based retraining")
    parser.add_argument("--journey", default="card-application")
    parser.add_argument("--threshold", type=int, default=200)
    parser.add_argument("--rows", type=int, default=1200)
    parser.add_argument("--model-dir", type=Path, default=Path("/models"))
    parser.add_argument("--mongo-uri", default=os.getenv("MONGODB_URI", "mongodb://localhost:27017/ai"))
    parser.add_argument("--reload-url", default=os.getenv("AI_MODEL_RELOAD_URL", ""))
    parser.add_argument("--reload-key", default=os.getenv("MODEL_RELOAD_KEY", ""))
    return parser.parse_args()


def main() -> None:
    args = parse_args()

    count = event_count(args.mongo_uri, args.journey)
    print(json.dumps({"journey": args.journey, "event_count": count, "threshold": args.threshold}))

    if count < args.threshold:
        print("skip_training=threshold_not_met")
        return

    version = next_model_version(args.model_dir)
    output_path = train_model(args.rows, version, args.model_dir, seed=42)
    print(f"trained_model={output_path}")

    if args.reload_url:
        trigger_reload(args.reload_url, args.reload_key)


if __name__ == "__main__":
    main()
