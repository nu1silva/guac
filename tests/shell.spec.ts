import { execFileSync } from 'node:child_process'
import { expect } from '@playwright/test'
import { dragHandleTo, handle, sidebar, test } from './app'

test('opens with the sidebar on the left and the chat on the right', async ({ app, page }) => {
  await expect(page).toHaveTitle('Guac')
  await expect(page.getByRole('heading', { name: 'Guac' })).toBeVisible()
  await expect(page.getByRole('navigation').getByRole('button')).toHaveText(['Chats', 'Tasks', 'Settings'])
  await expect(sidebar(page)).toHaveCSS('width', '240px')
  await expect(page.getByRole('main').getByRole('textbox', { name: 'Message' })).toBeFocused()

  const window = await app.evaluate(({ BrowserWindow }) => {
    const [first] = BrowserWindow.getAllWindows()
    return { size: first!.getSize(), minimum: first!.getMinimumSize() }
  })
  expect(window.minimum).toEqual([720, 480])
  expect(window.size[0]).toBeGreaterThanOrEqual(window.minimum[0])
  expect(window.size[1]).toBeGreaterThanOrEqual(window.minimum[1])
  expect(window.size[0]).toBeLessThanOrEqual(1200)
  expect(window.size[1]).toBeLessThanOrEqual(800)
})

test('macOS shows the app as Guac, not Electron', async ({ app, page }) => {
  test.skip(process.platform !== 'darwin', 'macOS behavior')
  await expect(page).toHaveTitle('Guac')
  const info = execFileSync('lsappinfo', ['info', '-only', 'LSDisplayName', String(app.process().pid)], { encoding: 'utf8' })
  expect(info).toContain('"Guac"')
  expect(await app.evaluate(({ app }) => app.name)).toBe('Guac')
})

test('the logo loads in the sidebar', async ({ page }) => {
  // A blocked or missing image still takes up its space, so check that it was decoded.
  const logo = sidebar(page).locator('img')
  await expect.poll(() => logo.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth)).toBeGreaterThan(0)
})

test('clicking a nav item selects only that item', async ({ page }) => {
  const selected = page.locator('[aria-current=page]')
  await expect(selected).toHaveText(['Chats'])
  await page.getByRole('button', { name: 'Tasks' }).click()
  await expect(selected).toHaveText(['Tasks'])
  await expect(page.getByRole('main')).toHaveText('')
})

test('dragging resizes the sidebar and stops at both limits', async ({ page }) => {
  await dragHandleTo(page, 300)
  await expect(sidebar(page)).toHaveCSS('width', '300px')
  await dragHandleTo(page, 700)
  await expect(sidebar(page)).toHaveCSS('width', '400px')
  await dragHandleTo(page, 20)
  await expect(sidebar(page)).toHaveCSS('width', '180px')

  await page.mouse.move(600, 300)
  await expect(sidebar(page)).toHaveCSS('width', '180px')
})

test('arrow keys resize the sidebar', async ({ page }) => {
  await handle(page).focus()
  await page.keyboard.press('ArrowRight')
  await expect(sidebar(page)).toHaveCSS('width', '250px')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  await expect(sidebar(page)).toHaveCSS('width', '230px')
  await expect(handle(page)).toHaveAttribute('aria-valuenow', '230')
})

test('the layout fits at the minimum window size', async ({ app, page }) => {
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setSize(300, 200))
  await expect.poll(() => page.evaluate(() => innerWidth)).toBe(720)
  await dragHandleTo(page, 700)
  await expect(sidebar(page)).toHaveCSS('width', '400px')
  await expect(page.getByRole('main')).toHaveCSS('width', '319px')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(720)
})

test('the top strip stays put when the nav list scrolls', async ({ page }) => {
  const result = await page.evaluate(() => {
    const list = document.querySelector('#sidebar ul')!
    for (let i = 0; i < 60; i++) list.append(list.firstElementChild!.cloneNode(true))
    const last = list.lastElementChild!
    last.scrollIntoView()
    return {
      stripTop: document.querySelector('#sidebar .drag-strip')!.getBoundingClientRect().top,
      lastItemReachable: last.getBoundingClientRect().bottom <= innerHeight
    }
  })
  expect(result).toEqual({ stripTop: 0, lastItemReachable: true })
})

test('the page and window colors follow the theme', async ({ app, page }) => {
  const colors = { light: ['rgb(255, 255, 255)', '#FFFFFF'], dark: ['rgb(28, 29, 27)', '#1C1D1B'] } as const
  expect(await app.evaluate(({ nativeTheme }) => nativeTheme.themeSource)).toBe('system')

  // Ends on a second switch, so a color fixed at launch fails whatever the system theme is.
  for (const theme of ['light', 'dark', 'light'] as const) {
    await app.evaluate(({ nativeTheme }, source) => { nativeTheme.themeSource = source }, theme)
    const [pageColor, windowColor] = colors[theme]
    await expect(page.locator('body')).toHaveCSS('background-color', pageColor)
    await expect
      .poll(() => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.getBackgroundColor()))
      .toBe(windowColor)
  }
})

test('closing the window keeps the app running and activating reopens it', async ({ app, page }) => {
  test.skip(process.platform !== 'darwin', 'macOS behavior')
  await dragHandleTo(page, 330)
  const windowCount = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)

  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.close())
  await expect.poll(windowCount).toBe(0)

  const reopened = app.waitForEvent('window')
  await app.evaluate(({ app }) => { app.emit('activate') })
  await expect(sidebar(await reopened)).toHaveCSS('width', '240px')
})

test('the page has no Node access and cannot run inline scripts', async ({ page }) => {
  const result = await page.evaluate(() => {
    const script = document.createElement('script')
    script.textContent = 'window.inlineScriptRan = true'
    document.head.append(script)
    return {
      node: 'require' in window || 'process' in window,
      inlineScript: 'inlineScriptRan' in window
    }
  })
  expect(result).toEqual({ node: false, inlineScript: false })
})

test('the preload script gives the page three functions and nothing else', async ({ page }) => {
  expect(await page.evaluate(() => Object.keys((window as unknown as { guac: object }).guac))).toEqual([
    'listModels',
    'startReply',
    'cancelReply'
  ])
})

test('the page is refused every permission', async ({ page }) => {
  const states = await page.evaluate(() =>
    Promise.all(
      (['geolocation', 'notifications', 'camera', 'microphone'] as PermissionName[]).map(
        async (name) => (await navigator.permissions.query({ name })).state
      )
    )
  )
  expect(states).toEqual(['denied', 'denied', 'denied', 'denied'])
  expect(await page.evaluate(() => Notification.requestPermission())).toBe('denied')
})

test('popups and links to other sites are blocked', async ({ app, page }) => {
  const appUrl = page.url()
  // Runs through the main process: Playwright's page object keeps waiting for the cancelled load.
  const result = await app.evaluate(async ({ BrowserWindow }) => {
    const contents = BrowserWindow.getAllWindows()[0]!.webContents
    const attempted = new Promise((resolve) => contents.once('will-navigate', resolve))
    await contents.executeJavaScript(
      `window.open('https://example.com'); location.href = 'https://example.com'; undefined`,
      true
    )
    await attempted
    await new Promise((resolve) => setTimeout(resolve, 300))
    return { windows: BrowserWindow.getAllWindows().length, url: contents.getURL() }
  })
  expect(result).toEqual({ windows: 1, url: appUrl })
})
