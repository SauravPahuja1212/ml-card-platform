# ── Stage 1: base ────────────────────────────────────────────────────────────
FROM python:3.11-slim AS base
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1
RUN pip install --upgrade pip

# ── Stage 2: dev ─────────────────────────────────────────────────────────────
FROM base AS dev
COPY requirements.txt requirements-dev.txt* ./
RUN pip install -r requirements.txt \
    && if [ -f requirements-dev.txt ]; then pip install -r requirements-dev.txt; fi
COPY . .
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--reload"]

# ── Stage 3: production ───────────────────────────────────────────────────────
FROM base AS production
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
# Drop to non-root user for security
RUN addgroup --system appgroup && adduser --system --ingroup appgroup appuser
USER appuser
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "2"]
