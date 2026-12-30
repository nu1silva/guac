import { join } from 'node:path'
import { _electron, expect, test as base } from '@playwright/test'
import type { ElectronApplication, Page, TestInfo } from '@playwright/test'
import { FakeOllama } from './fake-ollama'

const ROOT = join(import.meta.dirname, '..')

/** Starts the built app. Within one test it always uses the same profile, so it can be restarted. */
export function launch(ollama: FakeOllama, testInfo: TestInfo) {
  const env = { ...process.env, GUAC_OLLAMA_URL: ollama.url } as Record<string, string>
  delete env['ELECTRON_RENDERER_URL']
  return _electron.launch({
    args: [ROOT, `--user-data-dir=${testInfo.outputPath('profile')}`],
    env,
    // Playwright forces light mode unless told not to.
    colorScheme: null
  })
}

// Each test gets its own copy of the built app with a throwaway profile, and its own stand-in for Ollama.
export const test = base.extend<{ ollama: FakeOllama; app: ElectronApplication; page: Page }>({
  ollama: async ({}, use) => {
    const ollama = new FakeOllama()
    await ollama.start()
    await use(ollama)
    await ollama.stop()
  },
  app: async ({ ollama }, use, testInfo) => {
    const app = await launch(ollama, testInfo)
    await use(app)
    await app.close()
  },
  page: async ({ app }, use) => {
    const page = await app.firstWindow()
    await expect(page.getByRole('navigation')).toBeVisible()
    // Nothing can be sent until the list of models has arrived.
    await expect(page.getByRole('combobox', { name: 'Model' })).toBeVisible()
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
