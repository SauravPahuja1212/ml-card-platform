# AI Platform Deep Dive (Batch-Based)

This track is a full onboarding curriculum for `ai-platform/`.
It is written for:

- beginners (new to AI/ML, Python, MongoDB)
- mid-level engineers (implementation and debugging)
- senior engineers (architecture and tradeoff reasoning)

## Why this track exists

The standard docs in `knowledge-base/docs/` explain architecture and concepts.
This deep-dive track explains the *actual codebase* file-by-file and flow-by-flow.

## How to use this track

1. Start with [00_study_plan.md](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deep-dive/ai-platform/00_study_plan.md)
2. Read batches in order (`01` to `12`)
3. Keep [98_all_files_coverage_map.md](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deep-dive/ai-platform/98_all_files_coverage_map.md) open to verify where each file is documented
4. Use [line-by-line/README.md](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deep-dive/ai-platform/line-by-line/README.md) for critical runtime files
5. For any file you edit, review the corresponding batch section first

## Batch map

- [01 System Map and Request Lifecycle](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deep-dive/ai-platform/01_system_map_and_request_lifecycle.md)
- [02 Gateway Runtime (Block-by-Block)](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deep-dive/ai-platform/02_gateway_runtime_block_by_block.md)
- [03 AI Service Runtime (Block-by-Block)](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deep-dive/ai-platform/03_ai_service_block_by_block.md)
- [04 Feature Builder (Cross-Language Consistency)](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deep-dive/ai-platform/04_feature_builder_block_by_block.md)
- [05 Training and Label Engineering](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deep-dive/ai-platform/05_training_and_labels_block_by_block.md)
- [06 Config, Rules, Experiments, and Safety Contracts](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deep-dive/ai-platform/06_config_rules_experiments_safety.md)
- [07 Testing Strategy and What Each Suite Protects](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deep-dive/ai-platform/07_testing_strategy_and_quality_gates.md)
- [08 Production Hardening and Upgrade Playbook](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deep-dive/ai-platform/08_production_hardening_playbook.md)
- [09 Gateway Complete File Walkthrough](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deep-dive/ai-platform/09_gateway_complete_file_walkthrough.md)
- [10 AI Service Complete File Walkthrough](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deep-dive/ai-platform/10_ai_service_complete_file_walkthrough.md)
- [11 Training and Feature-Builder Complete Walkthrough](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deep-dive/ai-platform/11_training_and_feature_builder_complete_walkthrough.md)
- [12 Ops, Deployment, and Remaining Files](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deep-dive/ai-platform/12_ops_deployment_and_remaining_files.md)
- [98 All Files Coverage Map](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deep-dive/ai-platform/98_all_files_coverage_map.md)
- [99 Full File Inventory and Ownership Map](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deep-dive/ai-platform/99_file_inventory.md)
- [Line-by-Line Module Track](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deep-dive/ai-platform/line-by-line/README.md)

## Reading promise

This deep-dive intentionally explains:

- what each code block does
- why it is implemented that way
- what breaks if changed/removed
- hidden assumptions and edge cases
- practical refactor-safe modification guidance
