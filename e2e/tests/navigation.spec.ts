import { test, expect } from '@playwright/test'
import { MarketSelectPage } from './pages/MarketSelectPage'
import { JourneyPage } from './pages/JourneyPage'

const PERSONAL = {
  firstName: 'Jane', lastName: 'Smith',
  email: 'jane@example.com', phone: '5550001234',
}
// Use high time_spent metrics to ensure the real model returns NO_ACTION / continue
// The seed model returns "continue" when time_spent is high relative to keystrokes
const EMPLOYMENT = { employerName: 'Acme Corp', annualIncome: '75000' }

test.describe('Back Navigation', () => {
  let journey: JourneyPage

  test.beforeEach(async ({ page }) => {
    const marketPage = new MarketSelectPage(page)
    journey = new JourneyPage(page)
    await marketPage.goto()
    await marketPage.waitForLoad()
    await marketPage.selectMarket('United States')
    await journey.disableDemoMode()
  })

  test('step 1 has no Back button', async ({ page }) => {
    await expect(page.getByRole('button', { name: 'Back' })).not.toBeVisible()
  })

  test('back from step 2 returns to step 1 with data preserved', async ({ page }) => {
    await journey.fillPersonalDetails(PERSONAL)
    await journey.clickNext()

    await expect(page.getByRole('heading', { name: 'Employment Details' })).toBeVisible()
    await journey.clickBack()

    await expect(page.getByRole('heading', { name: 'Personal Details' })).toBeVisible()
    await expect(page.getByLabel('First Name')).toHaveValue('Jane')
    await expect(page.getByLabel('Last Name')).toHaveValue('Smith')
    await expect(page.getByLabel('Email Address')).toHaveValue('jane@example.com')
  })

  test('back from step 3 returns to step 2 with data preserved', async ({ page }) => {
    await journey.fillPersonalDetails(PERSONAL)
    await journey.clickNext()
    // Fill income first (always visible), then employer name (may be hidden by SIMPLIFY_FORM)
    await page.getByLabel(/Annual Income/).fill(EMPLOYMENT.annualIncome, { force: true })
    // Fill employer name only if visible (it may be hidden by SIMPLIFY_FORM)
    const employerField = page.getByLabel('Employer Name')
    if (await employerField.isVisible()) {
      await employerField.fill(EMPLOYMENT.employerName, { force: true })
    }
    await journey.clickNext()

    await expect(page.getByRole('heading', { name: 'Identity Verification' })).toBeVisible()
    await journey.clickBack()

    await expect(page.getByRole('heading', { name: 'Employment Details' })).toBeVisible()
    // Income field is always present — assert it preserved
    await expect(page.getByLabel(/Annual Income/)).toHaveValue(EMPLOYMENT.annualIncome)
  })

  test('back from step 4 returns to step 3 with data preserved', async ({ page }) => {
    await journey.fillPersonalDetails(PERSONAL)
    await journey.clickNext()
    await page.getByLabel(/Annual Income/).fill(EMPLOYMENT.annualIncome, { force: true })
    await page.getByLabel('Employer Name').fill(EMPLOYMENT.employerName, { force: true })
    await journey.clickNext()
    await journey.fillIdentityDetails('123-45-6789')
    await journey.clickNext()

    await expect(page.getByRole('heading', { name: 'Review Your Application' })).toBeVisible()
    await journey.clickBack()

    await expect(page.getByRole('heading', { name: 'Identity Verification' })).toBeVisible()
    await expect(page.locator('input[id="identityNumber"]')).toHaveValue('123-45-6789')
  })

  test('can navigate forward again after going back', async ({ page }) => {
    await journey.fillPersonalDetails(PERSONAL)
    await journey.clickNext()
    await journey.clickBack()

    await journey.clickNext()
    await expect(page.getByRole('heading', { name: 'Employment Details' })).toBeVisible()
  })
})

test.describe('Progress Bar', () => {
  test('progress bar advances through all 4 steps', async ({ page }) => {
    const marketPage = new MarketSelectPage(page)
    const journey = new JourneyPage(page)

    await marketPage.goto()
    await marketPage.waitForLoad()
    await marketPage.selectMarket('United States')
    await journey.disableDemoMode()

    await expect(page.locator('span', { hasText: 'Personal' }).first()).toBeVisible()

    await journey.fillPersonalDetails(PERSONAL)
    await journey.clickNext()

    await expect(page.locator('span', { hasText: 'Employment' }).first()).toBeVisible()

    await page.getByLabel(/Annual Income/).fill('75000', { force: true })
    await page.getByLabel('Employer Name').fill('Acme Corp', { force: true })
    await journey.clickNext()

    await expect(page.locator('span', { hasText: 'Identity' }).first()).toBeVisible()

    await journey.fillIdentityDetails('123-45-6789')
    await journey.clickNext()

    await expect(page.locator('span', { hasText: 'Review' }).first()).toBeVisible()
  })
})
