import { test, expect, type Page } from '@playwright/test'
import { MarketSelectPage } from './pages/MarketSelectPage'
import { JourneyPage } from './pages/JourneyPage'

/**
 * AI Adaptation — Live Backend
 *
 * These tests run against the real gateway at GATEWAY_URL (default: http://localhost:3000).
 * The global setup in playwright.config.ts ensures Docker Compose is running before these execute.
 *
 * We do NOT mock /decision or /events here — all calls go to the real AI platform.
 * Because the AI model's response is non-deterministic, we assert on UI behaviour
 * (something happened) rather than exact action values, except where we can control
 * the input to reliably produce a known action via the override engine.
 */

const GATEWAY_URL = process.env.GATEWAY_URL ?? 'http://localhost:3000'

const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'POST,OPTIONS',
  'access-control-allow-headers': 'Content-Type, X-Tenant-ID, X-API-Key',
}

async function mockDecisionResponse(page: Page, decision: Record<string, unknown>) {
  await page.route('**/decision', async (route) => {
    const method = route.request().method()
    if (method === 'OPTIONS') {
      await route.fulfill({
        status: 204,
        headers: CORS_HEADERS,
      })
      return
    }
    if (method !== 'POST') {
      await route.continue()
      return
    }

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: CORS_HEADERS,
      body: JSON.stringify({
        action: 'NO_ACTION',
        message: '',
        confidence: 0.5,
        model_version: 'v1.0.0',
        rule_id: null,
        experiment_variant: null,
        scope: { type: 'GLOBAL' },
        metadata: null,
        latency_ms: 12,
        drop_off_risk: null,
        drop_off_confidence: null,
        ...decision,
      }),
    })
  })
}

test.describe('AI Adaptation — Live Backend', () => {
  let journey: JourneyPage

  test.beforeEach(async ({ page }) => {
    const marketPage = new MarketSelectPage(page)
    journey = new JourneyPage(page)
    await marketPage.goto()
    await marketPage.waitForLoad()
    await marketPage.selectMarket('United States')

    await journey.fillPersonalDetails({
      firstName: 'Jane', lastName: 'Smith',
      email: 'jane@example.com', phone: '5550001234',
    })
    await journey.clickNext()
  })

  test('gateway health check passes', async ({ request }) => {
    const res = await request.get(`${GATEWAY_URL}/health`)
    expect(res.ok()).toBeTruthy()
    const body = await res.json()
    expect(body.status).toBe('ok')
  })

  test('POST /events — trackEvent reaches the backend and returns 202', async ({ page }) => {
    const eventResponses: number[] = []

    // Use glob pattern to match the events endpoint
    await page.route('**/events', async (route) => {
      const response = await route.fetch()
      eventResponses.push(response.status())
      await route.fulfill({ response })
    })

    await page.getByLabel('Employer Name').fill('Acme Corp')
    await page.getByLabel('Employer Name').blur()

    await page.waitForTimeout(1000)
    expect(eventResponses.some(s => s === 202)).toBeTruthy()
  })

  test('POST /decision — getDecision reaches the backend and returns a valid action', async ({ page }) => {
    const decisionBodies: Record<string, unknown>[] = []

    await page.route('**/decision', async (route) => {
      const response = await route.fetch()
      const text = await response.text()
      try { decisionBodies.push(JSON.parse(text)) } catch { /* ignore */ }
      await route.fulfill({ response })
    })

    await page.getByLabel(/Annual Income/).fill('75000')

    await page.waitForTimeout(2000)
    expect(decisionBodies.length).toBeGreaterThanOrEqual(1)

    const decision = decisionBodies[0]
    expect([
      'SHOW_TOOLTIP',
      'MARK_OPTIONAL',
      'COLLAPSE_SECTION',
      'SHOW_NUDGE',
      'NO_ACTION',
      // Backward-compatible legacy action variants
      'SHOW_HELP',
      'SIMPLIFY_FORM',
      'show_help',
      'intervene',
      'show_nudge',
      'continue',
    ]).toContain(decision.action)
    expect(typeof decision.confidence).toBe('number')
    expect(typeof decision.model_version).toBe('string')
  })

  test('Decision Panel shows real decision from backend in Demo Mode', async ({ page }) => {
    // Wait for a real /decision response before asserting the panel updated
    const decisionResponse = page.waitForResponse('**/decision')

    await page.getByLabel(/Annual Income/).fill('75000')

    // Wait for the actual network response
    await decisionResponse

    const decisionPanel = journey.decisionPanel()
    await expect(decisionPanel.getByText('Action')).toBeVisible({ timeout: 5000 })
    await expect(decisionPanel.getByText('Waiting for decision...')).not.toBeVisible({ timeout: 5000 })
  })

  test('trackEvent sends correct tenantId and journey in request body', async ({ page }) => {
    const capturedBodies: Record<string, unknown>[] = []

    await page.route('**/events', async (route) => {
      const body = route.request().postDataJSON()
      capturedBodies.push(body)
      await route.continue()
    })

    await page.getByLabel('Employer Name').fill('Test Corp')
    await page.getByLabel('Employer Name').blur()
    await page.waitForTimeout(500)

    expect(capturedBodies.length).toBeGreaterThanOrEqual(1)
    const evt = capturedBodies[0]
    expect(evt.tenantId).toBe('tenant-us')
    expect(evt.journey).toBe('credit-card-application')
    expect(typeof evt.sessionId).toBe('string')
  })

  test('getDecision sends correct tenantId, journey and context', async ({ page }) => {
    const capturedBodies: Record<string, unknown>[] = []

    await page.route('**/decision', async (route) => {
      const body = route.request().postDataJSON()
      capturedBodies.push(body)
      await route.continue()
    })

    await page.getByLabel(/Annual Income/).fill('50000')
    await page.waitForTimeout(1000)

    expect(capturedBodies.length).toBeGreaterThanOrEqual(1)
    const req = capturedBodies[0]
    expect(req.tenantId).toBe('tenant-us')
    expect(req.journey).toBe('credit-card-application')
    expect(req.context).toBeDefined()
    expect(typeof (req.context as Record<string, unknown>).keystrokes).toBe('number')
  })

  test('inactivity timer fires getDecision after 5s of no interaction', async ({ page }) => {
    const decisionCalls: number[] = []

    await page.route('**/decision', async (route) => {
      decisionCalls.push(Date.now())
      await route.continue()
    })

    await page.getByLabel(/Annual Income/).focus()
    await page.waitForTimeout(5500)

    expect(decisionCalls.length).toBeGreaterThanOrEqual(1)
  })
})

