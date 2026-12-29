import { join } from 'node:path'
import { _electron, expect, test as base } from '@playwright/test'
import type { ElectronApplication, Page } from '@playwright/test'

const ROOT = join(import.meta.dirname, '..')

// Each test gets its own copy of the built app with a throwaway profile.
export const test = base.extend<{ app: ElectronApplication; page: Page }>({
  app: async ({}, use, testInfo) => {
    const env = { ...process.env } as Record<string, string>
    delete env['ELECTRON_RENDERER_URL']
    const app = await _electron.launch({
      args: [ROOT, `--user-data-dir=${testInfo.outputPath('profile')}`],
      env,
      // Playwright forces light mode unless told not to.
      colorScheme: null
    })
    await use(app)
    await app.close()
  },
  page: async ({ app }, use) => {
    const page = await app.firstWindow()
    await expect(page.getByRole('navigation')).toBeVisible()
    await use(page)
  }
})

export const sidebar = (page: Page) => page.locator('#sidebar')
export const handle = (page: Page) => page.getByRole('separator', { name: 'Resize sidebar' })

export async function dragHandleTo(page: Page, x: number) {
  const box = (await handle(page).boundingBox())!
  await page.mouse.move(box.x + 0.5, 300)
  await page.mouse.down()
  await page.mouse.move(x + 0.5, 300, { steps: 5 })
  await page.mouse.up()
}
