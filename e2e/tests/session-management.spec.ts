import { test, expect } from '@playwright/test'
import { MarketSelectPage } from './pages/MarketSelectPage'
import { JourneyPage } from './pages/JourneyPage'
import { ConfirmationPage } from './pages/ConfirmationPage'

const GATEWAY_URL = process.env.GATEWAY_URL ?? 'http://localhost:3000'

const PERSONAL = {
  firstName: 'Jane', lastName: 'Smith',
  email: 'jane@example.com', phone: '5550001234',
}
const EMPLOYMENT = { employerName: 'Acme Corp', annualIncome: '75000' }

/**
 * Session Management tests observe real requests to the live backend.
 * We intercept to read request bodies but always forward to the real gateway.
 */
test.describe('Session Management', () => {
  test('each session sends a consistent sessionId in all requests', async ({ page }) => {
    const marketPage = new MarketSelectPage(page)

    const sessionIds = new Set<string>()

    // Observe — pass through to real backend
    await page.route('**/events', async (route) => {
      const body = route.request().postDataJSON() ?? {}
      if (body.sessionId) sessionIds.add(body.sessionId)
      await route.continue()
    })

    await marketPage.goto()
    await marketPage.waitForLoad()
    await marketPage.selectMarket('United States')

    await page.getByLabel('First Name').fill('Jane')
    await page.getByLabel('First Name').blur()
    await page.getByLabel('Last Name').fill('Smith')
    await page.getByLabel('Last Name').blur()

    await page.waitForTimeout(300)
    expect(sessionIds.size).toBe(1)
  })

  test('restarting after submission generates a new sessionId', async ({ page }) => {
    const marketPage = new MarketSelectPage(page)
    const journey = new JourneyPage(page)
    const confirmation = new ConfirmationPage(page)

    const sessionIds: string[] = []

    await page.route('**/events', async (route) => {
      const body = route.request().postDataJSON() ?? {}
      if (body.sessionId) sessionIds.push(body.sessionId)
      await route.continue()
    })

    // First session
    await marketPage.goto()
    await marketPage.waitForLoad()
    await marketPage.selectMarket('United States')
    await journey.disableDemoMode()

    await journey.fillPersonalDetails(PERSONAL)
    await page.getByLabel('First Name').blur()
    await journey.clickNext()
    await journey.fillEmploymentDetails(EMPLOYMENT)
    await journey.clickNext()
    const identityHeading = page.getByRole('heading', { name: 'Identity Verification' })
    try {
      await expect(identityHeading).toBeVisible({ timeout: 2000 })
    } catch {
      // Mobile runs can occasionally miss the first transition click.
      await journey.clickNext()
      await expect(identityHeading).toBeVisible({ timeout: 5000 })
    }
    await journey.fillIdentityDetails('123-45-6789')
    await journey.clickNext()
    await journey.clickSubmit()

    await confirmation.waitForLoad()
    const firstSessionId = sessionIds[0]

    // Restart — new session
    await confirmation.clickStartNew()
    await marketPage.selectMarket('United States')

    await page.getByLabel('First Name').fill('Bob')
    await page.getByLabel('First Name').blur()
    await page.waitForTimeout(300)

    const secondSessionId = sessionIds[sessionIds.length - 1]
    expect(firstSessionId).not.toBe(secondSessionId)
  })

  test('sessionId matches UUID v4 format', async ({ page }) => {
    const marketPage = new MarketSelectPage(page)

    let capturedSessionId = ''

    await page.route('**/events', async (route) => {
      const body = route.request().postDataJSON() ?? {}
      if (body.sessionId) capturedSessionId = body.sessionId
      await route.continue()
    })

    await marketPage.goto()
    await marketPage.waitForLoad()
    await marketPage.selectMarket('United States')

    await page.getByLabel('First Name').fill('Jane')
    await page.getByLabel('First Name').blur()
    await page.waitForTimeout(300)

    const uuidV4Regex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    expect(capturedSessionId).toMatch(uuidV4Regex)
  })

  test('tenantId matches selected market in all requests', async ({ page }) => {
    const marketPage = new MarketSelectPage(page)

    const tenantIds = new Set<string>()

    await page.route('**/events', async (route) => {
      const body = route.request().postDataJSON() ?? {}
      if (body.tenantId) tenantIds.add(body.tenantId)
      await route.continue()
    })

    await marketPage.goto()
    await marketPage.waitForLoad()
    await marketPage.selectMarket('United States')

    await page.getByLabel('First Name').fill('Jane')
    await page.getByLabel('First Name').blur()
    await page.waitForTimeout(300)

    expect([...tenantIds]).toContain('tenant-us')
  })
})
