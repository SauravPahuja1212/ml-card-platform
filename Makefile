SHELL := /bin/bash

PROJECT_ROOT := $(CURDIR)
COMPOSE_FILE := ai-platform/docker-compose.yml
COMPOSE := docker compose -f $(COMPOSE_FILE)

JOURNEY ?= card-application
ROWS ?= 3000
MONGO_URI ?= mongodb://mongodb:27017/ai-platform

POLICY_CONTEXTS ?= 1800
TRAIN_SEED ?= 42

.PHONY: help backend-up backend-rebuild backend-ps seed-local train-local reload-models prep-demo

help:
	@echo "Local AI/ML demo helpers"
	@echo ""
	@echo "Targets:"
	@echo "  make backend-up        Start mongodb + ai-service + gateway"
	@echo "  make backend-rebuild   Rebuild and start mongodb + ai-service + gateway"
	@echo "  make backend-ps        Show backend container status"
	@echo "  make seed-local        Trigger Java model bootstrap/retrain with demo-sized rows"
	@echo "  make train-local       Retrain Java action/dropoff/policy models"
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
	$(COMPOSE) exec -T gateway node -e "fetch('http://ai-service:8080/admin/models/retrain',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({rows:$(ROWS),policy_contexts:$(POLICY_CONTEXTS),seed:$(TRAIN_SEED)})}).then(async r=>{console.log(await r.text());process.exit(r.ok?0:1)}).catch(e=>{console.error(e);process.exit(1)})"

train-local: backend-up
	$(COMPOSE) exec -T gateway node -e "fetch('http://ai-service:8080/admin/models/retrain',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({rows:$(ROWS),policy_contexts:$(POLICY_CONTEXTS),seed:$(TRAIN_SEED)})}).then(async r=>{console.log(await r.text());process.exit(r.ok?0:1)}).catch(e=>{console.error(e);process.exit(1)})"

reload-models: backend-up
	$(COMPOSE) exec -T gateway node -e "fetch('http://ai-service:8080/admin/models/reload',{method:'POST'}).then(async r=>{console.log(await r.text());process.exit(r.ok?0:1)}).catch(e=>{console.error(e);process.exit(1)})"

prep-demo: seed-local train-local reload-models
	@echo "Local demo prep complete."
