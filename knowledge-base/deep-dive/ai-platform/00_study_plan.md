# 00 Study Plan: How To Onboard Fast and Safely

## Who this is for

If you are new to AI/ML and this repository, this plan helps you move from "I can run it" to "I can change it safely".

## Learning outcomes

By the end of all batches, you should be able to:

1. Explain the complete decision flow from request to response.
2. Debug why a decision was made (or suppressed).
3. Add/modify a feature in shared feature builder without train/inference mismatch.
4. Retrain models with outcome-based labels and validate promotion gates.
5. Add safe rules/experiments per market without cross-market regression.

## Recommended sequence

1. Batch 01: understand architecture and runtime sequence.
2. Batch 02: learn gateway request handling and decision orchestration.
3. Batch 03: learn AI service model loading and inference.
4. Batch 04: understand deterministic feature engineering and validation.
5. Batch 05: learn labels, training, retraining, and model lifecycle.
6. Batch 06: understand config/rules/experiments and safety contracts.
7. Batch 07: learn tests and what each suite guarantees.
8. Batch 08: production hardening, rollout, rollback, and operations.
9. Batch 09: full gateway file-by-file walkthrough (runtime + config + tests).
10. Batch 10: full ai-service file-by-file walkthrough.
11. Batch 11: full training and feature-builder file-by-file walkthrough.
12. Batch 12: platform root + deployment + remaining files.
13. Line-by-line track: deep read of critical files before making changes.

## Practical workflow while reading

For each batch:

1. Read the doc.
2. Open the referenced file in parallel.
3. Trace one request manually in logs.
4. Make one small change and rerun tests.
5. Document your change intent and observed effects.

For critical modules (`pipelineOrchestrator`, `mlDecisionPolicy`, `predictor`, `features.py`):

1. Open the corresponding file under `line-by-line/`.
2. Validate preconditions/postconditions listed there.
3. Run module tests immediately after edits.

## Golden rules before you edit

1. Keep scope safety intact (`FIELD|SECTION|PAGE|GLOBAL`).
2. Keep feature order/version consistent across Node + Python.
3. Never replace outcome labels with synthetic threshold labels.
4. Prefer config-driven behavior over hardcoded market logic.
5. Respect attention budget and cooldown guardrails.

## Minimal command set (daily use)

```bash
# Gateway tests
cd ai-platform/gateway && npm test -- --runInBand

# AI service tests
cd ai-platform/ai-service && pytest -q

# Training tests
cd ai-platform/training && pytest -q

# E2E behavior tests
cd e2e && npx playwright test tests/ai-real-behavior.spec.ts
```

## Common onboarding confusion

- "Why do we have rules if we are ML-first?"
  Rules are safety rails, not the primary policy brain.

- "Why are there two feature builders?"
  One in Node and one in Python, both kept equivalent for inference/training consistency.

- "Why are decisions sometimes NO_ACTION even with non-zero confidence?"
  Confidence band + guardrails can suppress interventions to prevent noisy UX.
