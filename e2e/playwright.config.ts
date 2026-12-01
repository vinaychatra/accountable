import { defineConfig } from '@playwright/test'
import { API_PORT, TEST_DB, WEB_PORT } from './paths'

export default defineConfig({
  testDir: '.',
  testMatch: '*.spec.ts',
  // One worker and one database: every test resets the data before it starts.
  workers: 1,
  fullyParallel: false,
  timeout: 30_000,
  expect: { timeout: 7_000 },
  // In CI, also write an HTML report (to playwright-report/), which the workflow uploads when a run fails.
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    channel: 'chrome',
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: 'node start-backend.mjs',
      env: { ACCOUNTABLE_TEST_DB: TEST_DB, ACCOUNTABLE_TEST_API_PORT: String(API_PORT) },
      url: `http://127.0.0.1:${API_PORT}/api/health`,
      reuseExistingServer: false,
      timeout: 60_000,
      stdout: 'ignore',
    },
    {
      // --bypass-lock lets the tests run while `npm run dev` is running, as the spec asks.
      command: `npm run dev -w frontend -- --port ${WEB_PORT} --strictPort --bypass-lock`,
      cwd: '..',
      url: `http://localhost:${WEB_PORT}`,
      env: { ACCOUNTABLE_API_PORT: String(API_PORT) },
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
})
