# AI vs ML

## Purpose

Clarify terminology so teams align on what this platform actually does.

## Simple intuition

- AI is the overall capability: system behaves intelligently.
- ML is one technique inside AI: learn patterns from data.

In this project, AI is not only models. It is models + rules + safety + UX + experimentation.

## In this repository

- AI without ML example: deterministic fallback rules for card-fit and safety guardrails.
- ML example: policy model scoring expected reward per action.
- orchestration glue: decision engine picks one safe action.

## Why this distinction matters

If teams think AI equals only model training, they miss critical production requirements like scope safety, rollout, and observability.

## Practical takeaway

When proposing an improvement, always specify which layer changes:

- model layer
- rule/guardrail layer
- experimentation layer
- SDK/UX rendering layer

That makes design and risk review much faster.
