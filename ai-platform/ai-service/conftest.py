"""
Root conftest.py — sets MODEL_PATH before any app module is imported.

app/config.py calls _load_settings() at module level, which calls sys.exit(1)
if MODEL_PATH is missing.  Setting a sentinel value here ensures the import
succeeds; individual tests override it via monkeypatch as needed.
"""
import os

# Must be set before any `from app.config import settings` import occurs.
os.environ.setdefault("MODEL_PATH", "/tmp/models-placeholder")
