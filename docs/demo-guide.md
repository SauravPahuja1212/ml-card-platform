# Demo Guide

## What this demo proves

- AI is decoupled (journey UI does not contain decision logic).
- AI capability rollout is market-config driven.
- UX remains progressive and non-disruptive.
- Platform supports rules + ML + experiments + fallback.

## Current config reality (important)

In `demo-app/config/ai-config.json` today:

- `US` market override enables all three capabilities.
- `IN` and `UK` market overrides keep capabilities disabled.

So for a baseline "AI-enabled but no interventions" walkthrough, use `IN` or `UK` first.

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

## Recommended live walkthrough (8-10 min)

1. Start in `IN` or `UK` market and show baseline journey behavior.
2. Turn Demo overlay AI toggle ON (top-right) and show no unexpected interventions at baseline.
3. Switch to `US` market.
4. Show Card-Fit panel on journey step 1 (top-2 recommendations).
5. Simulate hesitation/backspaces to trigger abandonment prevention behavior.
6. Simulate quality issues to show quality guidance banner.
7. Open decision panel and explain:
   - action
   - confidence/ML score
   - model version
   - rule id
   - scope
   - latency
   - top factors
8. Use AI toggle OFF to show non-AI behavior instantly.
9. Demonstrate config kill-switch by disabling a capability in `demo-app/config/ai-config.json` and refreshing.

## Scenario simulator usage

Use the scenario selector in demo mode to force behavior profiles:

- hesitant user
- error-prone user
- drop-off risk
- high intent user

This helps produce consistent intervention examples during leadership demos.

## Capability-by-capability demo script

## Card-Fit

- Ensure market is `US` (or any market with `card_fit.enabled=true`).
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

### Too many or too-early hints

- Increase `cooldowns.hintMs` and/or interaction thresholds.
- Validate attention budget settings in gateway capability config.
