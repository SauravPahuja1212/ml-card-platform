"""
Unit tests for train.py CLI entry point.

Tests:
  - --journey arg scopes fetch correctly
  - Artifact saved to MODEL_PATH/model_v{version}.pkl
  - Metrics logged to stdout as JSON
  - No events → warning + exit 0
  - Pipeline error → exit 1 with stderr message

Requirements: 6.3, 6.4, 6.5
"""
import json
import os
import sys
import tempfile
from unittest.mock import MagicMock, patch

import numpy as np
import pytest


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _make_events(journey="checkout", n=4):
    """Return a list of minimal event dicts for the given journey.

    Ensures both outcome classes (completion=0 and drop_off=1) are present so
    LogisticRegression can train without raising a single-class error.
    Even-indexed sessions complete; odd-indexed sessions drop off.
    """
    events = []
    for i in range(n):
        if i % 2 == 0:  # completion session
            keystrokes, backspaces, event_type = 110 + i * 5, 4, "completion"
        else:  # drop-off session
            keystrokes, backspaces, event_type = 35 + i, 12, "drop_off"

        session_id = f"s{i}"
        events.append({
            "sessionId": session_id,
            "journey": journey,
            "eventType": "field_change",
            "payload": {
                "field": "annualIncome",
                "features": {
                    "time_spent": 30 + i * 10,
                    "keystrokes": keystrokes,
                    "backspaces": backspaces,
                    "focus_count": 2,
                    "errors": 1 if i % 2 else 0,
                    "step_index": 2,
                    "progress_ratio": 0.4,
                    "session_age_ms": 3000 + i * 100,
                    "fields_touched": 3,
                    "consecutive_valid_inputs": max(1, keystrokes - backspaces),
                    "phase": "in_form",
                },
            },
        })
        events.append({
            "sessionId": session_id,
            "journey": journey,
            "eventType": event_type,
            "payload": {"completed": event_type == "completion"},
        })
    return events


def _run_main(argv, model_path, events=None, model_type="logistic_regression"):
    """
    Run train.main() with mocked pipeline modules.

    Returns (stdout_text, stderr_text, exit_code, mock_fetch).
    """
    if events is None:
        events = _make_events()

    import io
    from contextlib import redirect_stdout, redirect_stderr

    stdout_buf = io.StringIO()
    stderr_buf = io.StringIO()
    exit_code = 0

    mock_settings = MagicMock()
    mock_settings.MODEL_PATH = model_path

    with patch("config.settings.settings", mock_settings), \
         patch("pipeline.fetch.fetch_events", return_value=events) as mock_fetch, \
         redirect_stdout(stdout_buf), \
         redirect_stderr(stderr_buf):
        try:
            import train
            train.main(argv)
        except SystemExit as e:
            exit_code = e.code if e.code is not None else 0

    return stdout_buf.getvalue(), stderr_buf.getvalue(), exit_code, mock_fetch


# ---------------------------------------------------------------------------
# Tests: argument parsing
# ---------------------------------------------------------------------------

class TestArgParsing:
    def test_journey_is_required(self):
        """Missing --journey causes SystemExit."""
        import train
        with pytest.raises(SystemExit):
            train.parse_args([])

    def test_journey_is_captured(self):
        import train
        args = train.parse_args(["--journey", "smart-form"])
        assert args.journey == "smart-form"

    def test_model_type_defaults_to_logistic_regression(self):
        import train
        args = train.parse_args(["--journey", "checkout"])
        assert args.model_type == "logistic_regression"

    def test_model_version_defaults_to_1(self):
        import train
        args = train.parse_args(["--journey", "checkout"])
        assert args.model_version == "1"

    def test_model_type_can_be_overridden(self):
        import train
        args = train.parse_args(["--journey", "checkout", "--model-type", "random_forest"])
        assert args.model_type == "random_forest"

    def test_model_version_can_be_overridden(self):
        import train
        args = train.parse_args(["--journey", "checkout", "--model-version", "2"])
        assert args.model_version == "2"


# ---------------------------------------------------------------------------
# Tests: journey scoping
# ---------------------------------------------------------------------------

class TestJourneyScoping:
    def test_fetch_called_with_journey_arg(self):
        """--journey arg is passed directly to fetch_events."""
        with tempfile.TemporaryDirectory() as tmpdir:
            _, _, _, mock_fetch = _run_main(
                ["--journey", "smart-form"], tmpdir
            )
        mock_fetch.assert_called_once_with("smart-form")

    def test_different_journey_passed_to_fetch(self):
        """Different --journey values are forwarded correctly."""
        with tempfile.TemporaryDirectory() as tmpdir:
            _, _, _, mock_fetch = _run_main(
                ["--journey", "checkout"], tmpdir
            )
        mock_fetch.assert_called_once_with("checkout")


# ---------------------------------------------------------------------------
# Tests: artifact path
# ---------------------------------------------------------------------------

class TestArtifactPath:
    def test_artifact_saved_to_model_path(self):
        """Model artifact is saved inside MODEL_PATH as model_v1.pkl."""
        with tempfile.TemporaryDirectory() as tmpdir:
            stdout, _, exit_code, _ = _run_main(
                ["--journey", "checkout"], tmpdir
            )
            assert exit_code == 0
            assert os.path.isfile(os.path.join(tmpdir, "model_v1.pkl"))

    def test_artifact_version_in_filename(self):
        """--model-version controls the artifact filename."""
        with tempfile.TemporaryDirectory() as tmpdir:
            stdout, _, exit_code, _ = _run_main(
                ["--journey", "checkout", "--model-version", "3"], tmpdir
            )
            assert exit_code == 0
            assert os.path.isfile(os.path.join(tmpdir, "model_v3.pkl"))

    def test_completion_message_contains_artifact_path(self):
        """stdout includes 'Training complete. Model saved to <path>'."""
        with tempfile.TemporaryDirectory() as tmpdir:
            stdout, _, exit_code, _ = _run_main(
                ["--journey", "checkout"], tmpdir
            )
        assert exit_code == 0
        assert "Training complete. Model saved to" in stdout


