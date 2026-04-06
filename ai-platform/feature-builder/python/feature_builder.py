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


def _phase_code(context: Dict) -> float:
    phase = str(context.get("phase") or "").lower()
    return 0.0 if phase == "pre_form" else 1.0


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
    phase_code = _phase_code(context)
    session_age_seconds = max(0.0, _to_number(context.get("session_age_ms"), 0.0) / 1000.0)
    consecutive_valid_inputs = max(0.0, _to_number(context.get("consecutive_valid_inputs"), 0.0))
    field_name = _infer_field_name(context, scope)
    field_type = _field_type_code(field_name)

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
        "field_type_code": field_type,
        "session_age_seconds": session_age_seconds,
        "hesitation_score": hesitation_score,
        "typing_speed": typing_speed,
        "error_ratio": error_ratio,
        "progress_rate": progress_rate,
        "focus_intensity": focus_intensity,
        "focus_switch_rate": focus_switch_rate,
        "stability_score": stability_score,
    }


def validate_feature_inputs(context: Dict | None = None) -> Dict[str, object]:
    context = context or {}
    errors: List[str] = []
    warnings: List[str] = []

    time_spent = max(0.0, _to_number(context.get("time_spent"), 0.0))
    keystrokes = max(0.0, _to_number(context.get("keystrokes"), 0.0))
    backspaces = max(0.0, _to_number(context.get("backspaces"), 0.0))
    focus_count = max(0.0, _to_number(context.get("focus_count"), 0.0))
    progress_ratio = _to_number(context.get("progress_ratio"), 0.0)

    if time_spent > 0.0 and keystrokes == 0.0:
        warnings.append("suspicious:time_spent_without_keystrokes")
    if backspaces > keystrokes:
        warnings.append("suspicious:backspaces_exceed_keystrokes")
    if focus_count > 0.0 and time_spent == 0.0:
        warnings.append("suspicious:focus_without_time_spent")
    if progress_ratio < 0.0 or progress_ratio > 1.0:
        errors.append("invalid:progress_ratio_out_of_range")
    if time_spent > 120000.0:
        warnings.append("outlier:time_spent")
    if keystrokes > 400.0:
        warnings.append("outlier:keystrokes")

    return {
        "valid": len(errors) == 0,
        "errors": errors,
        "warnings": warnings,
    }


def build_feature_vector(context: Dict | None = None, scope: Dict | None = None) -> Tuple[str, List[str], List[float], Dict[str, float]]:
    feature_map = build_feature_map(context=context, scope=scope)
    features = [float(feature_map[name]) for name in FEATURE_NAMES]
    return FEATURE_VERSION, FEATURE_NAMES, features, feature_map
