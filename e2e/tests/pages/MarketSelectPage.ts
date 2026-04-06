import type { Page } from '@playwright/test'

export class MarketSelectPage {
  constructor(private page: Page) {}

  async goto() {
    await this.page.goto('/')
  }

  async waitForLoad() {
    await this.page.waitForSelector('text=Credit Card Application')
  }

  async selectMarket(market: 'United States' | 'India' | 'United Kingdom') {
    await this.page.getByRole('button').filter({ hasText: market }).click()
  }

  async getMarketCards() {
    return this.page.getByRole('button').filter({ hasText: /United States|India|United Kingdom/ }).all()
  }

  demoToggle() {
    return this.page.getByRole('switch', { name: 'Toggle Demo Mode' })
  }
}
