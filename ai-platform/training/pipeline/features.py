"""
features.py — Outcome-based feature engineering for the training pipeline.

Key principles:
  - Uses the shared feature builder to keep training/inference consistent.
  - Builds labels from observed outcomes (completion/drop_off), never from
    threshold shortcuts on behavioral features.
  - Keeps additional derived labels (assist_success, struggle, smooth_completion)
    for future policy/effectiveness modeling.
"""
from __future__ import annotations

import sys
from pathlib import Path
from typing import Dict, List, Tuple

import numpy as np

FEATURE_BUILDER_PATH = Path(__file__).resolve().parents[2] / "feature-builder" / "python"
if str(FEATURE_BUILDER_PATH) not in sys.path:
    sys.path.insert(0, str(FEATURE_BUILDER_PATH))

from feature_builder import FEATURE_NAMES, build_feature_map  # type: ignore


def _to_number(value, fallback: float = 0.0) -> float:
    try:
        n = float(value)
        if n != n:  # NaN
            return float(fallback)
        return n
    except Exception:
        return float(fallback)


def _extract_features(event: Dict) -> Dict:
    interaction = event.get("interaction") or {}
    interaction_features = interaction.get("features") or {}
    payload = event.get("payload") or {}
    payload_features = payload.get("features") if isinstance(payload.get("features"), dict) else {}

    return {
        "time_spent": _to_number(
            interaction_features.get("time_spent", payload_features.get("time_spent", payload.get("time_spent", 0)))
        ),
        "keystrokes": _to_number(
            interaction_features.get("keystrokes", payload_features.get("keystrokes", payload.get("keystrokes", 0)))
        ),
        "backspaces": _to_number(
            interaction_features.get("backspaces", payload_features.get("backspaces", payload.get("backspaces", 0)))
        ),
        "focus_count": _to_number(
            interaction_features.get("focus_count", payload_features.get("focus_count", payload.get("focus_count", 0)))
        ),
        "errors": _to_number(
            interaction_features.get("errors", payload_features.get("errors", payload.get("errors", 0)))
        ),
        "step_index": max(
            1.0,
            _to_number(interaction_features.get("step_index", payload_features.get("step_index", payload.get("step_index", 1)))),
        ),
        "progress_ratio": max(
            0.0,
            min(1.0, _to_number(interaction_features.get("progress_ratio", payload_features.get("progress_ratio", payload.get("progress_ratio", 0))))),
        ),
        "session_age_ms": max(
            0.0,
            _to_number(interaction_features.get("session_age_ms", payload_features.get("session_age_ms", payload.get("session_age_ms", 0)))),
        ),
        "fields_touched": max(
            0.0,
            _to_number(interaction_features.get("fields_touched", payload_features.get("fields_touched", payload.get("fields_touched", 0)))),
        ),
        "consecutive_valid_inputs": max(
            0.0,
            _to_number(
                interaction_features.get(
                    "consecutive_valid_inputs",
                    payload_features.get("consecutive_valid_inputs", payload.get("consecutive_valid_inputs", 0)),
                )
            ),
        ),
        "phase": (
            interaction_features.get("phase")
            or payload_features.get("phase")
            or payload.get("phase")
        ),
    }


def _extract_field(event: Dict) -> str:
    interaction = event.get("interaction") or {}
    payload = event.get("payload") or {}
    field = interaction.get("field") or payload.get("field") or payload.get("fieldId") or ""
    return str(field)


def _extract_action_signal(event: Dict) -> Tuple[bool, bool, bool]:
    interaction = event.get("interaction") or {}
    payload = event.get("payload") or {}
    shown = interaction.get("action_shown", payload.get("action_shown", payload.get("action")))
    accepted = interaction.get("action_accepted", payload.get("action_accepted", payload.get("accepted")))
    dismissed = interaction.get("action_dismissed", payload.get("action_dismissed", payload.get("dismissed")))
    return bool(shown), bool(accepted), bool(dismissed)


def _extract_completion(event: Dict) -> Tuple[bool, bool]:
    event_type = str(event.get("eventType") or "")
    payload = event.get("payload") or {}
    interaction = event.get("interaction") or {}

    if event_type == "completion":
        return True, False
    if event_type == "drop_off":
        return False, True

    if payload.get("completed") is True or interaction.get("completed") is True:
        return True, False
    if payload.get("completed") is False or interaction.get("completed") is False:
        return False, True
    return False, False


