import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'tests',
  timeout: 20_000,
  expect: { timeout: 5_000 },
  fullyParallel: true,
  // Every test opens its own app window, so keep the number open at once small.
  workers: process.env['CI'] ? 2 : 4,
  forbidOnly: !!process.env['CI'],
  reporter: 'list'
})
