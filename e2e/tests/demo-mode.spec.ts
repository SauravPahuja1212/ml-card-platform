import { test, expect } from '@playwright/test'
import { MarketSelectPage } from './pages/MarketSelectPage'
import { JourneyPage } from './pages/JourneyPage'

test.describe('Demo Mode', () => {
  let journey: JourneyPage

  test.beforeEach(async ({ page }) => {
    const marketPage = new MarketSelectPage(page)
    journey = new JourneyPage(page)
    await marketPage.goto()
    await marketPage.waitForLoad()
    await marketPage.selectMarket('United States')
  })

  test('Demo Mode is ON by default — badge and panel are visible', async ({ page }) => {
    await expect(journey.aiBadge()).toBeVisible()
    await expect(journey.decisionPanel()).toBeVisible()
    await expect(journey.scenarioSimulator()).toBeVisible()
  })

  test('toggling Demo Mode OFF hides all overlays', async ({ page }) => {
    await journey.demoToggle().click()

    await expect(journey.aiBadge()).not.toBeVisible()
    await expect(journey.decisionPanel()).not.toBeVisible()
    await expect(journey.scenarioSimulator()).not.toBeVisible()
  })

  test('toggling Demo Mode OFF then ON restores overlays', async ({ page }) => {
    await journey.demoToggle().click()
    await expect(journey.aiBadge()).not.toBeVisible()

    await journey.demoToggle().click()
    await expect(journey.aiBadge()).toBeVisible()
  })

  test('toggling Demo Mode does not clear form data', async ({ page }) => {
    await page.getByLabel('First Name').fill('Jane')
    await journey.demoToggle().click()
    await journey.demoToggle().click()

    await expect(page.getByLabel('First Name')).toHaveValue('Jane')
  })

  test('Demo Mode toggle is visible on market select screen', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('switch', { name: 'Toggle Demo Mode' })).toBeVisible()
  })

  test('Decision Panel shows placeholder when no decision yet', async ({ page }) => {
    await expect(page.getByText('Waiting for decision...')).toBeVisible()
  })

  // ── Scenario Simulator — pill buttons ──────────────────────────────────────

  test('Scenario Simulator shows all 7 scenario pill buttons', async ({ page }) => {
    const sim = journey.scenarioSimulator()
    await expect(sim.getByRole('button', { name: 'Normal User' })).toBeVisible()
    await expect(sim.getByRole('button', { name: 'Hesitant User' })).toBeVisible()
    await expect(sim.getByRole('button', { name: 'Error-Prone User' })).toBeVisible()
    await expect(sim.getByRole('button', { name: 'Near Drop-Off' })).toBeVisible()
    await expect(sim.getByRole('button', { name: 'High-Intent User' })).toBeVisible()
    await expect(sim.getByRole('button', { name: 'Premium User' })).toBeVisible()
    await expect(sim.getByRole('button', { name: 'Email Error Loop' })).toBeVisible()
  })

  // ── AI ON/OFF toggle ────────────────────────────────────────────────────────

  test('AI ON/OFF toggle is visible in demo overlay', async ({ page }) => {
    await expect(journey.aiToggle()).toBeVisible()
  })

  test('AI toggle shows ON by default', async ({ page }) => {
    await expect(page.getByRole('button', { name: 'AI ON' })).toBeVisible()
  })

  test('clicking AI toggle switches to OFF and shows disabled state in panel', async ({ page }) => {
    await journey.aiToggle().click({ force: true })
    await expect(page.getByRole('button', { name: 'AI OFF' })).toBeVisible()
    await expect(page.getByText('AI is disabled — no interventions')).toBeVisible()
  })

  test('toggling AI OFF then ON restores decision panel', async ({ page }) => {
    await journey.aiToggle().click({ force: true })
    await expect(page.getByText('AI is disabled — no interventions')).toBeVisible()

    await journey.aiToggle().click({ force: true })
    await expect(page.getByText('Waiting for decision...')).toBeVisible()
  })

  // ── Integration Showcase ────────────────────────────────────────────────────

  test('integration showcase toggle is visible', async ({ page }) => {
    await expect(journey.integrationShowcaseToggle()).toBeVisible()
  })

  test('clicking </> shows integration showcase with 3 steps', async ({ page }) => {
    await journey.integrationShowcaseToggle().click({ force: true })

    await expect(page.getByText('Enable AI in 3 Steps')).toBeVisible()
    await expect(page.getByText('Install SDK')).toBeVisible()
    await expect(page.getByText('Add config')).toBeVisible()
    await expect(page.getByText('Use hooks')).toBeVisible()
  })

  test('clicking </> again hides the showcase', async ({ page }) => {
    await journey.integrationShowcaseToggle().click({ force: true })
    await expect(page.getByText('Enable AI in 3 Steps')).toBeVisible()

    await journey.integrationShowcaseToggle().click({ force: true })
    await expect(page.getByText('Enable AI in 3 Steps')).not.toBeVisible()
  })
})

test.describe('Demo Mode — Scenario Simulator', () => {
  test('selecting Normal User scenario resets to step 1', async ({ page }) => {
    const marketPage = new MarketSelectPage(page)
    const journey = new JourneyPage(page)

    await marketPage.goto()
    await marketPage.waitForLoad()
    await marketPage.selectMarket('United States')

    // Advance to step 2
    await journey.fillPersonalDetails({
      firstName: 'Jane', lastName: 'Smith',
      email: 'jane@example.com', phone: '5550001234',
    })
    await journey.clickNext()
    await expect(page.getByRole('heading', { name: 'Employment Details' })).toBeVisible()

    // Run scenario — should reset to step 1
    await journey.selectScenario('Normal User')
    await expect(page.getByRole('heading', { name: 'Personal Details' })).toBeVisible({ timeout: 10000 })
  })

  test('selecting Hesitant User scenario resets to step 1', async ({ page }) => {
    const marketPage = new MarketSelectPage(page)
    const journey = new JourneyPage(page)

    await marketPage.goto()
    await marketPage.waitForLoad()
    await marketPage.selectMarket('United States')

    await journey.selectScenario('Hesitant User')
    await expect(page.getByRole('heading', { name: 'Personal Details' })).toBeVisible({ timeout: 10000 })
  })

  test('selecting High-Intent User scenario resets to step 1', async ({ page }) => {
    const marketPage = new MarketSelectPage(page)
    const journey = new JourneyPage(page)

    await marketPage.goto()
    await marketPage.waitForLoad()
    await marketPage.selectMarket('United States')

    await journey.selectScenario('High-Intent User')
    await expect(page.getByRole('heading', { name: 'Personal Details' })).toBeVisible({ timeout: 10000 })
  })

  test('selecting Email Error Loop scenario resets to step 1', async ({ page }) => {
    const marketPage = new MarketSelectPage(page)
    const journey = new JourneyPage(page)

    await marketPage.goto()
    await marketPage.waitForLoad()
    await marketPage.selectMarket('United States')

    await journey.selectScenario('Email Error Loop')
    await expect(page.getByRole('heading', { name: 'Personal Details' })).toBeVisible({ timeout: 10000 })
  })

  test('active scenario pill gets highlighted ring', async ({ page }) => {
    const marketPage = new MarketSelectPage(page)
    const journey = new JourneyPage(page)

    await marketPage.goto()
    await marketPage.waitForLoad()
    await marketPage.selectMarket('United States')

    await journey.selectScenario('Hesitant User')

    // Active pill should have ring-2 class
    const pill = journey.scenarioSimulator().getByRole('button', { name: 'Hesitant User' })
    await expect(pill).toHaveClass(/ring-2/)
  })
})
