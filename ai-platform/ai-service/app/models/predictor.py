"""
Predictor: supports multi-model routing, feature-versioned engineered features,
shadow-mode inference, and explainability metadata.
"""

from __future__ import annotations

from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple
import sys

import numpy as np

from app.models.loader import (
    default_model,
    get_model,
    get_model_by_type,
    model_registry,
    shadow_model,
)
from app.schemas.request import PredictRequest
from app.schemas.response import PredictResponse

_DEFAULT_MODEL_VERSION = "v2.0.0"
_FEATURE_VERSION = "fb_v2"
_POLICY_ACTIONS = ["SHOW_TOOLTIP", "MARK_OPTIONAL", "SHOW_NUDGE", "SHOW_CARD_FIT", "NONE"]

# 3-class label -> action
_CLASS_TO_ACTION = {
    0: "intervene",
    1: "show_help",
    2: "continue",
}

# Drop-off risk thresholds
_DROPOFF_HIGH = 0.7
_DROPOFF_MEDIUM = 0.3

# Engineered feature order must match gateway feature-builder spec.
_DEFAULT_ENGINEERED_FEATURE_ORDER = [
    "time_spent",
    "keystrokes",
    "backspaces",
    "focus_count",
    "errors",
    "progress_ratio",
    "step_index",
    "phase_code",
    "field_type_code",
    "session_age_seconds",
    "hesitation_score",
    "typing_speed",
    "error_ratio",
    "progress_rate",
    "focus_intensity",
    "focus_switch_rate",
    "stability_score",
]

_FEATURE_BUILDER_PATH = Path(__file__).resolve().parents[3] / "feature-builder" / "python"
if str(_FEATURE_BUILDER_PATH) not in sys.path:
    sys.path.insert(0, str(_FEATURE_BUILDER_PATH))

try:
    from feature_builder import (  # type: ignore
        FEATURE_NAMES as _SHARED_FEATURE_NAMES,
        FEATURE_VERSION as _SHARED_FEATURE_VERSION,
        build_feature_map as _build_shared_feature_map,
    )
    _ENGINEERED_FEATURE_ORDER = list(_SHARED_FEATURE_NAMES)
    _FEATURE_VERSION = _SHARED_FEATURE_VERSION
    _SHARED_BUILDER_ENABLED = True
except Exception:
    _ENGINEERED_FEATURE_ORDER = list(_DEFAULT_ENGINEERED_FEATURE_ORDER)
    _SHARED_BUILDER_ENABLED = False


def _to_number(value: Any, fallback: float = 0.0) -> float:
    try:
        n = float(value)
        if n != n:  # NaN
            return float(fallback)
        return n
    except Exception:
        return float(fallback)


def _infer_field_name(request: PredictRequest) -> str:
    ctx = request.context
    for key in ("active_field", "field"):
        value = getattr(ctx, key, None)
        if isinstance(value, str) and value:
            return value
    return ""


def _field_type_code(field_name: str) -> float:
    f = str(field_name or "").lower()
    if not f:
        return 0.0
    if "email" in f:
        return 1.0
    if "phone" in f:
        return 2.0
    if "income" in f or "amount" in f:
        return 3.0
    if any(token in f for token in ("identity", "ssn", "ni", "pan")):
        return 4.0
    return 0.0


def _engineer_features_from_context(request: PredictRequest) -> Dict[str, float]:
    ctx = request.context
    time_spent = _to_number(ctx.time_spent)
    keystrokes = _to_number(ctx.keystrokes)
    backspaces = _to_number(ctx.backspaces)
    focus_count = _to_number(ctx.focus_count)
    errors = _to_number(getattr(ctx, "errors", 0))
    progress_ratio = max(0.0, min(1.0, _to_number(getattr(ctx, "progress_ratio", 0))))
    step_index = max(1.0, _to_number(getattr(ctx, "step_index", 1), 1))
    phase_code = 0.0 if getattr(ctx, "phase", None) == "pre_form" else 1.0
    session_age_seconds = max(0.0, _to_number(getattr(ctx, "session_age_ms", 0)) / 1000.0)
    consecutive_valid_inputs = max(0.0, _to_number(getattr(ctx, "consecutive_valid_inputs", 0)))
    field_type_code = _field_type_code(_infer_field_name(request))

    hesitation_score = time_spent + backspaces * 2.0
    typing_speed = keystrokes / max(time_spent, 1.0)
    error_ratio = backspaces / max(keystrokes, 1.0)
    progress_rate = progress_ratio / max(session_age_seconds, 1.0)
    focus_intensity = focus_count / max(keystrokes, 1.0)
    focus_switch_rate = focus_count / max(time_spent, 1.0)
    stability_score = consecutive_valid_inputs / max(keystrokes, 1.0)

    return {
        "time_spent": time_spent,
        "keystrokes": keystrokes,
        "backspaces": backspaces,
        "focus_count": focus_count,
        "errors": errors,
        "progress_ratio": progress_ratio,
        "step_index": step_index,
        "phase_code": phase_code,
        "field_type_code": field_type_code,
        "session_age_seconds": session_age_seconds,
        "hesitation_score": hesitation_score,
        "typing_speed": typing_speed,
        "error_ratio": error_ratio,
        "progress_rate": progress_rate,
        "focus_intensity": focus_intensity,
        "focus_switch_rate": focus_switch_rate,
        "stability_score": stability_score,
    }


