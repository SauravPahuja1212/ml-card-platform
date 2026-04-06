"""
Unit tests for app/models/loader.py

Requirements: 5.2, 5.4
"""

import importlib
import os
from pathlib import Path
from unittest import mock

import joblib
import numpy as np
import pytest
from sklearn.linear_model import LogisticRegression


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _make_dummy_model() -> LogisticRegression:
    """Return a minimal fitted LogisticRegression usable for predict_proba."""
    X = np.array([[0, 0, 0, 0], [1, 1, 1, 1], [2, 2, 2, 2], [3, 3, 3, 3]])
    y = np.array([0, 0, 1, 1])
    clf = LogisticRegression(max_iter=1000)
    clf.fit(X, y)
    return clf


def _save_model(path: Path, model) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(model, path)


# ---------------------------------------------------------------------------
# Fixtures
# ---------------------------------------------------------------------------

@pytest.fixture(autouse=True)
def reset_loader():
    """Reset loader module state before each test."""
    import app.models.loader as loader_mod
    loader_mod.model_registry.clear()
    loader_mod.default_model = None
    loader_mod.policy_model = None
    loader_mod.dropoff_model = None
    loader_mod.model_available = False
    yield
    loader_mod.model_registry.clear()
    loader_mod.default_model = None
    loader_mod.policy_model = None
    loader_mod.dropoff_model = None
    loader_mod.model_available = False


# ---------------------------------------------------------------------------
# Test: default model loads successfully
# ---------------------------------------------------------------------------

def test_load_models_success(tmp_path, monkeypatch):
    """
    GIVEN a MODEL_PATH containing model_v1.pkl
    WHEN  load_models() is called
    THEN  model_available is True and default_model is set.
    """
    model = _make_dummy_model()
    _save_model(tmp_path / "model_v1.pkl", model)

    monkeypatch.setattr("app.config.settings.MODEL_PATH", str(tmp_path))

    import app.models.loader as loader_mod
    # Reload so the patched settings take effect
    importlib.reload(loader_mod)
    loader_mod.model_registry.clear()
    loader_mod.default_model = None
    loader_mod.model_available = False

    loader_mod.load_models()

    assert loader_mod.model_available is True
    assert loader_mod.default_model is not None


# ---------------------------------------------------------------------------
# Test: tenant+journey model is registered in the registry
# ---------------------------------------------------------------------------

def test_load_models_tenant_journey(tmp_path, monkeypatch):
    """
    GIVEN a MODEL_PATH containing both model_v1.pkl and acme_checkout_model.pkl
    WHEN  load_models() is called
    THEN  model_registry contains the key ('acme', 'checkout').
    """
    model = _make_dummy_model()
    _save_model(tmp_path / "model_v1.pkl", model)
    _save_model(tmp_path / "acme_checkout_model.pkl", model)

    monkeypatch.setattr("app.config.settings.MODEL_PATH", str(tmp_path))

    import app.models.loader as loader_mod
    importlib.reload(loader_mod)
    loader_mod.model_registry.clear()
    loader_mod.default_model = None
    loader_mod.model_available = False

    loader_mod.load_models()

    assert ("acme", "checkout") in loader_mod.model_registry
    assert loader_mod.model_available is True


# ---------------------------------------------------------------------------
# Test: missing model artifact → model_available is False
# ---------------------------------------------------------------------------

def test_load_models_missing_artifact(tmp_path, monkeypatch):
    """
    GIVEN a MODEL_PATH that exists but contains no .pkl files
    WHEN  load_models() is called
    THEN  model_available is False.
    """
    monkeypatch.setattr("app.config.settings.MODEL_PATH", str(tmp_path))

    import app.models.loader as loader_mod
    importlib.reload(loader_mod)
    loader_mod.model_registry.clear()
    loader_mod.default_model = None
    loader_mod.model_available = False

    loader_mod.load_models()

    assert loader_mod.model_available is False
    assert loader_mod.default_model is None


# ---------------------------------------------------------------------------
# Test: MODEL_PATH directory does not exist → model_available is False
# ---------------------------------------------------------------------------

def test_load_models_path_not_found(tmp_path, monkeypatch):
    """
    GIVEN a MODEL_PATH that does not exist on disk
    WHEN  load_models() is called
    THEN  model_available is False.
    """
    nonexistent = tmp_path / "does_not_exist"
    monkeypatch.setattr("app.config.settings.MODEL_PATH", str(nonexistent))

    import app.models.loader as loader_mod
    importlib.reload(loader_mod)
    loader_mod.model_registry.clear()
    loader_mod.default_model = None
    loader_mod.model_available = False

    loader_mod.load_models()

    assert loader_mod.model_available is False


# ---------------------------------------------------------------------------
# Test: get_model falls back to default when no tenant-specific model exists
# ---------------------------------------------------------------------------

def test_get_model_fallback_to_default(tmp_path, monkeypatch):
    """
    GIVEN only a default model is loaded (no tenant-specific artifact)
    WHEN  get_model('unknown_tenant', 'unknown_journey') is called
    THEN  the default model is returned.
    """
    model = _make_dummy_model()
    _save_model(tmp_path / "model_v1.pkl", model)

    monkeypatch.setattr("app.config.settings.MODEL_PATH", str(tmp_path))

    import app.models.loader as loader_mod
    importlib.reload(loader_mod)
    loader_mod.model_registry.clear()
    loader_mod.default_model = None
    loader_mod.model_available = False

    loader_mod.load_models()

    result = loader_mod.get_model("unknown_tenant", "unknown_journey")
    assert result is not None


# ---------------------------------------------------------------------------
# Test: get_model returns None when no model is available at all
# ---------------------------------------------------------------------------

def test_get_model_returns_none_when_unavailable(tmp_path, monkeypatch):
    """
    GIVEN no models are loaded
    WHEN  get_model() is called
    THEN  None is returned.
    """
    monkeypatch.setattr("app.config.settings.MODEL_PATH", str(tmp_path))

    import app.models.loader as loader_mod
    importlib.reload(loader_mod)
    loader_mod.model_registry.clear()
    loader_mod.default_model = None
    loader_mod.model_available = False

    result = loader_mod.get_model("any_tenant", "any_journey")
    assert result is None
