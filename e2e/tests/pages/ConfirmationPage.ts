import type { Page } from '@playwright/test'

export class ConfirmationPage {
  constructor(private page: Page) {}

  async waitForLoad() {
    await this.page.waitForSelector('text=Application Submitted!')
  }

  async getReferenceNumber() {
    return this.page.locator('p.font-mono').textContent()
  }

  async clickStartNew() {
    await this.page.getByRole('button', { name: 'Start New Application' }).click()
  }

  heading() {
    return this.page.getByRole('heading', { name: 'Application Submitted!' })
  }

  referenceNumber() {
    return this.page.locator('p.font-mono')
  }
}