def engineer_features(events: List[dict]) -> Tuple[np.ndarray, np.ndarray]:
    """
    Build feature matrix and outcome labels from event logs.

    Label y:
      drop_off = 1 if session has observed drop_off outcome, else 0 for completion.
    Sessions without observed completion/drop_off are excluded from training labels.
    """
    sessions: Dict[str, Dict] = {}

    for event in events:
        session_id = str(event.get("sessionId") or "__unknown__")
        extracted = _extract_features(event)
        field = _extract_field(event)
        action_shown, action_accepted, action_dismissed = _extract_action_signal(event)
        completion_observed, dropoff_observed = _extract_completion(event)

        current = sessions.get(session_id)
        if current is None:
            current = {
                "time_spent": 0.0,
                "keystrokes": 0.0,
                "backspaces": 0.0,
                "focus_count": 0.0,
                "errors": 0.0,
                "step_index": 1.0,
                "progress_ratio": 0.0,
                "session_age_ms": 0.0,
                "fields_touched": 0.0,
                "consecutive_valid_inputs": 0.0,
                "phase": "in_form",
                "field": "",
                "action_shown": False,
                "action_accepted": False,
                "action_dismissed": False,
                "completion": False,
                "drop_off": False,
            }
            sessions[session_id] = current

        current["time_spent"] = max(current["time_spent"], extracted["time_spent"])
        current["keystrokes"] += extracted["keystrokes"]
        current["backspaces"] += extracted["backspaces"]
        current["focus_count"] += extracted["focus_count"]
        current["errors"] += extracted["errors"]
        current["step_index"] = max(current["step_index"], extracted["step_index"])
        current["progress_ratio"] = max(current["progress_ratio"], extracted["progress_ratio"])
        current["session_age_ms"] = max(current["session_age_ms"], extracted["session_age_ms"])
        current["fields_touched"] = max(current["fields_touched"], extracted["fields_touched"])
        current["consecutive_valid_inputs"] = max(current["consecutive_valid_inputs"], extracted["consecutive_valid_inputs"])
        if extracted["phase"] in {"pre_form", "in_form"}:
            current["phase"] = extracted["phase"]
        if field:
            current["field"] = field

        current["action_shown"] = current["action_shown"] or action_shown
        current["action_accepted"] = current["action_accepted"] or action_accepted
        current["action_dismissed"] = current["action_dismissed"] or action_dismissed
        current["completion"] = current["completion"] or completion_observed
        current["drop_off"] = current["drop_off"] or dropoff_observed

    if not sessions:
        return np.empty((0, len(FEATURE_NAMES)), dtype=float), np.empty((0,), dtype=int)

    # Build rows only where outcomes exist.
    rows: List[List[float]] = []
    labels: List[int] = []
    session_records: List[Dict] = []
    for session in sessions.values():
        if not session["completion"] and not session["drop_off"]:
            continue
        labels.append(1 if session["drop_off"] else 0)
        session_records.append(session)

    if not session_records:
        return np.empty((0, len(FEATURE_NAMES)), dtype=float), np.empty((0,), dtype=int)

    error_ratios = np.array(
        [s["backspaces"] / max(s["keystrokes"], 1.0) for s in session_records],
        dtype=float,
    )
    time_spent_values = np.array([s["time_spent"] for s in session_records], dtype=float)
    errors_values = np.array([s["errors"] for s in session_records], dtype=float)
    high_error_ratio = float(np.quantile(error_ratios, 0.70))
    high_time_spent = float(np.quantile(time_spent_values, 0.70))
    low_errors = float(np.quantile(errors_values, 0.30))

    # Derived labels are computed here for future policy/effectiveness datasets.
    # They are intentionally outcome-based and never replace completion/drop_off labels.
    for session in session_records:
        completion = 1 if session["completion"] else 0
        error_ratio = session["backspaces"] / max(session["keystrokes"], 1.0)
        session["assist_success"] = 1 if (session["action_shown"] and completion == 1) else 0
        session["struggle"] = 1 if (error_ratio >= high_error_ratio and session["time_spent"] >= high_time_spent) else 0
        session["smooth_completion"] = 1 if (completion == 1 and session["errors"] <= low_errors) else 0

        context = {
            "time_spent": session["time_spent"],
            "keystrokes": session["keystrokes"],
            "backspaces": session["backspaces"],
            "focus_count": session["focus_count"],
            "errors": session["errors"],
            "step_index": session["step_index"],
            "progress_ratio": session["progress_ratio"],
            "session_age_ms": session["session_age_ms"] or session["time_spent"],
            "fields_touched": session["fields_touched"],
            "consecutive_valid_inputs": session["consecutive_valid_inputs"],
            "phase": session["phase"],
            "field": session["field"],
        }
        fmap = build_feature_map(context=context, scope={"field": session["field"]} if session["field"] else {})
        rows.append([float(fmap[name]) for name in FEATURE_NAMES])

    X = np.array(rows, dtype=float)
    y = np.array(labels, dtype=int)
    return X, y
