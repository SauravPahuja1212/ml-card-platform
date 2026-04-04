"""
trainer.py — Model training for the training pipeline.

Requirements: 6.5, 6.6
"""
from typing import Any, Callable, Dict, Tuple

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score

# Registry of model factory functions keyed by model_type.
# New model types can be added by registering a factory here —
# no changes to train() are required.
_MODEL_REGISTRY: Dict[str, Callable[[], Any]] = {
    "logistic_regression": lambda: LogisticRegression(max_iter=1000, random_state=42),
}


def register_model(model_type: str, factory: Callable[[], Any]) -> None:
    """Register a new model factory function under the given model_type key."""
    _MODEL_REGISTRY[model_type] = factory


def train(
    X: np.ndarray,
    y: np.ndarray,
    model_type: str = "logistic_regression",
) -> Tuple[Any, dict]:
    """
    Train a model on (X, y) and return the fitted model with metrics.

    Args:
        X: Feature matrix of shape (n_samples, n_features).
        y: Label vector of shape (n_samples,).
        model_type: Key into the model registry (default: "logistic_regression").

    Returns:
        Tuple of (fitted_model, metrics_dict) where metrics_dict contains:
          - accuracy (float)
          - sample_count (int)
          - feature_importances (list of floats)
    """
    if model_type not in _MODEL_REGISTRY:
        raise ValueError(
            f"Unknown model_type '{model_type}'. "
            f"Registered types: {list(_MODEL_REGISTRY.keys())}"
        )

    model = _MODEL_REGISTRY[model_type]()
    model.fit(X, y)

    y_pred = model.predict(X)
    accuracy = float(accuracy_score(y, y_pred))
    sample_count = int(len(y))

    # Extract feature importances — use coef_[0] for linear models
    if hasattr(model, "coef_"):
        feature_importances = model.coef_[0].tolist()
    elif hasattr(model, "feature_importances_"):
        feature_importances = model.feature_importances_.tolist()
    else:
        feature_importances = []

    metrics = {
        "accuracy": accuracy,
        "sample_count": sample_count,
        "feature_importances": feature_importances,
    }

    return model, metrics
