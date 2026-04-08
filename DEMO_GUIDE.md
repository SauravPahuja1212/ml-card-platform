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

2. Train Java models for demo scenarios:

```bash
cd /Users/sauravpahuja/Documents/ML-Card-Proj
make seed-local ROWS=3000 POLICY_CONTEXTS=1800 TRAIN_SEED=42
```

3. Retrain Java models (action + drop-off + policy):

```bash
cd /Users/sauravpahuja/Documents/ML-Card-Proj
make train-local ROWS=3200 POLICY_CONTEXTS=2000 TRAIN_SEED=52
```

4. Retrain as challenger first (recommended for enterprise demo):

```bash
cd /Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform
docker compose exec -T gateway node -e "fetch('http://ai-service:8080/admin/models/retrain',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({rows:3200,policy_contexts:2000,seed:52,promote:false})}).then(r=>r.text()).then(console.log)"
```

5. Verify registry state (champion + challenger):

```bash
cd /Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform
docker compose exec -T gateway node -e "fetch('http://ai-service:8080/admin/models/registry').then(r=>r.text()).then(console.log)"
```

6. Promote challenger after validation:

```bash
cd /Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform
docker compose exec -T gateway node -e "fetch('http://ai-service:8080/admin/models/promote',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({family:'action'})}).then(r=>r.text()).then(console.log)"
```

7. If gate blocks action promotion, validate and promote another passing family first (dropoff/policy):

```bash
cd /Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform
docker compose exec -T gateway node -e "fetch('http://ai-service:8080/admin/models/validate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({family:'policy'})}).then(r=>r.text()).then(console.log)"
```

8. Reload model registry in running AI service (if needed):

```bash
cd /Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform
docker compose exec -T gateway node -e "fetch('http://ai-service:8080/admin/models/reload',{method:'POST'}).then(r=>r.text()).then(console.log)"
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
- "We can safely run challenger training and controlled promotion before going live."

## FAQ

### Is the baseline OFF demo still valid?
Yes. Choose `IN` for fully OFF baseline comparison, or `UK`/`US` for AI-enabled market behavior.

### Do existing journeys need per-field rewiring?
No. One adapter mount at journey shell is sufficient.

### Can unsupported actions break legacy journeys?
No. Unknown actions are safely ignored.

### Can we disable features without deployment?
Yes, via market config switches (and AI toggle for local demo control).

### Can we rollback a promoted model instantly?
Yes. Use `/admin/models/rollback` for the model family (`action`, `dropoff`, `policy`) and reload.

### Why can promotion fail even after retrain?
Promotion is now gate-protected. If candidate metrics regress beyond configured tolerance, it stays as challenger and does not replace champion.

### How to quickly verify regressions before demo?
Run:

```bash
cd ai-platform/gateway && npm test -- --runInBand
cd ai-platform/ai-service-java && mvn test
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

- Increase `cooldowns.hintMs`.
- Increase adapter thresholds:
  - `thresholds.minSessionAgeMs`
  - `thresholds.minFieldsTouched`
  - `thresholds.minActivityScore`
  - `thresholds.idleRefreshMs`
- Validate attention budget settings in gateway capability config.
- Confirm medium-confidence actions are being gated to `NO_ACTION` (decision panel `confidenceBand` + `suppressedBy`).
- If request volume spikes, tune gateway session rate-limit controls:
  - `DECISION_RATE_LIMIT_MAX`
  - `DECISION_RATE_LIMIT_WINDOW_MS`
