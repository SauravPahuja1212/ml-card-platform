"""
FastAPI application entry point.

Startup sequence (lifespan):
  1. load_models() — scan MODEL_PATH and populate the model registry.

Routers registered:
  - POST /predict  — predict router  (Task 11: app/routers/predict.py)
  - GET  /health   — health router   (Task 11: app/routers/health.py)
"""

from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.models import loader
from app.routers import predict as predict_router
from app.routers import health as health_router
from app.routers import models as models_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    # --- startup ---
    loader.load_models()
    yield
    # --- shutdown (nothing to clean up for now) ---


app = FastAPI(title="AI Decisioning Sidecar — AI Service", lifespan=lifespan)

app.include_router(predict_router.router)
app.include_router(health_router.router)
app.include_router(models_router.router)
