# E2E Tests — Credit Card Demo App

Playwright test suite covering the full application flow.

## Setup

```bash
cd e2e
npm install
npx playwright install
```

## Running Tests

```bash
# Run all tests (headless)
npm test

# Run with browser visible
npm run test:headed

# Interactive UI mode (great for debugging)
npm run test:ui

# View last HTML report
npm run test:report
```

## Prerequisites

The demo app is auto-started by Playwright on `http://localhost:5173`.

For AI adaptation tests that use real backend calls, also start the platform:

```bash
cd ai-platform
docker compose up --build
```

Playwright `global-setup.ts` can also prepare trained local ML artifacts automatically:

```bash
# default behavior (prepare seeded data + retrained model)
npm test

# skip ML prep when debugging non-ML tests
E2E_PREP_ML=0 npm test
```

## Test Structure

```
tests/
  pages/                    # Page Object Models
    MarketSelectPage.ts
    JourneyPage.ts
    ConfirmationPage.ts
  market-select.spec.ts     # Market selection screen
  journey-happy-path.spec.ts # Full happy path for all 3 markets
  validation.spec.ts        # Form validation errors
  navigation.spec.ts        # Back navigation + progress bar
  demo-mode.spec.ts         # Demo Mode toggle + scenario simulator
  ai-adaptation.spec.ts     # Mixed live backend + mocked deterministic UI checks
  ai-real-behavior.spec.ts  # Live trained-model behavior checks (no decision mocking)
  session-management.spec.ts # Session ID + tenantId correctness
```

## Coverage

| Area | Tests |
|---|---|
| Market selection (US/IN/UK) | ✓ |
| Full happy path end-to-end | ✓ |
| Form validation errors | ✓ |
| Back navigation + data preservation | ✓ |
| Progress bar | ✓ |
| Demo Mode toggle | ✓ |
| Scenario simulator | ✓ |
| SHOW_NUDGE / SHOW_HELP / SIMPLIFY_FORM / NO_ACTION | ✓ |
| Backend error resilience | ✓ |
| Inactivity timer | ✓ |
| Session ID format + uniqueness | ✓ |
| TenantId per market | ✓ |
