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
import subprocess
import sys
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
default_model_version: Optional[int] = None
shadow_model: Optional[Any] = None
policy_model: Optional[Any] = None
policy_model_version: Optional[int] = None
dropoff_model: Optional[Any] = None
dropoff_model_version: Optional[int] = None
model_available: bool = False

# Regex for tenant+journey filenames: <tenantId>_<journey>_model.pkl
_TENANT_JOURNEY_RE = re.compile(r"^(?P<tenantId>.+?)_(?P<journey>.+?)_model\.pkl$")
_DEFAULT_MODEL_RE = re.compile(r"^model_v(?P<version>\d+)\.pkl$")
_POLICY_MODEL_RE = re.compile(r"^policy_model_v(?P<version>\d+)\.pkl$")
_DROPOFF_MODEL_RE = re.compile(r"^dropoff_model_v(?P<version>\d+)\.pkl$")

def _should_bootstrap_models() -> bool:
    flag = os.environ.get("AI_MODEL_BOOTSTRAP", "").strip().lower()
    if flag in {"1", "true", "yes", "on"}:
        return True
    if flag in {"0", "false", "no", "off"}:
        return False
    return "PYTEST_CURRENT_TEST" not in os.environ


def _bootstrap_model_artifacts(model_path: Path) -> bool:
    """
    Best-effort bootstrap for local/dev environments:
      - create_seed_model.py      -> model_v1.pkl (action model)
      - train_model.py            -> dropoff_model_v1.pkl (drop-off model)
    """
    scripts_root = Path(__file__).resolve().parents[2]
    scripts = [
        scripts_root / "create_seed_model.py",
        scripts_root / "train_model.py",
        scripts_root / "train_policy_model.py",
    ]
    env = os.environ.copy()
    env["MODEL_PATH"] = str(model_path)

    try:
        model_path.mkdir(parents=True, exist_ok=True)
    except Exception as exc:
        logger.warning(
            "model_bootstrap_dir_failed",
            model_path=str(model_path),
            error=str(exc),
        )
        return False

    ran_any = False
    for script in scripts:
        if not script.exists():
            logger.warning("model_bootstrap_script_missing", file=str(script))
            continue
        try:
            subprocess.run(
                [sys.executable, str(script)],
                check=True,
                cwd=str(scripts_root),
                env=env,
                capture_output=True,
                text=True,
            )
            logger.info("model_bootstrap_script_ok", file=str(script))
            ran_any = True
        except subprocess.CalledProcessError as exc:
            logger.warning(
                "model_bootstrap_script_failed",
                file=str(script),
                returncode=exc.returncode,
                stderr=(exc.stderr or "")[-1000:],
            )
    return ran_any


def _scan_pkl_files(model_path: Path) -> list[Path]:
    if not model_path.exists():
        return []
    return list(model_path.glob("*.pkl"))


def load_models() -> None:
    """
    Scan MODEL_PATH for .pkl files, load them with joblib, and populate
    model_registry and default_model.  Sets model_available accordingly.
    """
    global default_model, default_model_version, shadow_model, policy_model, policy_model_version, dropoff_model, dropoff_model_version, model_available

    model_registry.clear()
    default_model = None
    default_model_version = None
    shadow_model = None
    policy_model = None
    policy_model_version = None
    dropoff_model = None
    dropoff_model_version = None

    model_path = Path(settings.MODEL_PATH)

    pkl_files = _scan_pkl_files(model_path)
    if not pkl_files and _should_bootstrap_models():
        logger.warning(
            "no_model_artifacts_bootstrap_start",
            model_path=str(model_path),
            message="No .pkl files found. Attempting to bootstrap seed artifacts.",
        )
        _bootstrap_model_artifacts(model_path)
        pkl_files = _scan_pkl_files(model_path)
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

    if default_model is None and _should_bootstrap_models():
        logger.warning(
            "default_model_missing_bootstrap_start",
            model_path=str(model_path),
            message="No action default model detected. Retrying bootstrap.",
        )
        _bootstrap_model_artifacts(model_path)

        # Reset and reload once after bootstrap retry.
        model_registry.clear()
        default_model = None
        default_model_version = None
        for pkl_file in _scan_pkl_files(model_path):
            _load_single(pkl_file)

    if default_model is None:
        logger.error(
            "default_model_missing",
            expected=str(model_path / "model_v*.pkl"),
            message=(
                "Default model 'model_v*.pkl' not found in MODEL_PATH; "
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
            default_model_version=default_model_version,
        )


def _load_single(pkl_file: Path) -> None:
    """Load one .pkl file and register it appropriately."""
    global default_model, default_model_version, shadow_model, policy_model, policy_model_version, dropoff_model, dropoff_model_version

    try:
        artifact = joblib.load(pkl_file)
    except Exception as exc:
        logger.warning("model_load_failed", file=str(pkl_file), error=str(exc))
        return

    default_match = _DEFAULT_MODEL_RE.match(pkl_file.name)
    if default_match:
        version = int(default_match.group("version"))
        if default_model_version is None or version >= default_model_version:
            default_model = artifact
            default_model_version = version
            logger.info("default_model_loaded", file=str(pkl_file), version=version)
        return

    policy_match = _POLICY_MODEL_RE.match(pkl_file.name)
    if policy_match:
        version = int(policy_match.group("version"))
        if policy_model_version is None or version >= policy_model_version:
            policy_model = artifact
            policy_model_version = version
            logger.info("policy_model_loaded", file=str(pkl_file), version=version)
        return

    dropoff_match = _DROPOFF_MODEL_RE.match(pkl_file.name)
    if dropoff_match:
        version = int(dropoff_match.group("version"))
        if dropoff_model_version is None or version >= dropoff_model_version:
            dropoff_model = artifact
            dropoff_model_version = version
            logger.info("dropoff_model_loaded", file=str(pkl_file), version=version)
        return

    if pkl_file.name == "model_shadow.pkl":
        shadow_model = artifact
        logger.info("shadow_model_loaded", file=str(pkl_file))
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


def get_model_by_type(model_type: str) -> Optional[Any]:
    """
    Returns first model tagged with metadata.model_type == model_type.
    Falls back to default_model for 'action' when available.
    """
    if model_type == "binary_drop_off" and dropoff_model is not None:
        return dropoff_model
    if model_type in {"policy_reward", "policy"} and policy_model is not None:
        return policy_model
    for model in model_registry.values():
        metadata = getattr(model, "metadata", None)
        if isinstance(metadata, dict) and metadata.get("model_type") == model_type:
            return model
    metadata = getattr(default_model, "metadata", None)
    if isinstance(metadata, dict) and metadata.get("model_type") == model_type:
        return default_model
    if model_type == "action":
        return default_model
    return None
