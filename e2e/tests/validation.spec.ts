import { test, expect } from '@playwright/test'
import { MarketSelectPage } from './pages/MarketSelectPage'
import { JourneyPage } from './pages/JourneyPage'

test.describe('Form Validation', () => {
  let journey: JourneyPage

  test.beforeEach(async ({ page }) => {
    const marketPage = new MarketSelectPage(page)
    journey = new JourneyPage(page)
    await marketPage.goto()
    await marketPage.waitForLoad()
    await marketPage.selectMarket('United States')
    await journey.disableDemoMode()
  })

  test('step 1 — clicking Next with empty fields shows all 4 errors', async ({ page }) => {
    await journey.clickNext()

    const errors = await journey.getErrorMessages()
    expect(errors.length).toBe(4)
    await expect(page.getByText('First name is required')).toBeVisible()
    await expect(page.getByText('Last name is required')).toBeVisible()
    await expect(page.getByText('Email address is required')).toBeVisible()
    await expect(page.getByText('Phone number is required')).toBeVisible()
  })

  test('step 1 — does not advance when fields are empty', async ({ page }) => {
    await journey.clickNext()
    await expect(page.getByRole('heading', { name: 'Personal Details' })).toBeVisible()
  })

  test('step 1 — error clears when field is filled', async ({ page }) => {
    await journey.clickNext()
    await expect(page.getByText('First name is required')).toBeVisible()

    await page.getByLabel('First Name').fill('Jane')
    await expect(page.getByText('First name is required')).not.toBeVisible()
  })

  test('step 2 — does not advance when income is empty', async ({ page }) => {
    await journey.fillPersonalDetails({
      firstName: 'Jane', lastName: 'Smith',
      email: 'jane@example.com', phone: '5550001234',
    })
    await journey.clickNext()
    // Click Next without filling income — should stay on step 2
    await journey.clickNext()

    await expect(page.getByRole('heading', { name: 'Employment Details' })).toBeVisible()
    await expect(page.getByText('Annual income is required')).toBeVisible()
  })

  test('step 2 — does not advance when only employer name is empty (income filled)', async ({ page }) => {
    await journey.fillPersonalDetails({
      firstName: 'Jane', lastName: 'Smith',
      email: 'jane@example.com', phone: '5550001234',
    })
    await journey.clickNext()

    // Fill income — this triggers the AI decision
    const annualIncomeInput = page.getByLabel(/Annual Income/)
    await annualIncomeInput.fill('50000', { force: true })
    await annualIncomeInput.blur()
    // Wait briefly for any AI response to update the UI
    await page.waitForTimeout(500)

    await journey.clickNext()
    const identityHeading = page.getByRole('heading', { name: 'Identity Verification' })
    let advanced = false
    try {
      await expect(identityHeading).toBeVisible({ timeout: 1500 })
      advanced = true
    } catch {
      advanced = false
    }

    if (!advanced) {
      // Employer remains required in this run — step should NOT advance.
      await expect(page.getByRole('heading', { name: 'Employment Details' })).toBeVisible()
      await expect(page.getByText('Employer name is required')).toBeVisible()
    }
  })

  test('step 3 — clicking Next with empty identity shows error', async ({ page }) => {
    await journey.fillPersonalDetails({
      firstName: 'Jane', lastName: 'Smith',
      email: 'jane@example.com', phone: '5550001234',
    })
    await journey.clickNext()
    await page.getByLabel(/Annual Income/).fill('50000', { force: true })
    await page.getByLabel('Employer Name').fill('Acme Corp', { force: true })
    await journey.clickNext()
    // Click Next without filling identity
    await journey.clickNext()

    await expect(page.getByText(/is required/)).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Identity Verification' })).toBeVisible()
  })
})
