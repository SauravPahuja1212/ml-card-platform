import sys
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    MONGODB_URI: str
    MODEL_PATH: str
    LOG_LEVEL: str = "info"

    model_config = {"env_file": ".env", "extra": "ignore"}


def _load_settings() -> Settings:
    try:
        return Settings()
    except Exception as exc:
        missing = []
        for err in getattr(exc, "errors", lambda: [])():
            if err.get("type") == "missing":
                missing.append(err.get("loc", ("unknown",))[-1])

        if missing:
            print(
                f"[training] Startup error: missing required environment variable(s): "
                f"{', '.join(str(m) for m in missing)}. "
                f"Please set them before running the pipeline.",
                file=sys.stderr,
            )
        else:
            print(
                f"[training] Startup error: failed to load configuration: {exc}",
                file=sys.stderr,
            )
        sys.exit(1)


settings = _load_settings()
