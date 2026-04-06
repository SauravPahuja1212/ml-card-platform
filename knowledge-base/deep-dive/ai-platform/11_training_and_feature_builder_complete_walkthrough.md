# 11 Training and Feature-Builder Complete Walkthrough

This batch covers all `training/**` and `feature-builder/**` files.

## 1. Pipeline map

```text
Mongo events/decisions
 -> fetch + normalize + label
 -> shared feature builder (Python)
 -> train model(s)
 -> export versioned artifacts
 -> load in ai-service
```

Deep line-by-line docs:

- [training_pipeline_features.md](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deep-dive/ai-platform/line-by-line/training_pipeline_features.md)
- [training_policy_training.md](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deep-dive/ai-platform/line-by-line/training_policy_training.md)

## 2. Feature-builder files

| File | Purpose | Executes when | Risk if modified incorrectly |
|---|---|---|---|
| [feature_spec.json](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/feature-builder/feature_spec.json) | Canonical feature version + ordered feature names | Training + inference load | Feature-order drift breaks model semantics |
| [index.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/feature-builder/index.js) | Node feature map/vector builder | Gateway inference | Decision instability from feature mismatch |
| [python/feature_builder.py](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/feature-builder/python/feature_builder.py) | Python feature parity implementation | Training + ai-service fallback | Train/inference mismatch |
| [python/__init__.py](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/feature-builder/python/__init__.py) | Package export marker | Import time | Minimal risk |

## 3. Training core files

| File | Purpose | Executes when | Risk if changed incorrectly |
|---|---|---|---|
| [train.py](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/training/train.py) | Baseline training CLI for journey model | Manual/CI training runs | Misleading success on empty/single-class data |
| [train_policy_from_decisions.py](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/training/train_policy_from_decisions.py) | ML-first reward model training from decision outcomes | Retraining pipeline | Policy model learns from wrong vectors/rewards |
| [continuous_retrain.py](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/training/continuous_retrain.py) | Threshold-triggered retrain + promotion gates + reload | Scheduled ops job | Bad candidate promotion into production |
| [synthetic_train.py](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/training/synthetic_train.py) | Persona-based synthetic bootstrap classifier training | Local bootstrap/demo | Unrealistic data leads to weak model behavior |
| [seed_demo_training_data.py](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/training/seed_demo_training_data.py) | Seeds realistic decision/outcome logs for policy training | Local demo data prep | Biased synthetic outcomes if logic altered carelessly |
| [pipeline/fetch.py](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/training/pipeline/fetch.py) | Journey-scoped raw event retrieval | Training pipeline stage 1 | Cross-journey data contamination |
| [pipeline/features.py](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/training/pipeline/features.py) | Outcome-based labels + feature matrix construction | Training pipeline stage 2 | Label leakage / weak supervision |
| [pipeline/trainer.py](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/training/pipeline/trainer.py) | Model fit + metric extraction | Training pipeline stage 3 | Wrong model registry behavior |
| [pipeline/exporter.py](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/training/pipeline/exporter.py) | Artifact export + metadata attach | Training pipeline stage 4 | Incompatible artifact metadata |
| [pipeline/__init__.py](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/training/pipeline/__init__.py) | Package marker | Import time | Minimal risk |
| [config/settings.py](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/training/config/settings.py) | Training env settings | Training startup | Wrong Mongo/model path wiring |
| [config/__init__.py](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/training/config/__init__.py) | Package marker | Import time | Minimal risk |
| [conftest.py](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/training/conftest.py) | Shared test fixtures | Pytest runs | Test instability |
| [requirements.txt](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/training/requirements.txt) | Runtime training dependencies | Build/runtime | Incompatible sklearn/joblib versions |
| [requirements-dev.txt](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/training/requirements-dev.txt) | Dev/test dependencies | Local dev/test | Broken local test environment |

## 4. Training tests

| File | What it protects |
|---|---|
| [tests/__init__.py](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/training/tests/__init__.py) | Package marker |
| [tests/test_pipeline.py](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/training/tests/test_pipeline.py) | fetch/features/trainer/exporter unit contracts |
| [tests/test_train_cli.py](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/training/tests/test_train_cli.py) | CLI edge cases and artifact path correctness |

## 5. Why this matters

Most perceived “AI quality” issues are actually data/feature/label problems. These files are the quality engine behind model behavior.
