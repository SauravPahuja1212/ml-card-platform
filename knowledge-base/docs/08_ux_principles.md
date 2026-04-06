# 08 UX Principles

## Purpose and audience

For product, design, and engineering teams responsible for user-safe AI assistance behavior.

## Beginner explanation

AI should help users complete forms, not interrupt or confuse them.

## Non-negotiable UX rules

- never remove active fields abruptly
- never stack multiple simultaneous hints
- keep all AI hints dismissible
- avoid mentioning internal model logic in user copy
- default to no-op when confidence and context are weak

## Supported progressive assistance patterns

- `SHOW_TOOLTIP`: inline, local guidance
- `MARK_OPTIONAL`: keep field visible, mark skippable
- `COLLAPSE_SECTION`: only optional sections
- `SHOW_NUDGE`: contextual page-level encouragement

## Hint lifecycle policy

- only one active field hint at a time
- clear hint on blur/edit/validity change/timeout
- enforce cooldown before next intervention
- enforce session attention budget

## Messaging principles

- concise and action-oriented
- non-judgmental tone
- no AI disclosure in end-user copy
- no protected-attribute or underwriting rationale

## Example anti-pattern

Bad: user pauses 2 seconds on first field and receives "Take a break" nudge.

Correct: wait for sufficient evidence (session age, progress, repeated hesitation) before escalating intervention.

## Why this matters

UX-safe guardrails directly affect trust, completion, and long-term acceptance of adaptive experiences.