def _build_engineered_feature_map(request: PredictRequest) -> Dict[str, float]:
    ctx = request.context
    if hasattr(ctx, "model_dump"):
        context_map = ctx.model_dump(exclude_none=True)  # pydantic v2
    elif hasattr(ctx, "dict"):
        context_map = ctx.dict(exclude_none=True)  # pydantic v1
    else:
        context_map = {}

    if _SHARED_BUILDER_ENABLED:
        merged = {
            name: _to_number(value)
            for name, value in _build_shared_feature_map(context=context_map, scope={}).items()
        }
    else:
        merged = _engineer_features_from_context(request)

    if request.engineered_features:
        for key, value in request.engineered_features.items():
            merged[key] = _to_number(value)
        return merged
    return merged


def _align_feature_vector(model: Any, vector: np.ndarray) -> np.ndarray:
    """Align vector size to model.n_features_in_ for backward compatibility."""
    expected = int(getattr(model, "n_features_in_", vector.shape[1]))
    if expected <= 0:
        return vector
    if vector.shape[1] == expected:
        return vector
    if vector.shape[1] > expected:
        return vector[:, :expected]
    pad = np.zeros((vector.shape[0], expected - vector.shape[1]), dtype=float)
    return np.concatenate([vector, pad], axis=1)


def _get_model_version(model: Any) -> str:
    metadata = getattr(model, "metadata", None)
    if isinstance(metadata, dict):
        return str(metadata.get("model_version", _DEFAULT_MODEL_VERSION))
    return _DEFAULT_MODEL_VERSION


def _is_dropoff_model(model: Any) -> bool:
    metadata = getattr(model, "metadata", None)
    if isinstance(metadata, dict):
        return metadata.get("model_type") == "binary_drop_off"
    return False


def _get_dropoff_model() -> Optional[Any]:
    model = get_model_by_type("binary_drop_off")
    if model is not None:
        return model
    for candidate in model_registry.values():
        if _is_dropoff_model(candidate):
            return candidate
    if default_model and _is_dropoff_model(default_model):
        return default_model
    return None


def _get_action_model(tenant_id: str, journey: str) -> Optional[Any]:
    candidate = get_model(tenant_id, journey)
    if candidate is not None and not _is_dropoff_model(candidate):
        return candidate
    for model in model_registry.values():
        if not _is_dropoff_model(model):
            return model
    if default_model and not _is_dropoff_model(default_model):
        return default_model
    return None


def _get_policy_model() -> Optional[Any]:
    model = get_model_by_type("policy_reward")
    if model is not None:
        return model
    model = get_model_by_type("policy")
    if model is not None:
        return model
    return None


def _action_from_classifier(model: Any, features: np.ndarray) -> Tuple[str, float]:
    proba = model.predict_proba(features)[0]
    n_classes = len(proba)
    confidence = float(np.max(proba))
    if n_classes == 3:
        predicted_class = int(np.argmax(proba))
        return _CLASS_TO_ACTION.get(predicted_class, "continue"), confidence

    # Binary fallback
    score = float(proba[1]) if n_classes > 1 else float(proba[0])
    if score >= 0.7:
        return "continue", score
    if score >= 0.4:
        return "show_help", score
    return "intervene", score


def _explain_linear_model(model: Any, feature_vector: np.ndarray, feature_names: List[str]) -> List[dict]:
    """Return top-3 contributing features using coefficient * feature value."""
    if not hasattr(model, "coef_"):
        return []
    coef = np.asarray(model.coef_)
    if coef.ndim == 1:
        class_coef = coef
    elif coef.ndim == 2 and coef.shape[0] >= 1:
        if coef.shape[0] == 1:
            class_coef = coef[0]
        else:
            if hasattr(model, "predict_proba"):
                predicted_class = int(np.argmax(model.predict_proba(feature_vector)[0]))
            else:
                predicted_class = 0
            class_coef = coef[predicted_class]
    else:
        return []

    values = feature_vector[0]
    size = min(len(values), len(class_coef), len(feature_names))
    if size == 0:
        return []

    contributions: List[Tuple[str, float]] = []
    for idx in range(size):
        impact = float(class_coef[idx]) * float(values[idx])
        contributions.append((feature_names[idx], impact))

    contributions.sort(key=lambda item: abs(item[1]), reverse=True)
    top = contributions[:3]
    return [
        {"feature": name, "impact": f"{impact:+.3f}"}
        for name, impact in top
    ]


