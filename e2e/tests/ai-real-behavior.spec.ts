import { test, expect, type Page } from '@playwright/test'
import { MarketSelectPage } from './pages/MarketSelectPage'
import { JourneyPage } from './pages/JourneyPage'

type CapturedDecision = {
  request: Record<string, unknown> | null
  response: Record<string, unknown> | null
  status: number
}

function captureDecisionTraffic(page: Page, bucket: CapturedDecision[]) {
  const onResponse = async (response: { url: () => string; request: () => { method: () => string; postDataJSON: () => unknown }; status: () => number; text: () => Promise<string> }) => {
    if (!response.url().includes('/decision')) return
    if (response.request().method() !== 'POST') return

    let requestBody: Record<string, unknown> | null = null
    try {
      requestBody = response.request().postDataJSON() as Record<string, unknown>
    } catch {
      requestBody = null
    }

    let responseBody: Record<string, unknown> | null = null
    try {
      const text = await response.text()
      responseBody = JSON.parse(text) as Record<string, unknown>
    } catch {
      responseBody = null
    }

    bucket.push({
      request: requestBody,
      response: responseBody,
      status: response.status(),
    })
  }

  page.on('response', onResponse)
  return () => page.off('response', onResponse)
}

async function gotoUkJourney(page: Page) {
  const marketPage = new MarketSelectPage(page)
  const journey = new JourneyPage(page)
  await marketPage.goto()
  await marketPage.waitForLoad()
  await marketPage.selectMarket('United Kingdom')
  await expect(page.getByRole('heading', { name: 'Personal Details' })).toBeVisible()
  return { marketPage, journey }
}

async function moveToEmploymentStep(page: Page, journey: JourneyPage) {
  await journey.fillPersonalDetails({
    firstName: 'Alex',
    lastName: 'Morgan',
    email: 'alex.morgan@example.com',
    phone: '5550001234',
  })
  await journey.clickNext()
  await expect(page.getByRole('heading', { name: 'Employment Details' })).toBeVisible()
}

test.describe('AI/ML Real Behavior (Live + Trained)', () => {
  test('pre-form card-fit runs through real pipeline and returns valid decision contract', async ({ page }) => {
    const captured: CapturedDecision[] = []
    const stopCapture = captureDecisionTraffic(page, captured)
    try {
      await gotoUkJourney(page)

      await expect.poll(() => {
        return captured.filter((c) => c.request?.decision_type === 'card_fit').length
      }, { timeout: 15_000 }).toBeGreaterThan(0)

      const cardFitDecision = captured.find((c) => c.request?.decision_type === 'card_fit')
      expect(cardFitDecision).toBeTruthy()
      expect(cardFitDecision?.status).toBe(200)

      const action = String(cardFitDecision?.response?.action || '')
      expect(['SHOW_CARD_FIT', 'NO_ACTION']).toContain(action)
      expect(String(cardFitDecision?.response?.model_version || '')).not.toBe('')

      if (action === 'SHOW_CARD_FIT') {
        const cardFitPanel = page.getByTestId('card-fit-panel')
        await expect(cardFitPanel).toBeVisible({ timeout: 10_000 })
        const cards = (cardFitDecision?.response?.metadata as { cards?: unknown[] } | undefined)?.cards ?? []
        expect(Array.isArray(cards)).toBe(true)
        expect(cards.length).toBeGreaterThanOrEqual(2)
      }
    } finally {
      stopCapture()
    }
  })

  test('early in-form interactions do not trigger aggressive abandonment actions', async ({ page }) => {
    const captured: CapturedDecision[] = []
    const stopCapture = captureDecisionTraffic(page, captured)
    try {
      const { journey } = await gotoUkJourney(page)
      await moveToEmploymentStep(page, journey)

      const annualIncome = page.getByLabel(/Annual Income/)
      await annualIncome.focus()
      await annualIncome.type('5', { delay: 60 })
      await page.waitForTimeout(1200)
      await annualIncome.type('0', { delay: 60 })
      await page.waitForTimeout(8500)

      await expect(page.getByTestId('save-resume-banner')).not.toBeVisible()

      const earlyInForm = captured.filter((c) => {
        const req = c.request || {}
        const context = (req.context as Record<string, unknown> | undefined) || {}
        const stepIndex = Number(context.step_index || 0)
        return req.decision_type === 'auto' && stepIndex > 0 && stepIndex <= 2
      })

      expect(earlyInForm.length).toBeGreaterThan(0)
      const aggressive = earlyInForm.filter((c) =>
        c.response?.action === 'SHOW_SAVE_RESUME' || c.response?.action === 'SHOW_NUDGE'
      )
      expect(aggressive.length).toBe(0)
    } finally {
      stopCapture()
    }
  })

  test('in-form decisions include policy scoring metadata from trained ML model', async ({ page }) => {
    const captured: CapturedDecision[] = []
    const stopCapture = captureDecisionTraffic(page, captured)
    try {
      const { journey } = await gotoUkJourney(page)
      await moveToEmploymentStep(page, journey)

      const employer = page.getByLabel('Employer Name')
      await employer.focus()
      await employer.pressSequentially('Contoso Ltd', { delay: 35 })

      const annualIncome = page.getByLabel(/Annual Income/)
      await annualIncome.focus()
      await annualIncome.pressSequentially('123456789', { delay: 45 })
      for (let i = 0; i < 5; i += 1) await annualIncome.press('Backspace')
      await annualIncome.fill('75000')
      await annualIncome.blur()

      await expect.poll(() => {
        const policyDecisions = captured.filter((c) => {
          if (c.request?.decision_type !== 'auto') return false
          const metadata = (c.response?.metadata as Record<string, unknown> | undefined) || {}
          return Array.isArray(metadata.alternativeScores)
        })
        return policyDecisions.length
      }, { timeout: 20_000 }).toBeGreaterThan(0)

      const firstPolicyDecision = captured.find((c) => {
        if (c.request?.decision_type !== 'auto') return false
        const metadata = (c.response?.metadata as Record<string, unknown> | undefined) || {}
        return Array.isArray(metadata.alternativeScores)
      })
      expect(firstPolicyDecision).toBeTruthy()
      const metadata = (firstPolicyDecision?.response?.metadata as Record<string, unknown> | undefined) || {}
      expect(typeof metadata.selectedBy).toBe('string')
      expect(typeof metadata.expectedReward).toBe('number')
    } finally {
      stopCapture()
    }
  })
})
