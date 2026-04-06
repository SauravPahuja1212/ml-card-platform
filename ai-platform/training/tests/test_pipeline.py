"""
Unit tests for the training pipeline modules: fetch, features, trainer, exporter.
"""
import os
import tempfile
from unittest.mock import MagicMock, patch

import joblib
import numpy as np
import pytest

from pipeline.features import engineer_features
from pipeline.trainer import train, register_model
from pipeline.exporter import export_model


# ---------------------------------------------------------------------------
# fetch_events tests
# ---------------------------------------------------------------------------

class TestFetchEvents:
    """Test that fetch_events always scopes queries by journey."""

    def test_fetch_events_queries_by_journey(self):
        """fetch_events must pass journey filter to MongoDB find()."""
        mock_doc = {"sessionId": "s1", "journey": "checkout", "payload": {}}
        mock_cursor = [mock_doc]

        mock_collection = MagicMock()
        mock_collection.find.return_value = mock_cursor

        mock_db = MagicMock()
        mock_db.__getitem__ = MagicMock(return_value=mock_collection)

        mock_client = MagicMock()
        mock_client.get_default_database.return_value = mock_db

        with patch("pipeline.fetch.pymongo.MongoClient", return_value=mock_client):
            from pipeline.fetch import fetch_events
            result = fetch_events("checkout")

        # Verify the query was scoped to the correct journey
        mock_collection.find.assert_called_once_with({"journey": "checkout"})
        assert result == [mock_doc]

    def test_fetch_events_different_journey_uses_different_filter(self):
        """fetch_events uses the journey argument as the filter — not a hardcoded value."""
        mock_collection = MagicMock()
        mock_collection.find.return_value = []

        mock_db = MagicMock()
        mock_db.__getitem__ = MagicMock(return_value=mock_collection)

        mock_client = MagicMock()
        mock_client.get_default_database.return_value = mock_db

        with patch("pipeline.fetch.pymongo.MongoClient", return_value=mock_client):
            from pipeline.fetch import fetch_events
            fetch_events("smart-form")

        mock_collection.find.assert_called_once_with({"journey": "smart-form"})

    def test_fetch_events_returns_list(self):
        """fetch_events returns a list (not a cursor)."""
        mock_collection = MagicMock()
        mock_collection.find.return_value = iter([{"journey": "checkout"}])

        mock_db = MagicMock()
        mock_db.__getitem__ = MagicMock(return_value=mock_collection)

        mock_client = MagicMock()
        mock_client.get_default_database.return_value = mock_db

        with patch("pipeline.fetch.pymongo.MongoClient", return_value=mock_client):
            from pipeline.fetch import fetch_events
            result = fetch_events("checkout")

        assert isinstance(result, list)

    def test_fetch_events_closes_client(self):
        """fetch_events closes the MongoDB client after fetching."""
        mock_collection = MagicMock()
        mock_collection.find.return_value = []

        mock_db = MagicMock()
        mock_db.__getitem__ = MagicMock(return_value=mock_collection)

        mock_client = MagicMock()
        mock_client.get_default_database.return_value = mock_db

        with patch("pipeline.fetch.pymongo.MongoClient", return_value=mock_client):
            from pipeline.fetch import fetch_events
            fetch_events("checkout")

        mock_client.close.assert_called_once()


# ---------------------------------------------------------------------------
# engineer_features tests
# ---------------------------------------------------------------------------

