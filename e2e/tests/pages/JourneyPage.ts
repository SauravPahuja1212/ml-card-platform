import type { Page } from '@playwright/test'

export class JourneyPage {
  constructor(private page: Page) {}

  // ── Navigation ──────────────────────────────────────────────────────────────

  async clickNext() {
    const btn = this.page.getByRole('button', { name: 'Next' })
    await btn.scrollIntoViewIfNeeded()
    await btn.click({ force: true })
  }

  async clickBack() {
    const btn = this.page.getByRole('button', { name: 'Back' })
    await btn.scrollIntoViewIfNeeded()
    await btn.click({ force: true })
  }

  async clickSubmit() {
    const btn = this.page.getByRole('button', { name: 'Submit Application' })
    await btn.scrollIntoViewIfNeeded()
    await btn.click({ force: true })
  }

  // ── Step 1: Personal Details ─────────────────────────────────────────────────

  async fillPersonalDetails(data: {
    firstName: string
    lastName: string
    email: string
    phone: string
  }) {
    await this.page.getByLabel('First Name').fill(data.firstName, { force: true })
    await this.page.getByLabel('Last Name').fill(data.lastName, { force: true })
    await this.page.getByLabel('Email Address').fill(data.email, { force: true })
    await this.page.getByLabel('Phone Number').fill(data.phone, { force: true })
  }

  // ── Step 2: Employment Details ───────────────────────────────────────────────

  async fillEmploymentDetails(data: { employerName: string; annualIncome: string }) {
    await this.page.getByLabel('Employer Name').fill(data.employerName, { force: true })
    const incomeInput = this.page.getByLabel(/Annual Income/)
    await incomeInput.fill(data.annualIncome, { force: true })
    await incomeInput.blur()
  }

  // ── Step 3: Identity Details ─────────────────────────────────────────────────

  async fillIdentityDetails(identityNumber: string) {
    const input = this.page.locator('input[id="identityNumber"]')
    await input.scrollIntoViewIfNeeded()
    await input.fill(identityNumber, { force: true })
  }

  // ── Demo Mode ────────────────────────────────────────────────────────────────

  async disableDemoMode() {
    const toggle = this.page.getByRole('switch', { name: 'Toggle Demo Mode' })
    const isOn = await toggle.getAttribute('aria-checked')
    if (isOn === 'true') {
      await toggle.click({ force: true })
    }
  }

  // ── Progress bar ─────────────────────────────────────────────────────────────

  async getCurrentStepLabel() {
    // The active step label has a distinct style — grab the aria-label or text
    return this.page.locator('[aria-label="Current step"]').textContent()
  }

  progressBar() {
    return this.page.locator('[aria-label="Application progress"]')
  }

  // ── Validation errors ────────────────────────────────────────────────────────

  async getErrorMessages() {
    return this.page.locator('[role="alert"]').allTextContents()
  }

  // ── Nudge banner ─────────────────────────────────────────────────────────────

  nudgeBanner() {
    return this.page.getByTestId('nudge-banner')
  }

  async dismissNudge() {
    const btn = this.page.getByTestId('nudge-banner').getByRole('button', { name: 'Dismiss notification' })
    await btn.scrollIntoViewIfNeeded()
    await btn.dispatchEvent('click')
  }

  fieldHelpText() {
    return this.page.getByTestId('field-help-text')
  }

  // ── Demo Mode overlay ────────────────────────────────────────────────────────

  demoToggle() {
    return this.page.getByRole('switch', { name: 'Toggle Demo Mode' })
  }

  aiBadge() {
    return this.page.getByText('AI Assistant Active')
  }

  decisionPanel() {
    return this.page.getByTestId('decision-panel')
  }

  /** The scenario simulator container — now pill buttons, not a <select> */
  scenarioSimulator() {
    return this.page.getByText('Scenario Simulator').locator('..')
  }

  /** Click a scenario pill button by label */
  async selectScenario(scenario: string) {
    await this.scenarioSimulator().getByRole('button', { name: scenario }).click({ force: true })
  }

  /** AI ON/OFF toggle button in the demo overlay */
  aiToggle() {
    return this.page.getByRole('button', { name: /AI (ON|OFF)/ })
  }

  /** Integration showcase toggle button */
  integrationShowcaseToggle() {
    return this.page.getByRole('button', { name: '</>' })
  }

  /** @deprecated use scenarioSimulator() — kept for backward compat */
  scenarioSelector() {
    return this.scenarioSimulator()
  }

  // ── Review step ──────────────────────────────────────────────────────────────

  async getReviewSectionText(section: 'Personal Details' | 'Employment Details' | 'Identity Details') {
    return this.page.getByText(section).locator('..').textContent()
  }
}