# ---------------------------------------------------------------------------
# Tests: metrics output
# ---------------------------------------------------------------------------

class TestMetricsOutput:
    def test_metrics_printed_as_json(self):
        """First line of stdout is valid JSON with required metric keys."""
        with tempfile.TemporaryDirectory() as tmpdir:
            stdout, _, exit_code, _ = _run_main(
                ["--journey", "checkout"], tmpdir
            )
        assert exit_code == 0

        # First non-exporter line should be the JSON metrics
        json_line = None
        for line in stdout.splitlines():
            try:
                parsed = json.loads(line)
                json_line = parsed
                break
            except json.JSONDecodeError:
                continue

        assert json_line is not None, f"No JSON found in stdout:\n{stdout}"
        assert "accuracy" in json_line
        assert "sample_count" in json_line
        assert "feature_importances" in json_line

    def test_metrics_accuracy_is_float(self):
        """accuracy in JSON output is a float."""
        with tempfile.TemporaryDirectory() as tmpdir:
            stdout, _, exit_code, _ = _run_main(
                ["--journey", "checkout"], tmpdir
            )
        assert exit_code == 0

        for line in stdout.splitlines():
            try:
                parsed = json.loads(line)
                assert isinstance(parsed["accuracy"], float)
                break
            except (json.JSONDecodeError, KeyError):
                continue

    def test_metrics_sample_count_matches_events(self):
        """sample_count in JSON output equals number of unique sessions in events."""
        events = _make_events(n=5)
        with tempfile.TemporaryDirectory() as tmpdir:
            stdout, _, exit_code, _ = _run_main(
                ["--journey", "checkout"], tmpdir, events=events
            )
        assert exit_code == 0

        for line in stdout.splitlines():
            try:
                parsed = json.loads(line)
                # 5 events with unique session IDs → 5 sessions
                assert parsed["sample_count"] == 5
                break
            except (json.JSONDecodeError, KeyError):
                continue

    def test_metrics_feature_importances_is_list(self):
        """feature_importances in JSON output is a list."""
        with tempfile.TemporaryDirectory() as tmpdir:
            stdout, _, exit_code, _ = _run_main(
                ["--journey", "checkout"], tmpdir
            )
        assert exit_code == 0

        for line in stdout.splitlines():
            try:
                parsed = json.loads(line)
                assert isinstance(parsed["feature_importances"], list)
                break
            except (json.JSONDecodeError, KeyError):
                continue


# ---------------------------------------------------------------------------
# Tests: no events
# ---------------------------------------------------------------------------

class TestNoEvents:
    def test_no_events_exits_zero(self):
        """When fetch returns empty list, exit code is 0 (not an error)."""
        with tempfile.TemporaryDirectory() as tmpdir:
            _, _, exit_code, _ = _run_main(
                ["--journey", "checkout"], tmpdir, events=[]
            )
        assert exit_code == 0

    def test_no_events_prints_warning_to_stderr(self):
        """When no events found, a warning is printed to stderr."""
        with tempfile.TemporaryDirectory() as tmpdir:
            _, stderr, _, _ = _run_main(
                ["--journey", "checkout"], tmpdir, events=[]
            )
        assert "warning" in stderr.lower() or "no events" in stderr.lower()

    def test_no_events_does_not_save_artifact(self):
        """When no events found, no model artifact is written."""
        with tempfile.TemporaryDirectory() as tmpdir:
            _run_main(["--journey", "checkout"], tmpdir, events=[])
            assert not os.path.isfile(os.path.join(tmpdir, "model_v1.pkl"))


# ---------------------------------------------------------------------------
# Tests: error handling
# ---------------------------------------------------------------------------

class TestErrorHandling:
    def test_fetch_error_exits_nonzero(self):
        """If fetch_events raises, exit code is 1."""
        import io
        from contextlib import redirect_stdout, redirect_stderr

        mock_settings = MagicMock()
        mock_settings.MODEL_PATH = "/tmp/unused"

        stdout_buf = io.StringIO()
        stderr_buf = io.StringIO()
        exit_code = 0

        with patch("config.settings.settings", mock_settings), \
             patch("pipeline.fetch.fetch_events", side_effect=Exception("DB down")), \
             redirect_stdout(stdout_buf), \
             redirect_stderr(stderr_buf):
            try:
                import train
                train.main(["--journey", "checkout"])
            except SystemExit as e:
                exit_code = e.code

        assert exit_code == 1
        assert "DB down" in stderr_buf.getvalue() or "error" in stderr_buf.getvalue().lower()

    def test_fetch_error_prints_to_stderr(self):
        """If fetch_events raises, error message goes to stderr."""
        import io
        from contextlib import redirect_stdout, redirect_stderr

        mock_settings = MagicMock()
        mock_settings.MODEL_PATH = "/tmp/unused"

        stderr_buf = io.StringIO()

        with patch("config.settings.settings", mock_settings), \
             patch("pipeline.fetch.fetch_events", side_effect=RuntimeError("connection refused")), \
             redirect_stdout(io.StringIO()), \
             redirect_stderr(stderr_buf):
            try:
                import train
                train.main(["--journey", "checkout"])
            except SystemExit:
                pass

        assert len(stderr_buf.getvalue()) > 0
