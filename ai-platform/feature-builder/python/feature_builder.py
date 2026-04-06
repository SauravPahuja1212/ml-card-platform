from __future__ import annotations

import json
from pathlib import Path
from typing import Dict, Tuple, List


SPEC_PATH = Path(__file__).resolve().parents[1] / "feature_spec.json"
FEATURE_SPEC = json.loads(SPEC_PATH.read_text())
FEATURE_VERSION = FEATURE_SPEC["feature_version"]
FEATURE_NAMES = FEATURE_SPEC["base_features"] + FEATURE_SPEC["derived_features"]


def _to_number(value, fallback: float = 0.0) -> float:
    try:
        n = float(value)
        if n != n:  # NaN
            return float(fallback)
        return n
    except Exception:
        return float(fallback)


def _infer_field_name(context: Dict, scope: Dict | None = None) -> str:
    scope = scope or {}
    for key in ("active_field", "field"):
        v = context.get(key)
        if isinstance(v, str) and v:
            return v
    s_field = scope.get("field")
    if isinstance(s_field, str) and s_field:
        return s_field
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


def build_feature_map(context: Dict | None = None, scope: Dict | None = None) -> Dict[str, float]:
    context = context or {}
    scope = scope or {}

    time_spent = _to_number(context.get("time_spent"), 0.0)
    keystrokes = _to_number(context.get("keystrokes"), 0.0)
    backspaces = _to_number(context.get("backspaces"), 0.0)
    focus_count = _to_number(context.get("focus_count"), 0.0)
    errors = _to_number(context.get("errors"), 0.0)
    progress_ratio = max(0.0, min(1.0, _to_number(context.get("progress_ratio"), 0.0)))
    step_index = max(1.0, _to_number(context.get("step_index", 1.0), 1.0))
    session_age_seconds = max(0.0, _to_number(context.get("session_age_ms"), 0.0) / 1000.0)
    field_name = _infer_field_name(context, scope)
    field_type = _field_type_code(field_name)

    hesitation_score = time_spent + backspaces * 2.0
    typing_speed = keystrokes / max(time_spent, 1.0)
    error_ratio = backspaces / max(keystrokes, 1.0)
    progress_rate = progress_ratio / max(session_age_seconds, 1.0)
    focus_intensity = focus_count / max(keystrokes, 1.0)

    return {
        "time_spent": time_spent,
        "keystrokes": keystrokes,
        "backspaces": backspaces,
        "focus_count": focus_count,
        "errors": errors,
        "progress_ratio": progress_ratio,
        "step_index": step_index,
        "field_type_code": field_type,
        "session_age_seconds": session_age_seconds,
        "hesitation_score": hesitation_score,
        "typing_speed": typing_speed,
        "error_ratio": error_ratio,
        "progress_rate": progress_rate,
        "focus_intensity": focus_intensity,
    }


def build_feature_vector(context: Dict | None = None, scope: Dict | None = None) -> Tuple[str, List[str], List[float], Dict[str, float]]:
    feature_map = build_feature_map(context=context, scope=scope)
    features = [float(feature_map[name]) for name in FEATURE_NAMES]
    return FEATURE_VERSION, FEATURE_NAMES, features, feature_map
