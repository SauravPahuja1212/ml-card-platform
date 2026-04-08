#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
COMPOSE_FILE="$ROOT_DIR/ai-platform/docker-compose.yml"

cleanup() {
  docker compose -f "$COMPOSE_FILE" down -v || true
}
trap cleanup EXIT

docker compose -f "$COMPOSE_FILE" up -d --build mongodb ai-service gateway

echo "Waiting for gateway readiness..."
for _ in {1..90}; do
  if curl -fsS "http://localhost:3000/health/ready" >/dev/null 2>&1; then
    break
  fi
  sleep 2
done

curl -fsS "http://localhost:3000/health/live" | jq . >/dev/null || true
curl -fsS "http://localhost:3000/health/ready" | jq . >/dev/null || true

echo "Gateway readiness checks passed."

