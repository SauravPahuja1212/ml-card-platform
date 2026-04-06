# Demo Guide

## What this demo proves

- AI is decoupled (journey UI does not contain decision logic).
- AI capability rollout is market-config driven.
- UX remains progressive and non-disruptive.
- Platform supports rules + ML + experiments + fallback.

## Current config reality (important)

In `/Users/sauravpahuja/Documents/ML-Card-Proj/config/ai-config.json` today:

- Global defaults keep capabilities OFF.
- `UK` market override enables `card_fit`, `abandonment`, and `quality_guidance`.

For local validation, choose `UK` market in the demo.

## Setup

1. Start backend:

```bash
cd ai-platform
docker compose up --build -d
curl http://localhost:3000/health
```

2. Start demo app:

```bash
cd demo-app
npm install
npm run dev
```

3. Open `http://localhost:5173`.

## Local ML data + retrain (recommended before demo)

These commands seed realistic local decision/outcome logs and retrain the ML-first policy model from that data.

Fast path (one command each from repo root):

```bash
make seed-local
make train-local
make reload-models
```

Or all at once:

```bash
make prep-demo
```

1. Rebuild backend with shared model volume:

```bash
cd ai-platform
docker compose up --build -d
docker compose ps
```

2. Seed local training data (writes to Mongo `decisions` collection):

```bash
cd /Users/sauravpahuja/Documents/ML-Card-Proj
docker compose -f ai-platform/docker-compose.yml run --rm -T \
  -v "$PWD":/workspace \
  ai-service \
  python /workspace/ai-platform/training/seed_demo_training_data.py \
  --mongo-uri mongodb://mongodb:27017/ai-platform \
  --journey card-application \
  --rows 3000 \
  --clear-existing
```

3. Retrain + promote candidate model with quality gates:

```bash
cd /Users/sauravpahuja/Documents/ML-Card-Proj
docker compose -f ai-platform/docker-compose.yml run --rm -T \
  -v "$PWD":/workspace \
  ai-service \
  python /workspace/ai-platform/training/continuous_retrain.py \
  --mongo-uri mongodb://mongodb:27017/ai-platform \
  --journey card-application \
  --model-dir /workspace/ai-platform/models \
  --threshold 500 \
  --min-rows 500 \
  --min-train-rows 700 \
  --min-r2 0.15 \
  --max-mae 0.18 \
  --max-segment-mae-gap 0.10
```

4. Reload model registry in running AI service:

```bash
cd /Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform
docker compose exec -T gateway node -e "fetch('http://ai-service:8000/admin/models/reload',{method:'POST'}).then(r=>r.text()).then(console.log)"
```

## Recommended live walkthrough (8-10 min)

1. Select `UK` market and keep AI toggle ON.
2. On journey step 1, verify Card-Fit panel shows top-2 recommendations.
3. Open Decision Panel and verify action/model metadata updates.
4. Move to later steps and simulate meaningful friction (not first-field hesitation) to trigger in-form decisions.
5. Confirm interventions are progressive and dismissible (no abrupt field removal).
6. Open decision panel and explain:
   - action
   - confidence/ML score
   - confidence band (`LOW|MEDIUM|HIGH`)
   - model version
   - rule id
   - scope
   - latency
   - top factors
   - raw vs derived features
   - validation warnings (if any)
7. Use AI toggle OFF to show non-AI behavior instantly.
8. Demonstrate kill switch by setting `ml_first_policy.killSwitch=true` in tenant capability config and restarting gateway.

## Scenario simulator usage

Use the scenario selector in demo mode to force behavior profiles:

- hesitant user
- error-prone user
- drop-off risk
- high intent user

This helps produce consistent intervention examples during leadership demos.

## Capability-by-capability demo script

## Card-Fit

- Ensure market is `UK` (or any market with `card_fit.enabled=true`).
- On step 1, show `Recommended Amex Cards` panel.
- Explain: pre-form guidance is adapter-owned, not hardcoded in journey fields.

## Abandonment prevention

