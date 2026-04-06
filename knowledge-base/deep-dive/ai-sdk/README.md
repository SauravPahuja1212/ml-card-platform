# AI SDK Deep Dive (Batch-Based)

This track explains the real `ai-sdk` implementation file-by-file.

Audience:

- beginner engineers onboarding to React + TypeScript + AI integration
- mid-level engineers implementing new journeys/markets
- senior engineers reviewing platform safety and extensibility

## Why this track exists

The SDK is the decoupling layer between journey UI and AI platform.
If SDK behavior is misunderstood, teams introduce regressions like infinite calls, stale hints, or scope leakage.

## How to use this track

1. Start with [00_study_plan.md](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deep-dive/ai-sdk/00_study_plan.md)
2. Read batches in order (`01` to `06`)
3. Keep [98_all_files_coverage_map.md](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deep-dive/ai-sdk/98_all_files_coverage_map.md) open to verify full coverage
4. Use [line-by-line/README.md](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deep-dive/ai-sdk/line-by-line/README.md) before editing core runtime files

## Batch map

- [01 SDK Architecture and Data Flow](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deep-dive/ai-sdk/01_sdk_architecture_and_dataflow.md)
- [02 Types and Contracts (Block-by-Block)](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deep-dive/ai-sdk/02_types_and_contracts_block_by_block.md)
- [03 Client and HTTP Layer (Block-by-Block)](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deep-dive/ai-sdk/03_client_http_layer_block_by_block.md)
- [04 Hooks, Provider, Scope Safety, and Hint Lifecycle](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deep-dive/ai-sdk/04_hooks_provider_and_field_lifecycle.md)
- [05 Journey Adapter Orchestration](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deep-dive/ai-sdk/05_journey_adapter_orchestration.md)
- [06 Tests, Packaging, and Extension Playbook](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deep-dive/ai-sdk/06_testing_packaging_and_extension_playbook.md)
- [98 All Files Coverage Map](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deep-dive/ai-sdk/98_all_files_coverage_map.md)
- [99 File Inventory](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deep-dive/ai-sdk/99_file_inventory.md)
- [Line-by-Line Module Track](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deep-dive/ai-sdk/line-by-line/README.md)

## Reading promise

Each batch focuses on:

- what each module does
- why it is implemented this way
- what can break if changed incorrectly
- hidden assumptions and operational risks
- safe extension patterns for new markets/journeys
