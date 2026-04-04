"""
Predictor: extracts features from BehavioralMetrics, runs model inference,
maps the probability score to an action string, and returns a PredictResponse.
"""

from typing import Any

import numpy as np

from app.models.loader import get_model
from app.schemas.request import PredictRequest
from app.schemas.response import PredictResponse

# Action thresholds -----------------------------------------------------------
_THRESHOLD_CONTINUE = 0.7
_THRESHOLD_SHOW_HELP = 0.4

_DEFAULT_MODEL_VERSION = "v1.0.0"


def _extract_features(request: PredictRequest) -> np.ndarray:
    """Return a (1, 4) feature matrix from the request context."""
    ctx = request.context
    return np.array(
        [[ctx.time_spent, ctx.keystrokes, ctx.backspaces, ctx.focus_count]],
        dtype=float,
    )


def _score_to_action(score: float) -> str:
    if score >= _THRESHOLD_CONTINUE:
        return "continue"
    if score >= _THRESHOLD_SHOW_HELP:
        return "show_help"
    return "intervene"


def _get_model_version(model: Any) -> str:
    """Read model_version from metadata if present, else fall back to default."""
    # Support models that carry a metadata dict (e.g. set during training)
    metadata = getattr(model, "metadata", None)
    if isinstance(metadata, dict):
        return str(metadata.get("model_version", _DEFAULT_MODEL_VERSION))
    return _DEFAULT_MODEL_VERSION


def predict(request: PredictRequest) -> PredictResponse:
    """
    Run inference for the given PredictRequest.

    Raises RuntimeError if no model is available for the request.
    """
    model = get_model(request.tenantId, request.journey)
    if model is None:
        raise RuntimeError("No model available for prediction")

    features = _extract_features(request)
    proba = model.predict_proba(features)[0]  # shape: (n_classes,)

    # Positive-class probability is the score; max probability is confidence
    score = float(proba[1]) if len(proba) > 1 else float(proba[0])
    confidence = float(np.max(proba))
    action = _score_to_action(score)
    model_version = _get_model_version(model)

    return PredictResponse(
        score=score,
        confidence=confidence,
        action=action,
        model_version=model_version,
    )
