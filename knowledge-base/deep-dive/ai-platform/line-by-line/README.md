# Line-by-Line Module Track (Core Runtime + ML)

This folder contains deep technical walkthroughs for the highest-risk files in `ai-platform`.

These docs are intentionally written to answer:

- what each block does
- why it exists in this architecture
- what will break if modified incorrectly
- where to add new behavior safely

## Recommended reading order

1. [gateway_decision_route.md](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deep-dive/ai-platform/line-by-line/gateway_decision_route.md)
2. [gateway_pipeline_orchestrator.md](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deep-dive/ai-platform/line-by-line/gateway_pipeline_orchestrator.md)
3. [gateway_ml_decision_policy.md](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deep-dive/ai-platform/line-by-line/gateway_ml_decision_policy.md)
4. [gateway_pre_acquisition_service.md](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deep-dive/ai-platform/line-by-line/gateway_pre_acquisition_service.md)
5. [gateway_event_service.md](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deep-dive/ai-platform/line-by-line/gateway_event_service.md)
6. [ai_service_loader.md](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deep-dive/ai-platform/line-by-line/ai_service_loader.md)
7. [ai_service_predictor.md](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deep-dive/ai-platform/line-by-line/ai_service_predictor.md)
8. [training_pipeline_features.md](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deep-dive/ai-platform/line-by-line/training_pipeline_features.md)
9. [training_policy_training.md](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deep-dive/ai-platform/line-by-line/training_policy_training.md)

## How to use these docs while coding

1. Open one file and its matching deep-dive doc side-by-side.
2. Trace one real request from SDK to model output.
3. Make one minimal change.
4. Run module tests immediately after change.
5. Confirm scope safety and intervention guardrails remain intact.
