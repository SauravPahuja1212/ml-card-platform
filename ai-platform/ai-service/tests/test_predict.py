"""
Unit tests for POST /predict and GET /health endpoints.

Requirements: 5.3, 5.4, 5.5, 11.6
"""

import importlib
from pathlib import Path

import joblib
import numpy as np
import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sklearn.linear_model import LogisticRegression


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _make_dummy_model() -> LogisticRegression:
    X = np.array([[0, 0, 0, 0], [1, 1, 1, 1], [2, 2, 2, 2], [3, 3, 3, 3]])
    y = np.array([0, 0, 1, 1])
    clf = LogisticRegression(max_iter=1000)
    clf.fit(X, y)
    clf.metadata = {"model_version": "v1.0.0"}  # type: ignore[attr-defined]
    return clf


# ---------------------------------------------------------------------------
# Fixtures
# ---------------------------------------------------------------------------

@pytest.fixture()
def seed_model_path(tmp_path) -> Path:
    """Create a temp directory with a valid model_v1.pkl."""
    model = _make_dummy_model()
    model_file = tmp_path / "model_v1.pkl"
    joblib.dump(model, model_file)
    return tmp_path


@pytest.fixture()
def app_with_model(seed_model_path, monkeypatch):
    """Return a FastAPI app with a real model loaded."""
    import app.models.loader as loader_mod

    monkeypatch.setattr("app.config.settings.MODEL_PATH", str(seed_model_path))
    importlib.reload(loader_mod)
    loader_mod.model_registry.clear()
    loader_mod.default_model = None
    loader_mod.policy_model = None
    loader_mod.dropoff_model = None
    loader_mod.model_available = False
    loader_mod.load_models()

    # Re-import main after loader is ready
    from app.main import app
    return app


@pytest.fixture()
def app_no_model(tmp_path, monkeypatch):
    """Return a FastAPI app with NO model loaded (empty model dir)."""
    import app.models.loader as loader_mod

    monkeypatch.setattr("app.config.settings.MODEL_PATH", str(tmp_path))
    importlib.reload(loader_mod)
    loader_mod.model_registry.clear()
    loader_mod.default_model = None
    loader_mod.policy_model = None
    loader_mod.dropoff_model = None
    loader_mod.model_available = False
    # Do NOT call load_models() — leave model_available = False

    from app.main import app
    return app


# ---------------------------------------------------------------------------
# Tests: POST /predict
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_predict_valid_request_returns_200(app_with_model):
    """Valid request with model loaded → 200 with all required fields."""
    async with AsyncClient(
        transport=ASGITransport(app=app_with_model), base_url="http://test"
    ) as client:
        response = await client.post(
            "/predict",
            json={
                "tenantId": "acme",
                "journey": "checkout",
                "context": {
                    "time_spent": 120.0,
                    "keystrokes": 300,
                    "backspaces": 20,
                    "focus_count": 5,
                },
            },
        )

    assert response.status_code == 200
    body = response.json()
    assert "score" in body
    assert "confidence" in body
    assert "action" in body
    assert "model_version" in body
    assert isinstance(body["score"], float)
    assert isinstance(body["confidence"], float)
    assert isinstance(body["action"], str)
    assert isinstance(body["model_version"], str)


@pytest.mark.asyncio
async def test_predict_missing_field_returns_422(app_with_model):
    """Missing required field in context → 422 Unprocessable Entity."""
    async with AsyncClient(
        transport=ASGITransport(app=app_with_model), base_url="http://test"
    ) as client:
        response = await client.post(
            "/predict",
            json={
                "tenantId": "acme",
                "journey": "checkout",
                # context is missing entirely
            },
        )

    assert response.status_code == 422


@pytest.mark.asyncio
async def test_predict_missing_context_field_returns_422(app_with_model):
    """Missing a field inside context → 422."""
    async with AsyncClient(
        transport=ASGITransport(app=app_with_model), base_url="http://test"
    ) as client:
        response = await client.post(
            "/predict",
            json={
                "tenantId": "acme",
                "journey": "checkout",
                "context": {
                    "time_spent": 120.0,
                    # keystrokes, backspaces, focus_count missing
                },
            },
        )

    assert response.status_code == 422


@pytest.mark.asyncio
async def test_predict_model_not_loaded_returns_503(app_no_model):
    """Model not loaded → 503 with detail message."""
    async with AsyncClient(
        transport=ASGITransport(app=app_no_model), base_url="http://test"
    ) as client:
        response = await client.post(
            "/predict",
            json={
                "tenantId": "acme",
                "journey": "checkout",
                "context": {
                    "time_spent": 120.0,
                    "keystrokes": 300,
                    "backspaces": 20,
                    "focus_count": 5,
                },
            },
        )

    assert response.status_code == 503
    assert response.json()["detail"] == "Model not available"


@pytest.mark.asyncio
async def test_policy_predict_without_policy_model_returns_503(app_with_model):
    """Policy scoring request should fail safe when policy model is unavailable."""
    async with AsyncClient(
        transport=ASGITransport(app=app_with_model), base_url="http://test"
    ) as client:
        response = await client.post(
            "/predict",
            json={
                "tenantId": "acme",
                "journey": "checkout",
                "decision_type": "policy",
                "candidate_action": "SHOW_NUDGE",
                "context": {
                    "time_spent": 120.0,
                    "keystrokes": 300,
                    "backspaces": 20,
                    "focus_count": 5,
                },
            },
        )

    assert response.status_code == 503
    assert "policy model" in response.json()["detail"].lower()


# ---------------------------------------------------------------------------
# Tests: GET /health
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_health_returns_200(app_with_model):
    """GET /health → 200 with status, service, timestamp."""
    async with AsyncClient(
        transport=ASGITransport(app=app_with_model), base_url="http://test"
    ) as client:
        response = await client.get("/health")

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["service"] == "ai-service"
    assert "timestamp" in body
