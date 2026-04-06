import { defineConfig, devices } from '@playwright/test'
import path from 'path'
import dotenv from 'dotenv'

// Load env file: .env.local for local dev, .env.ci in CI, fallback to .env
const envFile = process.env.CI
  ? path.resolve(__dirname, '.env.ci')
  : path.resolve(__dirname, '.env.local')

dotenv.config({ path: envFile })
dotenv.config({ path: path.resolve(__dirname, '.env'), override: false }) // fallback

const GATEWAY_URL = process.env.GATEWAY_URL ?? 'http://localhost:3000'
const APP_URL = process.env.APP_URL ?? 'http://localhost:5173'

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 2,  // 2 retries to handle backend latency under parallel load
  workers: process.env.CI ? 1 : 2,  // limit workers to avoid overwhelming the local backend
  reporter: [['html', { open: 'never' }], ['list']],

  globalSetup: './global-setup.ts',

  use: {
    baseURL: APP_URL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'on-first-retry',
  },

  // Ensure local UI is always available for E2E runs.
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 5173',
    cwd: path.resolve(__dirname, '../demo-app'),
    url: APP_URL,
    timeout: 120_000,
    reuseExistingServer: !process.env.CI,
  },

  // Make GATEWAY_URL available to all tests via process.env
  // (dotenv.config above already sets it; this documents the contract)
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
    },
    {
      name: 'mobile-chrome',
      use: { ...devices['Pixel 5'] },
    },
  ],
})
