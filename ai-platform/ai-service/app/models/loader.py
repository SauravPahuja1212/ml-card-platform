"""
Model loader: scans MODEL_PATH for .pkl artifacts, populates the model registry,
and exposes helpers used by the predictor and the FastAPI lifespan.

File naming conventions
-----------------------
- Default model  : {MODEL_PATH}/model_v1.pkl
- Tenant+journey : {MODEL_PATH}/{tenantId}_{journey}_model.pkl
"""

import os
import re
from pathlib import Path
from typing import Any, Dict, Optional, Tuple

import joblib

from app.config import settings
from app.logger import get_logger

logger = get_logger(__name__)

# Public state ----------------------------------------------------------------
ModelKey = Tuple[str, str]  # (tenantId, journey)
model_registry: Dict[ModelKey, Any] = {}
default_model: Optional[Any] = None
model_available: bool = False

# Regex for tenant+journey filenames: <tenantId>_<journey>_model.pkl
_TENANT_JOURNEY_RE = re.compile(r"^(?P<tenantId>.+?)_(?P<journey>.+?)_model\.pkl$")
_DEFAULT_MODEL_NAME = "model_v1.pkl"


def load_models() -> None:
    """
    Scan MODEL_PATH for .pkl files, load them with joblib, and populate
    model_registry and default_model.  Sets model_available accordingly.
    """
    global default_model, model_available

    model_path = Path(settings.MODEL_PATH)

    if not model_path.exists():
        logger.error(
            "model_path_not_found",
            model_path=str(model_path),
            message="MODEL_PATH directory does not exist; no models loaded.",
        )
        model_available = False
        return

    pkl_files = list(model_path.glob("*.pkl"))
    if not pkl_files:
        logger.error(
            "no_model_artifacts",
            model_path=str(model_path),
            message="No .pkl files found in MODEL_PATH; service will return 503.",
        )
        model_available = False
        return

    for pkl_file in pkl_files:
        _load_single(pkl_file)

    if default_model is None:
        logger.error(
            "default_model_missing",
            expected=str(model_path / _DEFAULT_MODEL_NAME),
            message=(
                f"Default model '{_DEFAULT_MODEL_NAME}' not found in MODEL_PATH; "
                "service will return 503 for requests without a tenant-specific model."
            ),
        )
        model_available = False
    else:
        model_available = True
        logger.info(
            "models_loaded",
            registry_size=len(model_registry),
            default_model_loaded=True,
        )


def _load_single(pkl_file: Path) -> None:
    """Load one .pkl file and register it appropriately."""
    global default_model

    try:
        artifact = joblib.load(pkl_file)
    except Exception as exc:
        logger.warning("model_load_failed", file=str(pkl_file), error=str(exc))
        return

    if pkl_file.name == _DEFAULT_MODEL_NAME:
        default_model = artifact
        logger.info("default_model_loaded", file=str(pkl_file))
        return

    m = _TENANT_JOURNEY_RE.match(pkl_file.name)
    if m:
        key: ModelKey = (m.group("tenantId"), m.group("journey"))
        model_registry[key] = artifact
        logger.info(
            "tenant_model_loaded",
            tenantId=key[0],
            journey=key[1],
            file=str(pkl_file),
        )
    else:
        logger.warning(
            "unrecognised_model_filename",
            file=str(pkl_file),
            message="Filename does not match default or tenant+journey pattern; skipped.",
        )


def get_model(tenant_id: str, journey: str) -> Optional[Any]:
    """
    Return the model for (tenantId, journey).  Falls back to default_model
    when no tenant-specific artifact is registered.  Returns None if neither
    is available.
    """
    specific = model_registry.get((tenant_id, journey))
    if specific is not None:
        return specific
    return default_model
