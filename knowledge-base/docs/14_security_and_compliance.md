# 14 Security and Compliance

## Purpose and audience

For security, risk, and engineering teams operating AI in regulated financial journeys.

## Beginner explanation

Security is not optional. The platform must protect customer data and prevent unsafe model behavior.

## Implemented controls in this repo

- API-level tenant authentication headers
- PII filtering in SDK client payload shaping
- protected-context sanitization in decision route
- user-facing outputs avoid underwriting score exposure

## Required production controls

- TLS everywhere (in transit encryption)
- encrypted storage for logs and model artifacts
- least-privilege IAM roles
- environment-specific secrets from secret manager/vault
- audit logs for config/model/experiment changes

## Data governance recommendations

- define allowed context schema per capability
- block protected attributes from decision features
- apply retention policies for event/decision logs
- support data subject deletion workflows where applicable

## Compliance operating checklist

- pre-release review for new feature fields
- documented model change approvals
- fairness and bias slices in rollout reports
- incident response runbook for harmful interventions

## Why this matters

In financial onboarding, trust and compliance are foundational. Secure design is a product requirement, not an infrastructure afterthought.
