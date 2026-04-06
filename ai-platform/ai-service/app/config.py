import sys
from pydantic_settings import BaseSettings
from pydantic import field_validator


class Settings(BaseSettings):
    PORT: int = 8000
    MODEL_PATH: str
    LOG_LEVEL: str = "info"
    MODEL_RELOAD_KEY: str = ""

    model_config = {"env_file": ".env", "extra": "ignore"}


def _load_settings() -> Settings:
    try:
        return Settings()
    except Exception as exc:
        # Identify which required fields are missing
        missing = []
        for err in getattr(exc, "errors", lambda: [])():
            if err.get("type") == "missing":
                missing.append(err.get("loc", ("unknown",))[-1])

        if missing:
            print(
                f"[ai-service] Startup error: missing required environment variable(s): "
                f"{', '.join(str(m) for m in missing)}. "
                f"Please set them before starting the service.",
                file=sys.stderr,
            )
        else:
            print(
                f"[ai-service] Startup error: failed to load configuration: {exc}",
                file=sys.stderr,
            )
        sys.exit(1)


settings = _load_settings()