- Keep `abandonment.enabled=true`.
- Simulate pauses + corrections.
- Show nudge/save-resume style behavior and dismissibility.

## Quality guidance

- Keep `quality_guidance.enabled=true`.
- Create error-prone interaction pattern.
- Show quality hint banner without exposing approval score.

## Step-by-step validation scenarios (demo app)

Use these in order after selecting `UK` market and entering journey:

1. Scenario A: Card-Fit appears on step 1
- Action: Open journey step 1 and wait 1-2 seconds.
- Expect:
  - `Recommended Amex Cards` panel appears.
  - Decision panel shows action `SHOW_CARD_FIT` with `model_version` like `policy-v*`.

2. Scenario B: Early hesitation should not trigger aggressive intervention
- Action:
  - Focus first field, type 1-2 chars, pause ~4 seconds, continue typing.
- Expect:
  - No abrupt banner (`save/resume`) at very early interaction.
  - Decision panel may show `NO_ACTION` or mild action; no disruptive UI.

3. Scenario C: Late-stage abandonment risk triggers intervention
- Action:
  - Move to step 4 (review).
  - Pause for ~20-30 seconds, make multiple edits/backspaces in income/employment fields, then stop typing.
- Expect:
  - In-form banner appears (`SHOW_SAVE_RESUME`) or a nudge path is chosen based on policy/fallback.
  - Decision panel reflects elevated risk context and non-zero confidence.
  - Intervention only appears when confidence band is `HIGH`.

4. Scenario D: AI toggle OFF safety check
- Action: Toggle AI OFF from demo overlay and repeat a few field interactions.
- Expect:
  - Decision panel shows AI disabled.
  - No AI interventions render.

5. Scenario E: Kill-switch fallback check
- Action:
  - Set `ml_first_policy.killSwitch=true` in `/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/config/capabilities/tenant-uk.json`.
  - Restart gateway (`docker compose up -d gateway`).
  - Repeat Scenario C.
- Expect:
  - Heuristic fallback path activates (`model_version` often `preacq-v1` for pre-acq fallback decisions).
  - Interventions remain scope-safe and dismissible.

## Talking points for leadership

- "This is sidecar architecture; journey apps stay decoupled."
- "Markets self-serve feature enablement via config."
- "Safety guardrails enforce scope, cooldown, and one-hint behavior."
- "We can rollback instantly with feature flags or AI toggle."
- "Model/rule/experiment metadata is transparent in decision panel."

## FAQ

### Is the baseline OFF demo still valid?
Yes, but choose `IN` or `UK` by default, because `US` is currently configured ON.

### Do existing journeys need per-field rewiring?
No. One adapter mount at journey shell is sufficient.

### Can unsupported actions break legacy journeys?
No. Unknown actions are safely ignored.

### Can we disable features without deployment?
Yes, via market config switches (and AI toggle for local demo control).

### How to quickly verify regressions before demo?
Run:

```bash
cd ai-platform/gateway && npm test -- --runInBand
cd ai-platform/ai-service && pytest -q
cd ai-sdk && npm test -- --runInBand
cd demo-app && npm test
cd e2e && npx playwright test tests/ai-adaptation.spec.ts --project=chromium
```

## Troubleshooting

### Backend healthy but no decisions visible

- Ensure AI toggle is ON in Demo Mode.
- Ensure selected market has capability enabled.
- Check `VITE_GATEWAY_URL` and API key env values.

### Card-fit not showing

- Confirm market has `card_fit.enabled=true`.
- Confirm you are on journey step 1.

### Model not updating after retrain

- Ensure `ai-platform/docker-compose.yml` has `./models:/models` mount for `ai-service`.
- Re-run model reload endpoint after training.
- Check decision panel `Model` field changed to newer policy version.

### Too many or too-early hints

- Increase `cooldowns.hintMs` and/or interaction thresholds.
- Validate attention budget settings in gateway capability config.
- Confirm medium-confidence actions are being gated to `NO_ACTION` (decision panel `confidenceBand` + `suppressedBy`).
