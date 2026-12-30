import { expect } from '@playwright/test'
import type { ElectronApplication, Page } from '@playwright/test'
import { launch, test } from './app'

const input = (page: Page) => page.getByRole('textbox', { name: 'Message' })
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const menu = (page: Page) => page.getByRole('combobox', { name: 'Model' })
const lastReply = (page: Page) => page.getByRole('article', { name: 'Guac' }).last()

const REPLY_START = /^This is a stand-in reply/
const NOT_RUNNING = "Ollama isn't running. Open it, then try again."

async function send(page: Page, text: string) {
  await input(page).fill(text)
  await input(page).press('Enter')
}

// What the page sees when the user comes back from another app.
const returnToWindow = (page: Page) => page.evaluate(() => { window.dispatchEvent(new Event('focus')) })

test('the only installed model is used', async ({ ollama, page }) => {
  await expect(menu(page)).toHaveValue('test-model')
  await send(page, 'Hello')
  await expect(lastReply(page)).toHaveText(REPLY_START)
  expect(ollama.requests[0]!.model).toBe('test-model')
})

test('with several models one has to be chosen, and the choice survives a restart', async ({ ollama }, testInfo) => {
  ollama.models = [{ name: 'small' }, { name: 'large' }]
  const app = await launch(ollama, testInfo)
  const page = await app.firstWindow()
  await expect(page.getByText('Choose a model to start.')).toBeVisible()
  await expect(menu(page).locator('option:checked')).toHaveText('Choose a model')
  await send(page, 'Hello')
  await expect(button(page, 'Send')).toBeDisabled()
  await expect(page.getByRole('article')).toHaveCount(0)

  await menu(page).selectOption('large')
  await input(page).press('Enter')
  await expect(lastReply(page)).toHaveText(REPLY_START)
  expect(ollama.requests.map(({ model }) => model)).toEqual(['large'])
  await app.close()

  const restarted = await launch(ollama, testInfo)
  await expect(menu(await restarted.firstWindow())).toHaveValue('large')
  await restarted.close()
})

test('cloud models and models that cannot chat are not offered', async ({ ollama, page }) => {
  ollama.models = [
    { name: 'chat', capabilities: ['completion'] },
    { name: 'other-chat', capabilities: ['completion'] },
    { name: 'embedding', capabilities: ['embedding'] },
    { name: 'cloud', capabilities: ['completion'], remote_host: 'https://ollama.com' }
  ]
  await page.reload()
  await expect(menu(page).locator('option:enabled')).toHaveText(['chat', 'other-chat'])
})

test('without Ollama it says so, and recovers when the user comes back from opening it', async ({ ollama, page }) => {
  await ollama.stop()
  await page.reload()
  await expect(page.getByRole('status')).toContainText(NOT_RUNNING)
  await input(page).fill('Hello')
  await expect(button(page, 'Send')).toBeDisabled()

  await ollama.start()
  await returnToWindow(page)
  await expect(page.getByRole('status')).toBeHidden()
  await input(page).press('Enter')
  await expect(lastReply(page)).toHaveText(REPLY_START)
})

test('without a model it says how to get one, and Try again finds it', async ({ ollama, page }) => {
  const { models } = ollama
  ollama.models = []
  await page.reload()
  await expect(page.getByRole('status')).toContainText('Guac needs a model. In a terminal, run ollama pull gemma4:e2b-it-qat.')

  ollama.models = models
  await button(page, 'Try again').click()
  await expect(menu(page)).toHaveValue('test-model')
  await expect(page.getByRole('status')).toBeHidden()
})

test('when Ollama quits during a conversation, Retry works once it is back', async ({ ollama, page }) => {
  await ollama.stop()
  await returnToWindow(page)
  await send(page, 'Hello')
  await expect(lastReply(page)).toContainText(NOT_RUNNING)

  await ollama.start()
  await button(page, 'Retry').click()
  await expect(lastReply(page)).toHaveText(REPLY_START)
})

test('when the model was removed, another can be chosen for the retry', async ({ ollama, page }) => {
  await expect(menu(page)).toHaveValue('test-model')
  ollama.models = [{ name: 'small' }, { name: 'large' }]
  await send(page, 'Hello')
  await expect(lastReply(page)).toContainText('That model is no longer installed. Choose another one.')
  await expect(button(page, 'Retry')).toBeDisabled()

  await menu(page).selectOption('small')
  await button(page, 'Retry').click()
  await expect(lastReply(page)).toHaveText(REPLY_START)
  expect(ollama.requests.map(({ model }) => model)).toEqual(['test-model', 'small'])
})

test('it says which model it is waiting for until the first word', async ({ ollama, page }) => {
  ollama.loading = true
  await send(page, 'Hello')
  await expect(lastReply(page)).toHaveText('Waiting for test-model…')
  ollama.loading = false
  await expect(lastReply(page)).toHaveText(REPLY_START)
  await expect(page.getByText('Waiting for')).toBeHidden()
})

test('the whole conversation is sent, without replies that have no text', async ({ ollama, page }) => {
  ollama.loading = true
  await send(page, 'First')
  await expect.poll(() => ollama.openReplies).toBe(1)
  await button(page, 'Stop').click()
  await expect(lastReply(page)).toHaveText('Stopped')

  ollama.loading = false
  await send(page, 'Second')
  await expect(lastReply(page)).toHaveText(REPLY_START)
  await button(page, 'Stop').click()
  await send(page, 'Third')
  await expect.poll(() => ollama.requests.length).toBe(3)

  const [instructions, ...messages] = ollama.requests[2]!.messages
  expect(instructions).toEqual({ role: 'system', content: expect.stringContaining('Guac') })
  expect(messages).toEqual([
    { role: 'user', content: 'First' },
    { role: 'user', content: 'Second' },
    { role: 'assistant', content: expect.stringMatching(REPLY_START) },
    { role: 'user', content: 'Third' }
  ])
})

const endings: Record<string, (page: Page, app: ElectronApplication) => Promise<unknown>> = {
  Stop: (page) => button(page, 'Stop').click(),
  'New chat': (page) => button(page, 'New chat').click(),
  'reloading the window': (page) => page.reload(),
  'closing the window': (_page, app) =>
    app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.close())
}

for (const [name, end] of Object.entries(endings)) {
  test(`${name} makes Ollama stop working on the reply`, async ({ ollama, app, page }) => {
    // The reply never gets to its first word, so only closing the connection can end it.
    ollama.loading = true
    await send(page, 'Hello')
    await expect.poll(() => ollama.openReplies).toBe(1)
    await end(page, app)
    await expect.poll(() => ollama.openReplies).toBe(0)
  })
}
