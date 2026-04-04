"""
features.py — Feature engineering for the training pipeline.

Requirements: 6.2
"""
from typing import List, Tuple

import numpy as np


def engineer_features(events: List[dict]) -> Tuple[np.ndarray, np.ndarray]:
    """
    Engineer features from raw event documents.

    Aggregates per sessionId:
      - max time_spent
      - sum keystrokes
      - sum backspaces
      - sum focus_count

    Label (y): 1 if keystrokes > 100 and backspaces < 30 (engaged), else 0.

    Args:
        events: List of raw event documents from MongoDB.

    Returns:
        Tuple of (X, y) where:
          X: np.ndarray of shape (n_sessions, 4) with columns
             [time_spent, keystrokes, backspaces, focus_count]
          y: np.ndarray of shape (n_sessions,) with binary labels
    """
    # Aggregate per sessionId
    sessions: dict = {}

    for event in events:
        session_id = event.get("sessionId", "__unknown__")
        payload = event.get("payload", {}) or {}

        time_spent = float(payload.get("time_spent", 0) or 0)
        keystrokes = int(payload.get("keystrokes", 0) or 0)
        backspaces = int(payload.get("backspaces", 0) or 0)
        focus_count = int(payload.get("focus_count", 0) or 0)

        if session_id not in sessions:
            sessions[session_id] = {
                "time_spent": time_spent,
                "keystrokes": keystrokes,
                "backspaces": backspaces,
                "focus_count": focus_count,
            }
        else:
            agg = sessions[session_id]
            agg["time_spent"] = max(agg["time_spent"], time_spent)
            agg["keystrokes"] += keystrokes
            agg["backspaces"] += backspaces
            agg["focus_count"] += focus_count

    if not sessions:
        X = np.empty((0, 4), dtype=float)
        y = np.empty((0,), dtype=int)
        return X, y

    rows = []
    labels = []
    for agg in sessions.values():
        row = [
            agg["time_spent"],
            agg["keystrokes"],
            agg["backspaces"],
            agg["focus_count"],
        ]
        rows.append(row)
        label = 1 if agg["keystrokes"] > 100 and agg["backspaces"] < 30 else 0
        labels.append(label)

    X = np.array(rows, dtype=float)
    y = np.array(labels, dtype=int)
    return X, y