def _dropoff_from_model(model: Any, feature_vector: np.ndarray) -> Tuple[Optional[float], Optional[str]]:
    try:
        proba = model.predict_proba(feature_vector)[0]
        risk = float(proba[1]) if len(proba) > 1 else float(proba[0])
        if risk >= _DROPOFF_HIGH:
            level = "HIGH"
        elif risk >= _DROPOFF_MEDIUM:
            level = "MEDIUM"
        else:
            level = "LOW"
        return round(risk, 4), level
    except Exception:
        return None, None


def _abandonment_action_from_risk(risk: float) -> Tuple[str, float]:
    if risk >= 0.75:
        return "show_nudge", risk
    if risk >= 0.5:
        return "show_help", risk
    return "continue", max(0.5, 1 - risk)


def _shadow_prediction(feature_vector: np.ndarray) -> Optional[dict]:
    if shadow_model is None:
        return None
    try:
        aligned = _align_feature_vector(shadow_model, feature_vector)
        action, confidence = _action_from_classifier(shadow_model, aligned)
        return {
            "action": action,
            "confidence": confidence,
            "model_version": _get_model_version(shadow_model),
        }
    except Exception:
        return None


def _phase_code(request: PredictRequest) -> float:
    phase = getattr(request.context, "phase", None)
    if phase == "pre_form":
        return 0.0
    return 1.0


def _policy_feature_vector(engineered: Dict[str, float], request: PredictRequest) -> Tuple[np.ndarray, List[str]]:
    base_names = list(_ENGINEERED_FEATURE_ORDER)
    base_values = [engineered[name] for name in base_names]
    phase_name = "phase_code"
    phase_value = _phase_code(request)

    action = request.candidate_action or "NONE"
    one_hot = [1.0 if action == a else 0.0 for a in _POLICY_ACTIONS]
    action_names = [f"action_{a}" for a in _POLICY_ACTIONS]

    names = base_names + [phase_name] + action_names
    values = base_values + [phase_value] + one_hot
    vector = np.array([values], dtype=float)
    return vector, names


def _predict_policy_reward(model: Any, feature_vector: np.ndarray) -> float:
    aligned = _align_feature_vector(model, feature_vector)
    if hasattr(model, "predict"):
        prediction = model.predict(aligned)
        return float(prediction[0])
    raise RuntimeError("Policy model does not implement predict()")


def predict(request: PredictRequest) -> PredictResponse:
    # Build engineered features with deterministic ordering.
    engineered = _build_engineered_feature_map(request)
    feature_names = list(_ENGINEERED_FEATURE_ORDER)
    feature_vector = np.array([[engineered[name] for name in feature_names]], dtype=float)

    if request.decision_type == "policy":
        policy_model = _get_policy_model()
        if policy_model is None:
            raise RuntimeError("No policy model available for prediction")

        policy_vector, policy_feature_names = _policy_feature_vector(engineered, request)
        expected_reward = _predict_policy_reward(policy_model, policy_vector)
        confidence = max(0.0, min(1.0, expected_reward))
        top_factors = _explain_linear_model(
            policy_model,
            _align_feature_vector(policy_model, policy_vector),
            policy_feature_names,
        )

        return PredictResponse(
            score=confidence,
            confidence=confidence,
            action=request.candidate_action or "NONE",
            model_version=_get_model_version(policy_model),
            message="",
            expected_reward=expected_reward,
            feature_version=request.feature_version or _FEATURE_VERSION,
            top_factors=top_factors,
            shadow=None,
        )

    action_model = _get_action_model(request.tenantId, request.journey)
    if action_model is None:
        raise RuntimeError("No action model available for prediction")

    aligned_action_features = _align_feature_vector(action_model, feature_vector)
    action, confidence = _action_from_classifier(action_model, aligned_action_features)
    model_version = _get_model_version(action_model)

    # Multi-model route: abandonment can use the dedicated risk model for action intent.
    drop_off_risk: Optional[float] = None
    drop_off_confidence: Optional[str] = None
    dropoff_model = _get_dropoff_model()
    if dropoff_model is not None:
        aligned_drop_features = _align_feature_vector(dropoff_model, feature_vector)
        drop_off_risk, drop_off_confidence = _dropoff_from_model(dropoff_model, aligned_drop_features)
        if request.decision_type == "abandonment" and drop_off_risk is not None:
            action, confidence = _abandonment_action_from_risk(drop_off_risk)
            model_version = _get_model_version(dropoff_model)

    messages = {
        "show_help": "It looks like you might need some assistance. Take your time.",
        "intervene": "We've simplified the form to make it easier for you.",
        "show_nudge": "You're almost done. Keep going for a faster decision.",
        "continue": "",
    }

    top_factors = _explain_linear_model(action_model, aligned_action_features, feature_names)
    shadow = _shadow_prediction(feature_vector) if request.shadow_mode else None

    return PredictResponse(
        score=confidence,
        confidence=confidence,
        action=action,
        model_version=model_version,
        message=messages.get(action, ""),
        drop_off_risk=drop_off_risk,
        drop_off_confidence=drop_off_confidence,
        expected_reward=None,
        feature_version=request.feature_version or _FEATURE_VERSION,
        top_factors=top_factors,
        shadow=shadow,
    )
