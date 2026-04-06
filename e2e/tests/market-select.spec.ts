import { test, expect } from '@playwright/test'
import { MarketSelectPage } from './pages/MarketSelectPage'
import { JourneyPage } from './pages/JourneyPage'

test.describe('Market Selection', () => {
  let marketPage: MarketSelectPage

  test.beforeEach(async ({ page }) => {
    marketPage = new MarketSelectPage(page)
    await marketPage.goto()
    await marketPage.waitForLoad()
  })

  test('shows the landing page with all three market options', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Credit Card Application' })).toBeVisible()
    await expect(page.getByText('AI Decisioning Platform', { exact: true })).toBeVisible()

    const cards = await marketPage.getMarketCards()
    expect(cards).toHaveLength(3)

    await expect(page.getByRole('button').filter({ hasText: 'United States' })).toBeVisible()
    await expect(page.getByRole('button').filter({ hasText: 'India' })).toBeVisible()
    await expect(page.getByRole('button').filter({ hasText: 'United Kingdom' })).toBeVisible()
  })

  test('Demo Mode toggle is visible on market select screen', async ({ page }) => {
    await expect(marketPage.demoToggle()).toBeVisible()
  })

  test('selecting US market navigates to step 1 with USD context', async ({ page }) => {
    await marketPage.selectMarket('United States')

    await expect(page.getByRole('heading', { name: 'Personal Details' })).toBeVisible()
    await expect(page.getByText('United States')).toBeVisible()
  })

  test('selecting India market navigates to step 1 with INR context', async ({ page }) => {
    await marketPage.selectMarket('India')

    await expect(page.getByRole('heading', { name: 'Personal Details' })).toBeVisible()
    await expect(page.getByText('India')).toBeVisible()
  })

  test('selecting UK market navigates to step 1 with GBP context', async ({ page }) => {
    await marketPage.selectMarket('United Kingdom')

    await expect(page.getByRole('heading', { name: 'Personal Details' })).toBeVisible()
    await expect(page.getByText('United Kingdom')).toBeVisible()
  })
})