class TestEngineerFeatures:
    """Test outcome-based feature engineering output shape and correctness."""

    def _make_interaction_event(
        self,
        session_id,
        *,
        time_spent=10,
        keystrokes=50,
        backspaces=5,
        focus_count=3,
        errors=0,
        phase="in_form",
    ):
        return {
            "sessionId": session_id,
            "journey": "checkout",
            "eventType": "field_change",
            "payload": {
                "field": "annualIncome",
                "features": {
                    "time_spent": time_spent,
                    "keystrokes": keystrokes,
                    "backspaces": backspaces,
                    "focus_count": focus_count,
                    "errors": errors,
                    "step_index": 2,
                    "progress_ratio": 0.45,
                    "session_age_ms": time_spent + 1000,
                    "fields_touched": 3,
                    "consecutive_valid_inputs": max(1, keystrokes - backspaces),
                    "phase": phase,
                },
            },
        }

    def _make_outcome_event(self, session_id, outcome="completion"):
        return {
            "sessionId": session_id,
            "journey": "checkout",
            "eventType": outcome,
            "payload": {
                "completed": outcome == "completion",
            },
        }

    def test_output_shape_single_session(self):
        events = [
            self._make_interaction_event("s1"),
            self._make_outcome_event("s1", "completion"),
        ]
        X, y = engineer_features(events)

        assert X.ndim == 2
        assert y.ndim == 1
        assert X.shape[0] == y.shape[0] == 1
        assert X.shape[1] > 4

    def test_output_shape_multiple_sessions(self):
        events = [
            self._make_interaction_event("s1"),
            self._make_outcome_event("s1", "completion"),
            self._make_interaction_event("s2"),
            self._make_outcome_event("s2", "drop_off"),
            self._make_interaction_event("s3"),
            self._make_outcome_event("s3", "completion"),
        ]
        X, y = engineer_features(events)

        assert X.shape[0] == 3
        assert y.shape == (3,)

    def test_aggregation_sums_keystrokes_across_events(self):
        from pipeline import features as feature_module

        events = [
            self._make_interaction_event("s1", keystrokes=60),
            self._make_interaction_event("s1", keystrokes=70),
            self._make_outcome_event("s1", "completion"),
        ]
        X, _ = engineer_features(events)

        idx = feature_module.FEATURE_NAMES.index("keystrokes")
        assert X.shape[0] == 1
        assert X[0, idx] == 130

    def test_aggregation_max_time_spent(self):
        from pipeline import features as feature_module

        events = [
            self._make_interaction_event("s1", time_spent=20),
            self._make_interaction_event("s1", time_spent=50),
            self._make_outcome_event("s1", "completion"),
        ]
        X, _ = engineer_features(events)

        idx = feature_module.FEATURE_NAMES.index("time_spent")
        assert X[0, idx] == 50

    def test_label_uses_observed_drop_off_outcome(self):
        events = [
            self._make_interaction_event("s1"),
            self._make_outcome_event("s1", "drop_off"),
        ]
        _, y = engineer_features(events)
        assert y[0] == 1

    def test_label_uses_observed_completion_outcome(self):
        events = [
            self._make_interaction_event("s1"),
            self._make_outcome_event("s1", "completion"),
        ]
        _, y = engineer_features(events)
        assert y[0] == 0

    def test_sessions_without_outcome_are_excluded(self):
        events = [
            self._make_interaction_event("s1"),
            self._make_interaction_event("s2"),
            self._make_outcome_event("s2", "completion"),
        ]
        X, y = engineer_features(events)
        assert X.shape[0] == 1
        assert y.shape[0] == 1

    def test_empty_events_returns_empty_arrays(self):
        X, y = engineer_features([])
        assert X.shape[0] == 0
        assert y.shape == (0,)

    def test_phase_feature_is_derived(self):
        from pipeline import features as feature_module

        events = [
            self._make_interaction_event("s1", phase="pre_form"),
            self._make_outcome_event("s1", "completion"),
        ]
        X, _ = engineer_features(events)
        idx = feature_module.FEATURE_NAMES.index("phase_code")
        assert X[0, idx] == 0


# ---------------------------------------------------------------------------
# trainer tests
# ---------------------------------------------------------------------------

