# MLOps Playbook: Pre-Acquisition AI/ML

This playbook defines the production ML operating model for recent pre-acquisition capabilities:

- card-fit recommendation (`decision_type=card_fit`)
- abandonment prevention (`decision_type=abandonment`)
- approval-aware quality guidance (`decision_type=quality_guidance`)

## 1) Why Retraining Is Needed

Yes, retraining is required for production quality after recent capability changes.

Current state:

- Policy retraining from real decision outcomes exists (`training/train_policy_from_decisions.py`)
- Continuous retraining and gated promotion exists (`training/continuous_retrain.py`)
- Heuristic capability logic remains as fallback path when policy is unavailable

Implication:

- Platform is functionally complete for demos/pilots.
- Model quality and calibration for new capabilities need ongoing data-driven training.

## 2) Model Inventory and Ownership

| Capability | Current Runtime | Target Runtime | Owner |
|---|---|---|---|
| Card-fit | model + deterministic fallback | market-aware ranking model + fallback | Reco ML |
| Abandonment | heuristic risk policy + optional risk score | calibrated sequence risk model | Applied ML |
| Quality guidance | heuristic quality score | quality-hint trigger model | Applied ML |
| Legacy action model | ai-service action classifier | maintained for compatibility | Platform ML |

## 3) Canonical Event Schema

Use one normalized event contract across pre-form and in-form.

```json
{
  "tenantId": "tenant-us",
  "journey": "credit-card-application",
  "sessionId": "sess-123",
  "eventType": "string",
  "payload": {},
  "timestamp": "ISO-8601"
}
```

Required payload envelope fields:

```json
{
  "phase": "pre_form | in_form",
  "decision_type": "card_fit | abandonment | quality_guidance",
  "scope": { "type": "FIELD|SECTION|PAGE|GLOBAL", "field": "optional" },
  "market": "US|IN|UK",
  "experimentId": "optional",
  "variant": "optional",
  "modelVersion": "optional"
}
```

### Card-fit required events

- `card_fit_impression` (top2 shown, card IDs and ranks)
- `card_fit_click` (card clicked)
- `card_fit_select` (card selected to continue)
- `form_start` (after card-fit view)
- `form_completion`
- `approval_proxy_outcome`
- `activation_proxy_outcome`

### Abandonment required events

- `risk_evaluated` (risk score + bucket)
- `intervention_shown` (`SHOW_NUDGE`/`SHOW_SAVE_RESUME`)
- `intervention_dismissed`
- `save_resume_started`
- `save_resume_completed`
- `drop_off`
- `completion`

### Quality-guidance required events

- `quality_hint_shown`
- `quality_hint_dismissed`
- `field_validation_error`
- `field_corrected`
- `completion`

## 4) Labels and Training Targets

### Card-fit ranking target

Primary: card chosen + downstream quality.

- positive signal: `card_fit_select`
- weighted outcome target:
  - `form_start` weight `0.35`
  - `completion` weight `0.35`
  - `approval_proxy` weight `0.20`
  - `activation_proxy` weight `0.10`

### Abandonment target

- binary label: `drop_off=1`, `completion=0`
- horizon: same session

### Quality-guidance target

- binary label: whether hint reduced subsequent validation errors and increased completion

## 5) Feature Sets (v1)

### Card-fit

- market
- declared preference/reward intent
- channel/source
- pre-form dwell + interaction depth
- historical anonymized cohort response (if available)

### Abandonment

- `time_spent`
- `keystrokes`
- `backspaces`
- `focus_count`
- `errors`
- inactivity windows
- intervention history in-session

### Quality guidance

- error count by field
- correction ratio (`backspaces/keystrokes`)
- repeated invalid pattern counts
- blur/refocus loops

## 6) Retraining Cadence

### Operational cadence

1. Daily:
   - data quality checks (schema compliance, null rates, drift alarms)
2. Weekly:
   - abandonment model retraining candidate
   - quality-guidance model retraining candidate
3. Bi-weekly:
   - card-fit ranking retraining candidate
4. Threshold-triggered:
   - retrain when labeled outcomes exceed threshold (`continuous_retrain.py`)
   - promote only if quality gates pass

### Minimum data thresholds (per market)

- card-fit: `>= 10k` impressions and `>= 1k` selections
- abandonment: `>= 5k` completed sessions with outcome labels
- quality guidance: `>= 5k` hint opportunities with correction outcomes

## 7) Offline Promotion Criteria

Promote candidate only if all critical gates pass.

### Card-fit

- ranking uplift: `NDCG@2 >= +3%` vs champion
- calibration delta (ECE): no worse than champion
- no market-segment degradation > `5pp` on weighted funnel quality

### Policy reward model (current runtime)

- MAE: `<= configured max`
- R2: `>= configured minimum`
- segment MAE gap: `<= configured max`
- candidate must not regress champion beyond configured guard-bands

### Quality guidance

- precision@k for hint triggers: `>= champion`
- false positive rate not worse than champion by `>2pp`
- completion uplift in offline replay: non-negative

## 8) Online Experiment Promotion Gates

Run champion/challenger with deterministic assignment and kill-switch enabled.

Promotion rules:

1. Primary metric improves:
   - Weighted Funnel Quality (WFQ)
2. Guardrails hold:
   - no increase in abandonment
   - no significant latency regression
   - fairness slices remain within policy bounds

WFQ formula:

```text
WFQ = 0.35*form_start + 0.35*completion + 0.20*approval_proxy + 0.10*activation_proxy
```

## 9) Fairness and Safety Checks

Per market segment (and any regulated segment available):

- intervention rate parity
- false positive disparity
- completion impact disparity

Release blocker:

- Any slice with material adverse impact above policy threshold.

## 10) Versioning and Rollback

Versioning:

- `v1`, `v2`, `v3` (capability-specific model lineages)
- log `modelVersion` on each decision/event

Rollback:

1. switch experiment allocation back to champion
2. disable feature via market config if needed
3. trigger model reload for known-good artifact

## 11) Required Near-Term Engineering Tasks

1. Add dedicated card-fit training pipeline (ranking/classification + exporter).
2. Add dedicated quality-guidance training pipeline.
3. Add unified feature store extract for pre-form + in-form events.
4. Add automated offline evaluation report artifacts for promotion meetings.
5. Add scheduler (cron/job runner) to run threshold checks and retraining.

## 12) Existing Scripts You Can Use Today

- `training/train_policy_from_decisions.py` (real outcome supervised policy training)
- `training/continuous_retrain.py` (threshold-based retrain + quality-gated promotion + optional reload)
- `ai-service/create_seed_model.py` (seed action model for bootstrap/demo only)

Use these as base patterns for card-fit and quality-guidance dedicated training jobs.