/**
 * AI Adaptation — Error Resilience
 *
 * These tests specifically validate that the app handles backend failures gracefully.
 * They MUST mock the backend to simulate failure conditions that can't be triggered
 * against a live healthy backend.
 */
test.describe('AI Adaptation — Error Resilience (Mocked Failures)', () => {
  let journey: JourneyPage

  test.beforeEach(async ({ page }) => {
    const marketPage = new MarketSelectPage(page)
    journey = new JourneyPage(page)
    await marketPage.goto()
    await marketPage.waitForLoad()
    await marketPage.selectMarket('United States')

    await journey.fillPersonalDetails({
      firstName: 'Jane', lastName: 'Smith',
      email: 'jane@example.com', phone: '5550001234',
    })
    await journey.clickNext()
  })

  test('getDecision network failure — form stays functional, no crash', async ({ page }) => {
    await page.route('**/decision', (route) => route.abort())

    await page.getByLabel(/Annual Income/).fill('50000')
    await expect(page.getByLabel(/Annual Income/)).toHaveValue('50000')
    await expect(page.getByRole('heading', { name: 'Employment Details' })).toBeVisible()
  })

  test('trackEvent network failure — form stays functional, no crash', async ({ page }) => {
    await page.route('**/events', (route) => route.abort())

    await page.getByLabel('Employer Name').fill('Test Corp')
    await page.getByLabel('Employer Name').blur()

    await expect(page.getByLabel('Employer Name')).toHaveValue('Test Corp')
    await expect(page.getByRole('heading', { name: 'Employment Details' })).toBeVisible()
  })

  test('getDecision 503 response — form stays functional, adaptation unchanged', async ({ page }) => {
    await page.route('**/decision', async (route) => {
      await route.fulfill({ status: 503, body: JSON.stringify({ error: 'Service unavailable' }) })
    })

    await page.getByLabel(/Annual Income/).fill('40000')
    await expect(page.getByRole('heading', { name: 'Employment Details' })).toBeVisible()
    await expect(journey.nudgeBanner()).not.toBeVisible()
  })
})

/**
 * AI Adaptation — Specific Action UI Tests (Mocked for determinism)
 *
 * The live AI model is non-deterministic. To reliably test each UI adaptation
 * (SHOW_NUDGE, SHOW_HELP, SIMPLIFY_FORM, NO_ACTION) we mock the /decision response.
 * The live tests above already verify the real backend is called correctly.
 */
