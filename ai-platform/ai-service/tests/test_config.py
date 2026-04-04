"""Unit tests for AI_Service config startup validation.

Validates: Requirements 9.5
"""
import subprocess
import sys
import os


def _run_config(env: dict) -> subprocess.CompletedProcess:
    """Run config.py in a subprocess with the given environment."""
    base_env = {k: v for k, v in os.environ.items()}
    # Remove any inherited MODEL_PATH so we control it precisely
    base_env.pop("MODEL_PATH", None)
    base_env.update(env)

    return subprocess.run(
        [sys.executable, "-c", "from app.config import settings"],
        capture_output=True,
        text=True,
        env=base_env,
        cwd=os.path.join(os.path.dirname(__file__), ".."),
    )


def test_missing_model_path_exits_nonzero():
    """Missing MODEL_PATH must cause sys.exit(1)."""
    result = _run_config({})
    assert result.returncode != 0, "Expected non-zero exit when MODEL_PATH is missing"


def test_missing_model_path_prints_descriptive_error():
    """Missing MODEL_PATH must print a message that names the missing variable."""
    result = _run_config({})
    combined = result.stdout + result.stderr
    assert "MODEL_PATH" in combined, (
        f"Expected 'MODEL_PATH' in error output, got: {combined!r}"
    )


def test_valid_config_loads_successfully():
    """When all required vars are present, settings loads without error."""
    result = _run_config({"MODEL_PATH": "/models"})
    assert result.returncode == 0, (
        f"Expected zero exit with valid config, got: {result.stderr}"
    )


def test_port_defaults_to_8000():
    """PORT should default to 8000 when not set."""
    result = _run_config({"MODEL_PATH": "/models"})
    assert result.returncode == 0

    # Verify the default by importing directly in a fresh subprocess
    check = subprocess.run(
        [sys.executable, "-c",
         "from app.config import settings; assert settings.PORT == 8000, settings.PORT"],
        capture_output=True,
        text=True,
        env={**{k: v for k, v in os.environ.items()},
             "MODEL_PATH": "/models"},
        cwd=os.path.join(os.path.dirname(__file__), ".."),
    )
    assert check.returncode == 0, check.stderr


def test_log_level_defaults_to_info():
    """LOG_LEVEL should default to 'info' when not set."""
    check = subprocess.run(
        [sys.executable, "-c",
         "from app.config import settings; assert settings.LOG_LEVEL == 'info', settings.LOG_LEVEL"],
        capture_output=True,
        text=True,
        env={**{k: v for k, v in os.environ.items()},
             "MODEL_PATH": "/models"},
        cwd=os.path.join(os.path.dirname(__file__), ".."),
    )
    assert check.returncode == 0, check.stderr


def test_custom_port_is_loaded():
    """PORT env var should be read and cast to int."""
    check = subprocess.run(
        [sys.executable, "-c",
         "from app.config import settings; assert settings.PORT == 9090, settings.PORT"],
        capture_output=True,
        text=True,
        env={**{k: v for k, v in os.environ.items()},
             "MODEL_PATH": "/models", "PORT": "9090"},
        cwd=os.path.join(os.path.dirname(__file__), ".."),
    )
    assert check.returncode == 0, check.stderr
