"""
Root conftest.py — sets required env vars before any training module is imported.

config/settings.py calls _load_settings() at module level, which calls sys.exit(1)
if MONGODB_URI or MODEL_PATH are missing. Setting sentinel values here ensures
imports succeed; individual tests can override via monkeypatch as needed.
"""
import os

os.environ.setdefault("MONGODB_URI", "mongodb://localhost:27017/ai-platform")
os.environ.setdefault("MODEL_PATH", "/tmp/models-placeholder")
