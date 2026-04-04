"""
exporter.py — Serialize and export trained model artifacts.

Requirements: 6.3
"""
import logging
import os
from typing import Any

import joblib

logger = logging.getLogger(__name__)


def export_model(
    model: Any,
    model_path: str,
    journey: str,
    model_version: str = "1",
) -> str:
    """
    Serialize a fitted model to disk using joblib.

    Attaches metadata to the model before saving:
      model.metadata = {"model_version": f"v{model_version}", "journey": journey}

    Args:
        model: The fitted scikit-learn model to export.
        model_path: Directory where the artifact will be saved.
        journey: Journey name, stored in model metadata.
        model_version: Version number string (default "1"). File is named
                       model_v{model_version}.pkl (e.g. model_v1.pkl).

    Returns:
        Full path to the saved artifact.
    """
    os.makedirs(model_path, exist_ok=True)

    # Attach metadata directly to the model object
    model.metadata = {
        "model_version": f"v{model_version}",
        "journey": journey,
    }

    artifact_filename = f"model_v{model_version}.pkl"
    artifact_path = os.path.join(model_path, artifact_filename)

    joblib.dump(model, artifact_path)

    logger.info("Model artifact saved to %s", artifact_path)
    print(f"[exporter] Model artifact saved to {artifact_path}")

    return artifact_path
