# Experimentation (ML Learning)

## Purpose

Show how experimentation closes the learning loop for ML decisions.

## Core idea

Without controlled experiments, you cannot tell whether a model change caused improvement.

## Recommended sequence

1. shadow test candidate model.
2. run limited hybrid rollout.
3. compare against control.
4. inspect both business and safety metrics.
5. promote or rollback.

## What to measure

- weighted funnel quality
- intervention relevance (accepted vs dismissed)
- no-action stability
- latency and error impact

## Statistical mindset

Look for sustained, significant improvement across meaningful segments. Avoid overreacting to short-term noise.

## Why this matters

Experimentation turns model iteration into a disciplined engineering process instead of guesswork.
