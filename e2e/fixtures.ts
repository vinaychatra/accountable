import { execFileSync } from 'node:child_process'
import { test as base, expect } from '@playwright/test'
import { ROOT, TEST_DB } from './paths'

type Guard = {
  /** Lets through console messages this test causes on purpose, such as an expected 404. */
  allowConsole: (pattern: RegExp) => void
}

export const test = base.extend<{ freshData: void; guard: Guard }>({
  // Every test starts from fresh sample data, reset the way `npm run seed` does it.
  freshData: [
    async ({}, use) => {
      execFileSync('uv', ['run', 'python', '-m', 'backend.seed', '--yes'], {
        cwd: ROOT,
        env: { ...process.env, ACCOUNTABLE_DB: TEST_DB },
        stdio: 'pipe',
        shell: process.platform === 'win32',
      })
      await use()
    },
    { auto: true },
  ],

  // Fails the test on any console error or warning, uncaught page error,
  // or request that leaves the computer.
  guard: [
    async ({ page }, use) => {
      const allowed: RegExp[] = []
      const problems: string[] = []
      page.on('console', (message) => {
        const type = message.type()
        if (type !== 'error' && type !== 'warning') return
        const text = message.text()
        if (!allowed.some((pattern) => pattern.test(text))) problems.push(`console ${type}: ${text}`)
      })
      page.on('pageerror', (error) => problems.push(`page error: ${error.message}`))
      page.on('request', (request) => {
        const url = new URL(request.url())
        if (url.protocol === 'data:' || url.protocol === 'blob:') return
        if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) {
          problems.push(`request off the computer: ${request.url()}`)
        }
      })
      await use({ allowConsole: (pattern) => allowed.push(pattern) })
      expect(problems, 'console errors, warnings or outside requests').toEqual([])
    },
    { auto: true },
  ],
})

export { expect }
