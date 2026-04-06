SHELL := /bin/bash

PROJECT_ROOT := $(CURDIR)
COMPOSE_FILE := ai-platform/docker-compose.yml
COMPOSE := docker compose -f $(COMPOSE_FILE)
AI_SERVICE_RUN := $(COMPOSE) run --rm -T -v "$(PROJECT_ROOT)":/workspace ai-service

JOURNEY ?= card-application
ROWS ?= 3000
MONGO_URI ?= mongodb://mongodb:27017/ai-platform
MODEL_DIR ?= /workspace/ai-platform/models

RETRAIN_THRESHOLD ?= 500
RETRAIN_MIN_ROWS ?= 500
RETRAIN_MIN_TRAIN_ROWS ?= 700
RETRAIN_MIN_R2 ?= 0.15
RETRAIN_MAX_MAE ?= 0.18
RETRAIN_MAX_SEGMENT_GAP ?= 0.10

.PHONY: help backend-up backend-rebuild backend-ps seed-local train-local reload-models prep-demo

help:
	@echo "Local AI/ML demo helpers"
	@echo ""
	@echo "Targets:"
	@echo "  make backend-up        Start mongodb + ai-service + gateway"
	@echo "  make backend-rebuild   Rebuild and start mongodb + ai-service + gateway"
	@echo "  make backend-ps        Show backend container status"
	@echo "  make seed-local        Seed local decisions/outcomes for training"
	@echo "  make train-local       Retrain + quality-gate + promote policy model"
	@echo "  make reload-models     Reload ai-service model registry"
	@echo "  make prep-demo         Run seed-local + train-local + reload-models"
	@echo ""
	@echo "Overridable vars:"
	@echo "  JOURNEY=$(JOURNEY)"
	@echo "  ROWS=$(ROWS)"
	@echo "  MONGO_URI=$(MONGO_URI)"

backend-up:
	$(COMPOSE) up -d mongodb ai-service gateway

backend-rebuild:
	$(COMPOSE) up -d --build mongodb ai-service gateway

backend-ps:
	$(COMPOSE) ps

seed-local: backend-up
	$(AI_SERVICE_RUN) \
		python /workspace/ai-platform/training/seed_demo_training_data.py \
		--mongo-uri $(MONGO_URI) \
		--journey $(JOURNEY) \
		--rows $(ROWS) \
		--clear-existing

train-local: backend-up
	$(AI_SERVICE_RUN) \
		python /workspace/ai-platform/training/continuous_retrain.py \
		--mongo-uri $(MONGO_URI) \
		--journey $(JOURNEY) \
		--model-dir $(MODEL_DIR) \
		--threshold $(RETRAIN_THRESHOLD) \
		--min-rows $(RETRAIN_MIN_ROWS) \
		--min-train-rows $(RETRAIN_MIN_TRAIN_ROWS) \
		--min-r2 $(RETRAIN_MIN_R2) \
		--max-mae $(RETRAIN_MAX_MAE) \
		--max-segment-mae-gap $(RETRAIN_MAX_SEGMENT_GAP)

reload-models: backend-up
	$(COMPOSE) exec -T gateway node -e "fetch('http://ai-service:8000/admin/models/reload',{method:'POST'}).then(async r=>{console.log(await r.text());process.exit(0)}).catch(e=>{console.error(e);process.exit(1)})"

prep-demo: seed-local train-local reload-models
	@echo "Local demo prep complete."