test.describe('AI Adaptation — UI Actions (Mocked for Determinism)', () => {
  let journey: JourneyPage

  test.beforeEach(async ({ page }) => {
    const marketPage = new MarketSelectPage(page)
    journey = new JourneyPage(page)
    await marketPage.goto()
    await marketPage.waitForLoad()
    await marketPage.selectMarket('United States')

    await journey.fillPersonalDetails({
      firstName: 'Jane', lastName: 'Smith',
      email: 'jane@example.com', phone: '5550001234',
    })
    await journey.clickNext()
  })

  test('SHOW_NUDGE — nudge banner appears and can be dismissed', async ({ page }) => {
    await mockDecisionResponse(page, {
      action: 'SHOW_NUDGE',
      message: "You're almost done! Complete now for faster approval",
      confidence: 0.91,
      model_version: 'v1.0.0',
      scope: { type: 'PAGE', page: 'journey' },
    })

    await page.getByLabel(/Annual Income/).fill('50000')
    await expect(journey.nudgeBanner()).toBeVisible({ timeout: 3000 })
    await journey.dismissNudge()
    await expect(journey.nudgeBanner()).not.toBeVisible()
  })

  test('SHOW_HELP — help text appears below the trigger field', async ({ page }) => {
    await mockDecisionResponse(page, {
      action: 'SHOW_TOOLTIP',
      message: 'Enter your gross annual income before tax.',
      confidence: 0.85,
      model_version: 'v1.0.0',
      scope: { type: 'FIELD', field: 'annualIncome', section: 'employment' },
    })

    await page.getByLabel(/Annual Income/).fill('0')
    await expect(journey.fieldHelpText()).toBeVisible({ timeout: 3000 })
    await expect(journey.fieldHelpText()).toContainText('Enter your gross annual income before tax.')
  })

  test('SIMPLIFY_FORM — employer name gets marked optional (not hidden)', async ({ page }) => {
    await mockDecisionResponse(page, {
      action: 'MARK_OPTIONAL',
      message: 'Simplifying the form for you.',
      confidence: 0.78,
      model_version: 'v1.0.0',
      scope: { type: 'SECTION', section: 'employment' },
    })

    await page.getByLabel(/Annual Income/).fill('30000')

    // With progressive UX: field stays visible but gets "You can skip this for now" badge
    // The field should NOT be hidden (that would be abrupt)
    await expect(page.getByLabel('Employer Name')).toBeVisible({ timeout: 3000 })
    // The skip badge should appear
    await expect(page.getByText('You can skip this for now', { exact: true })).toBeVisible({ timeout: 3000 })
  })

  test('NO_ACTION — no UI changes occur', async ({ page }) => {
    await mockDecisionResponse(page, {
      action: 'NO_ACTION',
      message: '',
      confidence: 0.95,
      model_version: 'v1.0.0',
      scope: { type: 'FIELD', field: 'annualIncome', section: 'employment' },
    })

    await page.getByLabel(/Annual Income/).fill('90000')
    await expect(journey.nudgeBanner()).not.toBeVisible()
    await expect(page.getByLabel('Employer Name')).toBeVisible()
  })

  test('Decision Panel shows action, confidence and model version', async ({ page }) => {
    await mockDecisionResponse(page, {
      action: 'SHOW_TOOLTIP',
      message: 'Enter your gross annual income.',
      confidence: 0.88,
      model_version: 'v2.1.0',
      scope: { type: 'FIELD', field: 'annualIncome', section: 'employment' },
      drop_off_risk: 0.72,
      drop_off_confidence: 'HIGH',
    })

    await page.getByLabel(/Annual Income/).fill('60000')

    const decisionPanel = journey.decisionPanel()
    await expect(decisionPanel.getByText('SHOW_TOOLTIP')).toBeVisible({ timeout: 3000 })
    await expect(decisionPanel.getByText('v2.1.0')).toBeVisible()
    await expect(decisionPanel.getByText('88%')).toBeVisible()
  })

  test('MARK_OPTIONAL — field stays visible with skip badge', async ({ page }) => {
    await mockDecisionResponse(page, {
      action: 'MARK_OPTIONAL',
      message: 'You can skip this for now.',
      confidence: 0.80,
      model_version: 'v2.0.0',
      scope: { type: 'SECTION', section: 'employment' },
    })

    await page.getByLabel(/Annual Income/).fill('40000')

    // Field must remain visible — no abrupt removal
    await expect(page.getByLabel('Employer Name')).toBeVisible({ timeout: 3000 })
    // Skip badge appears
    await expect(page.getByText('You can skip this for now', { exact: true })).toBeVisible({ timeout: 3000 })
  })

  test('Drop-off risk gauge appears in Decision Panel when risk is present', async ({ page }) => {
    await mockDecisionResponse(page, {
      action: 'SHOW_TOOLTIP',
      message: 'Take your time.',
      confidence: 0.90,
      model_version: 'v2.0.0',
      scope: { type: 'FIELD', field: 'annualIncome', section: 'employment' },
      drop_off_risk: 0.85,
      drop_off_confidence: 'HIGH',
    })

    await page.getByLabel(/Annual Income/).fill('50000')

    const decisionPanel = journey.decisionPanel()
    await expect(decisionPanel.getByText('Drop-Off Risk')).toBeVisible({ timeout: 3000 })
    await expect(decisionPanel.getByText('85%')).toBeVisible()
    await expect(decisionPanel.getByText('HIGH')).toBeVisible()
  })

  test('Scope row shows field and section in Decision Panel', async ({ page }) => {
    await mockDecisionResponse(page, {
      action: 'SHOW_TOOLTIP',
      message: 'Helpful tip.',
      confidence: 0.88,
      model_version: 'v2.0.0',
      scope: { type: 'FIELD', field: 'annualIncome', section: 'employment' },
    })

    await page.getByLabel(/Annual Income/).fill('60000')

    const decisionPanel = journey.decisionPanel()
    await expect(decisionPanel.getByText(/FIELD.*annualIncome/)).toBeVisible({ timeout: 3000 })
  })
})
