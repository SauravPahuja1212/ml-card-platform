# Feature Engineering (Learning Track)

## Purpose

Teach why feature engineering is the highest-leverage ML activity in this repository.

## Intuition

Models learn from features, not raw events. Better features often beat bigger models.

## Project examples

- hesitation signal: `time_spent + 2*backspaces`
- effort signal: `focus_count` and `keystrokes`
- quality signal: `error_ratio`
- momentum signal: `progress_rate`

## Good feature properties

- deterministic
- easy to compute in real time
- stable across environments
- interpretable by humans

## Consistency rule

Training and inference must use the same feature formulas and order. This repo enforces that through shared feature-spec and dual implementations.

## Beginner checklist

- can you explain what each feature means?
- does the feature leak future information?
- will the feature exist for all sessions?
- is the feature bounded to prevent extreme values?

## Why this matters

Feature quality determines whether policy actions feel context-aware or random.
