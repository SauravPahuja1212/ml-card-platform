"""
train.py — CLI entry point for the AI Decisioning Sidecar training pipeline.

Usage:
    python train.py --journey smart-form
    python train.py --journey checkout --model-type logistic_regression --model-version 2

Requirements: 6.1, 6.3, 6.4, 6.5
"""
import argparse
import json
import sys


def parse_args(argv=None):
    parser = argparse.ArgumentParser(
        description="Train a model for a given journey."
    )
    parser.add_argument(
        "--journey",
        required=True,
        help="Journey name to train on (e.g. smart-form, checkout).",
    )
    parser.add_argument(
        "--model-type",
        default="logistic_regression",
        dest="model_type",
        help="Model type to train (default: logistic_regression).",
    )
    parser.add_argument(
        "--model-version",
        default="1",
        dest="model_version",
        help="Model version string used in the artifact filename (default: 1).",
    )
    return parser.parse_args(argv)


def main(argv=None):
    args = parse_args(argv)

    journey = args.journey
    model_type = args.model_type
    model_version = args.model_version

    try:
        from config.settings import settings
        from pipeline.fetch import fetch_events
        from pipeline.features import engineer_features
        from pipeline.trainer import train
        from pipeline.exporter import export_model
    except Exception as exc:
        print(f"[train] Startup error: {exc}", file=sys.stderr)
        sys.exit(1)

    # Step 1: Fetch events
    try:
        events = fetch_events(journey)
    except Exception as exc:
        print(f"[train] Error fetching events for journey '{journey}': {exc}", file=sys.stderr)
        sys.exit(1)

    # Step 2: No events — warn and exit cleanly (not an error)
    if not events:
        print(f"[train] Warning: no events found for journey '{journey}'. Nothing to train.", file=sys.stderr)
        sys.exit(0)

    # Step 3: Engineer features
    try:
        X, y = engineer_features(events)
    except Exception as exc:
        print(f"[train] Error engineering features: {exc}", file=sys.stderr)
        sys.exit(1)

    if len(y) == 0:
        print(
            f"[train] Warning: no sessions with observed completion/drop_off outcomes for journey '{journey}'.",
            file=sys.stderr,
        )
        sys.exit(0)

    if len(set(y.tolist())) < 2:
        print(
            f"[train] Warning: labeled outcomes contain a single class for journey '{journey}'. Need both completion and drop_off.",
            file=sys.stderr,
        )
        sys.exit(0)

    # Step 4: Train model
    try:
        model, metrics = train(X, y, model_type=model_type)
    except Exception as exc:
        print(f"[train] Error training model: {exc}", file=sys.stderr)
        sys.exit(1)

    # Step 5: Export model artifact
    try:
        artifact_path = export_model(
            model,
            settings.MODEL_PATH,
            journey=journey,
            model_version=model_version,
        )
    except Exception as exc:
        print(f"[train] Error exporting model: {exc}", file=sys.stderr)
        sys.exit(1)

    # Step 6: Print metrics as JSON to stdout
    print(json.dumps({
        "accuracy": metrics["accuracy"],
        "sample_count": metrics["sample_count"],
        "feature_importances": metrics["feature_importances"],
    }))

    # Step 7: Print completion message
    print(f"Training complete. Model saved to {artifact_path}")


if __name__ == "__main__":
    main()