class TestTrainer:
    """Test that train() returns a fitted model and correct metrics dict."""

    def _make_data(self, n=20):
        rng = np.random.default_rng(42)
        X = rng.random((n, 4)) * 200
        y = (X[:, 1] > 100).astype(int)
        return X, y

    def test_returns_tuple_of_model_and_metrics(self):
        """train() returns a 2-tuple (model, metrics)."""
        X, y = self._make_data()
        result = train(X, y)
        assert isinstance(result, tuple)
        assert len(result) == 2

    def test_metrics_has_required_keys(self):
        """Metrics dict contains accuracy, sample_count, feature_importances."""
        X, y = self._make_data()
        _, metrics = train(X, y)

        assert "accuracy" in metrics
        assert "sample_count" in metrics
        assert "feature_importances" in metrics

    def test_metrics_accuracy_is_float_between_0_and_1(self):
        """accuracy is a float in [0, 1]."""
        X, y = self._make_data()
        _, metrics = train(X, y)

        assert isinstance(metrics["accuracy"], float)
        assert 0.0 <= metrics["accuracy"] <= 1.0

    def test_metrics_sample_count_matches_input(self):
        """sample_count equals the number of training samples."""
        X, y = self._make_data(n=30)
        _, metrics = train(X, y)

        assert metrics["sample_count"] == 30

    def test_metrics_feature_importances_is_list(self):
        """feature_importances is a list of floats."""
        X, y = self._make_data()
        _, metrics = train(X, y)

        assert isinstance(metrics["feature_importances"], list)
        assert all(isinstance(v, float) for v in metrics["feature_importances"])

    def test_feature_importances_length_matches_features(self):
        """feature_importances has one entry per feature column."""
        X, y = self._make_data()
        _, metrics = train(X, y)

        assert len(metrics["feature_importances"]) == X.shape[1]

    def test_model_is_fitted(self):
        """Returned model has predict() method and can make predictions."""
        X, y = self._make_data()
        model, _ = train(X, y)

        preds = model.predict(X)
        assert len(preds) == len(y)

    def test_default_model_type_is_logistic_regression(self):
        """Default model_type produces a LogisticRegression instance."""
        from sklearn.linear_model import LogisticRegression
        X, y = self._make_data()
        model, _ = train(X, y)

        assert isinstance(model, LogisticRegression)

    def test_unknown_model_type_raises_value_error(self):
        """Passing an unregistered model_type raises ValueError."""
        X, y = self._make_data()
        with pytest.raises(ValueError, match="Unknown model_type"):
            train(X, y, model_type="nonexistent_model")

    def test_extensible_via_register_model(self):
        """New model types can be registered and used without modifying train()."""
        from sklearn.dummy import DummyClassifier

        register_model("dummy", lambda: DummyClassifier(strategy="most_frequent"))

        X, y = self._make_data()
        model, metrics = train(X, y, model_type="dummy")

        assert isinstance(model, DummyClassifier)
        assert "accuracy" in metrics


# ---------------------------------------------------------------------------
# exporter tests
# ---------------------------------------------------------------------------

class TestExporter:
    """Test that export_model saves the artifact to the correct path."""

    def _make_fitted_model(self):
        from sklearn.linear_model import LogisticRegression
        rng = np.random.default_rng(0)
        X = rng.random((20, 4))
        y = (X[:, 0] > 0.5).astype(int)
        model = LogisticRegression(max_iter=1000, random_state=42)
        model.fit(X, y)
        return model

    def test_saves_file_to_correct_path(self):
        """export_model saves model_v1.pkl inside the given model_path."""
        model = self._make_fitted_model()

        with tempfile.TemporaryDirectory() as tmpdir:
            result_path = export_model(model, tmpdir, journey="checkout")

            expected_path = os.path.join(tmpdir, "model_v1.pkl")
            assert result_path == expected_path
            assert os.path.isfile(expected_path)

    def test_saved_file_is_loadable(self):
        """The saved artifact can be loaded back with joblib."""
        model = self._make_fitted_model()

        with tempfile.TemporaryDirectory() as tmpdir:
            artifact_path = export_model(model, tmpdir, journey="checkout")
            loaded = joblib.load(artifact_path)

        assert hasattr(loaded, "predict")

    def test_model_version_in_filename(self):
        """model_version parameter controls the filename."""
        model = self._make_fitted_model()

        with tempfile.TemporaryDirectory() as tmpdir:
            result_path = export_model(model, tmpdir, journey="checkout",
                                       model_version="2")
            assert result_path.endswith("model_v2.pkl"), result_path
            assert os.path.isfile(result_path)

    def test_metadata_attached_to_model(self):
        """export_model attaches metadata dict to the model before saving."""
        model = self._make_fitted_model()

        with tempfile.TemporaryDirectory() as tmpdir:
            artifact_path = export_model(model, tmpdir, journey="smart-form",
                                         model_version="1")
            loaded = joblib.load(artifact_path)

        assert hasattr(loaded, "metadata")
        assert loaded.metadata["journey"] == "smart-form"
        assert loaded.metadata["model_version"] == "v1"

    def test_creates_directory_if_not_exists(self):
        """export_model creates model_path directory if it doesn't exist."""
        model = self._make_fitted_model()

        with tempfile.TemporaryDirectory() as tmpdir:
            nested_path = os.path.join(tmpdir, "new", "nested", "dir")
            result_path = export_model(model, nested_path, journey="checkout")

            assert os.path.isfile(result_path)

    def test_returns_full_artifact_path(self):
        """export_model returns the full absolute path to the saved file."""
        model = self._make_fitted_model()

        with tempfile.TemporaryDirectory() as tmpdir:
            result_path = export_model(model, tmpdir, journey="checkout")

        assert os.path.isabs(result_path) or result_path.startswith(tmpdir)
        assert result_path.endswith(".pkl")
