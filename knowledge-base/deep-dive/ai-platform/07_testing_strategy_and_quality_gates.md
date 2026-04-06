# 07 Testing Strategy and Quality Gates

This batch explains how tests map to risk.

---

## 1. Test layers in this repo

1. Unit tests: validate isolated logic and contracts.
2. Property tests: validate invariants under broad/randomized inputs.
3. Integration-like route tests: validate request/response shape and persistence behavior.
4. E2E tests (outside `ai-platform`): validate real behavior across services.

---

## 2. Gateway tests

Location:

- `ai-platform/gateway/tests/unit/*.test.js`
- `ai-platform/gateway/tests/properties/*.test.js`

### What they protect

- route validation and auth (`decision`, `events`, `tenantAuth`, `health`)
- rule engine correctness and scope safety
- pipeline output invariants
- feature builder consistency
- policy guardrail behavior
- analytics endpoint correctness

### Important property tests

1. `validation.property.test.js`
- ensures invalid payload never reaches DB.

2. `pipeline.property.test.js`
- protects decision output invariants and feature precision assumptions.

3. `events.property.test.js`
- protects event ingestion round-trip and persistence contract.

---

## 3. AI service tests

Location:

- `ai-platform/ai-service/tests/*.py`

### What they protect

- model loading behavior with/without artifacts
- predict endpoint contract and error paths
- health endpoint behavior
- config loading correctness

### Why this matters

If ai-service regresses, gateway may still run but silently fallback too often.

---

## 4. Training tests

Location:

- `ai-platform/training/tests/*.py`

### What they protect

- training CLI behavior and error handling
- feature engineering aggregation and label logic
- exporter/trainer correctness

### Most critical guarantee

Outcome-based label path remains intact and does not regress to heuristic labels.

---

## 5. Quality gate philosophy

A change is safe only when all of these pass:

1. gateway unit/property tests
2. ai-service unit tests
3. training tests
4. relevant e2e behavior tests

---

## 6. Recommended pre-merge command sequence

```bash
cd ai-platform/gateway && npm test -- --runInBand
cd ai-platform/ai-service && pytest -q
cd ai-platform/training && pytest -q
cd e2e && npx playwright test tests/ai-real-behavior.spec.ts
```

---

## 7. Common test anti-patterns

1. Asserting exact floating-point values from stochastic training scripts.
2. Testing only happy path for decision routing.
3. Not testing scope mismatch rejection.
4. Skipping tests after config changes.

---

## 8. Mental model and analogy

Mental model: tests are your **safety harness** for fast iteration.

Analogy:

You can renovate a bridge quickly only if load tests, material checks, and traffic simulations all pass before reopening it.

