import { test, expect } from '@playwright/test'
import { MarketSelectPage } from './pages/MarketSelectPage'
import { JourneyPage } from './pages/JourneyPage'
import { ConfirmationPage } from './pages/ConfirmationPage'

const US_DATA = {
  personal: {
    firstName: 'Jane',
    lastName: 'Smith',
    email: 'jane.smith@example.com',
    phone: '+1 555 000 1234',
  },
  employment: {
    employerName: 'Acme Corp',
    annualIncome: '85000',
  },
  identity: '123-45-6789',
}

/**
 * Helper: fill employment step resilient to SIMPLIFY_FORM.
 * The real AI model may hide Employer Name — always fill income first,
 * then fill employer name only if it's visible.
 */
async function fillEmploymentResilient(page: import('@playwright/test').Page, journey: JourneyPage, data: { employerName: string; annualIncome: string }) {
  await page.getByLabel(/Annual Income/).fill(data.annualIncome, { force: true })
  const employerField = page.getByLabel('Employer Name')
  if (await employerField.isVisible()) {
    await employerField.fill(data.employerName, { force: true })
  }
}

test.describe('Happy Path — Full Application Journey', () => {
  let marketPage: MarketSelectPage
  let journey: JourneyPage
  let confirmation: ConfirmationPage

  test.beforeEach(async ({ page }) => {
    marketPage = new MarketSelectPage(page)
    journey = new JourneyPage(page)
    confirmation = new ConfirmationPage(page)

    await marketPage.goto()
    await marketPage.waitForLoad()
    await marketPage.selectMarket('United States')
    await journey.disableDemoMode()
  })

  test('step 1 — personal details form is visible', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Personal Details' })).toBeVisible()
    await expect(page.getByLabel('First Name')).toBeVisible()
    await expect(page.getByLabel('Last Name')).toBeVisible()
    await expect(page.getByLabel('Email Address')).toBeVisible()
    await expect(page.getByLabel('Phone Number')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Back' })).not.toBeVisible()
  })

  test('step 1 → step 2 with valid data', async ({ page }) => {
    await journey.fillPersonalDetails(US_DATA.personal)
    await journey.clickNext()

    await expect(page.getByRole('heading', { name: 'Employment Details' })).toBeVisible()
  })

  test('step 2 — income field is always visible, Back button present', async ({ page }) => {
    await journey.fillPersonalDetails(US_DATA.personal)
    await journey.clickNext()

    // Income is always required and visible regardless of AI action
    await expect(page.getByLabel(/Annual Income/)).toBeVisible()
    await expect(page.getByRole('button', { name: 'Back' })).toBeVisible()
  })

  test('step 2 → step 3 with valid data', async ({ page }) => {
    await journey.fillPersonalDetails(US_DATA.personal)
    await journey.clickNext()
    await fillEmploymentResilient(page, journey, US_DATA.employment)
    await journey.clickNext()

    await expect(page.getByRole('heading', { name: 'Identity Verification' })).toBeVisible()
  })

  test('step 3 — US market shows SSN field', async ({ page }) => {
    await journey.fillPersonalDetails(US_DATA.personal)
    await journey.clickNext()
    await fillEmploymentResilient(page, journey, US_DATA.employment)
    await journey.clickNext()

    await expect(page.getByText('Social Security Number (SSN)')).toBeVisible()
  })

  test('step 3 → step 4 review screen', async ({ page }) => {
    await journey.fillPersonalDetails(US_DATA.personal)
    await journey.clickNext()
    await fillEmploymentResilient(page, journey, US_DATA.employment)
    await journey.clickNext()
    await journey.fillIdentityDetails(US_DATA.identity)
    await journey.clickNext()

    await expect(page.getByRole('heading', { name: 'Review Your Application' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Submit Application' })).toBeVisible()
  })

  test('review step shows all collected data', async ({ page }) => {
    await journey.fillPersonalDetails(US_DATA.personal)
    await journey.clickNext()
    await fillEmploymentResilient(page, journey, US_DATA.employment)
    await journey.clickNext()
    await journey.fillIdentityDetails(US_DATA.identity)
    await journey.clickNext()

    // Personal data always shown
    await expect(page.getByText('Jane', { exact: true })).toBeVisible()
    await expect(page.getByText('Smith', { exact: true })).toBeVisible()
    await expect(page.getByText('jane.smith@example.com')).toBeVisible()
    // Income always shown
    await expect(page.getByText(/85,000/)).toBeVisible()
    // Identity always shown
    await expect(page.getByText('123-45-6789')).toBeVisible()
  })

  test('submit → confirmation screen with reference number', async ({ page }) => {
    await journey.fillPersonalDetails(US_DATA.personal)
    await journey.clickNext()
    await fillEmploymentResilient(page, journey, US_DATA.employment)
    await journey.clickNext()
    await journey.fillIdentityDetails(US_DATA.identity)
    await journey.clickNext()
    await journey.clickSubmit()

    await confirmation.waitForLoad()
    await expect(confirmation.heading()).toBeVisible()

    const ref = await confirmation.getReferenceNumber()
    expect(ref).toMatch(/^APP-[0-9A-F]{8}$/)
  })

  test('confirmation → restart returns to market select', async ({ page }) => {
    await journey.fillPersonalDetails(US_DATA.personal)
    await journey.clickNext()
    await fillEmploymentResilient(page, journey, US_DATA.employment)
    await journey.clickNext()
    await journey.fillIdentityDetails(US_DATA.identity)
    await journey.clickNext()
    await journey.clickSubmit()

    await confirmation.waitForLoad()
    await confirmation.clickStartNew()

    await expect(page.getByRole('heading', { name: 'Credit Card Application' })).toBeVisible()
  })
})

test.describe('Happy Path — India Market', () => {
  test('India market shows PAN field on step 3', async ({ page }) => {
    const marketPage = new MarketSelectPage(page)
    const journey = new JourneyPage(page)

    await marketPage.goto()
    await marketPage.waitForLoad()
    await marketPage.selectMarket('India')
    await journey.disableDemoMode()

    await journey.fillPersonalDetails({
      firstName: 'Raj', lastName: 'Kumar',
      email: 'raj@example.com', phone: '+91 98765 43210',
    })
    await journey.clickNext()
    await fillEmploymentResilient(page, journey, { employerName: 'TechCorp', annualIncome: '1200000' })
    await journey.clickNext()

    await expect(page.getByText('PAN Number')).toBeVisible()
  })

  test('India market shows INR currency label', async ({ page }) => {
    const marketPage = new MarketSelectPage(page)
    const journey = new JourneyPage(page)

    await marketPage.goto()
    await marketPage.waitForLoad()
    await marketPage.selectMarket('India')
    await journey.disableDemoMode()

    await journey.fillPersonalDetails({
      firstName: 'Raj', lastName: 'Kumar',
      email: 'raj@example.com', phone: '+91 98765 43210',
    })
    await journey.clickNext()

    await expect(page.getByLabel(/Annual Income.*₹/)).toBeVisible()
  })
})

test.describe('Happy Path — UK Market', () => {
  test('UK market shows NI Number field on step 3', async ({ page }) => {
    const marketPage = new MarketSelectPage(page)
    const journey = new JourneyPage(page)

    await marketPage.goto()
    await marketPage.waitForLoad()
    await marketPage.selectMarket('United Kingdom')
    await journey.disableDemoMode()

    await journey.fillPersonalDetails({
      firstName: 'Alice', lastName: 'Jones',
      email: 'alice@example.com', phone: '+44 7700 900123',
    })
    await journey.clickNext()
    await fillEmploymentResilient(page, journey, { employerName: 'BritCo', annualIncome: '45000' })
    await journey.clickNext()

    await expect(page.getByText('National Insurance Number (NI Number)')).toBeVisible()
  })
})
