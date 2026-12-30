import { expect } from '@playwright/test'
import type { Page } from '@playwright/test'
import { dragHandleTo, test } from './app'

const input = (page: Page) => page.getByRole('textbox', { name: 'Message' })
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const sent = (page: Page) => page.getByRole('article', { name: 'You' })
const replies = (page: Page) => page.getByRole('article', { name: 'Guac' })
const log = (page: Page) => page.getByRole('log')

const REPLY_START = /^This is a stand-in reply/
const REPLY_END = /send \/fail\.$/

async function send(page: Page, text: string) {
  await input(page).fill(text)
  await input(page).press('Enter')
}

// A whole reply takes about 3 seconds, which leaves little of the default 5 on a busy machine.
const expectReplyToFinish = (page: Page) => expect(replies(page).last()).toHaveText(REPLY_END, { timeout: 12_000 })

const distanceFromBottom = (page: Page) =>
  log(page).evaluate((element) => element.scrollHeight - element.scrollTop - element.clientHeight)

test('Enter sends the message and the reply streams in', async ({ page }) => {
  await expect(page.getByText('Send a message to start.')).toBeVisible()
  await send(page, '  Hello there  ')
  await expect(sent(page)).toHaveText(['Hello there'])
  await expect(input(page)).toHaveValue('')

  await expect(replies(page)).toHaveText(REPLY_START)
  await expect(replies(page)).not.toHaveText(REPLY_END)
  await expect(log(page)).toHaveAttribute('aria-busy', 'true')

  await expectReplyToFinish(page)
  await expect(log(page)).toHaveAttribute('aria-busy', 'false')
  await expect(page.getByText('Send a message to start.')).toBeHidden()
})

test('the Send button sends and leaves the message box focused', async ({ page }) => {
  await input(page).fill('Hello')
  await button(page, 'Send').click()
  await expect(sent(page)).toHaveText(['Hello'])
  await expect(input(page)).toBeFocused()
})

test('Shift+Enter adds a line and the message keeps it', async ({ page }) => {
  await input(page).pressSequentially('one')
  await input(page).press('Shift+Enter')
  await input(page).pressSequentially('two')
  await expect(input(page)).toHaveValue('one\ntwo')
  await expect(sent(page)).toHaveCount(0)

  await input(page).press('Enter')
  expect(await sent(page).innerText()).toBe('one\ntwo')
})

test('Enter that confirms an input-method suggestion does not send', async ({ page }) => {
  await input(page).fill('にほん')
  await input(page).dispatchEvent('keydown', { key: 'Enter', isComposing: true })
  await expect(sent(page)).toHaveCount(0)
  await input(page).dispatchEvent('keydown', { key: 'Enter', isComposing: false })
  await expect(sent(page)).toHaveText(['にほん'])
})

test('blank messages are not sent', async ({ page }) => {
  await expect(button(page, 'Send')).toBeDisabled()
  await send(page, '  \n ')
  await expect(button(page, 'Send')).toBeDisabled()
  await expect(sent(page)).toHaveCount(0)
})

test('during a reply the next message can be typed but not sent', async ({ page }) => {
  await send(page, 'First')
  await expect(button(page, 'Stop')).toBeVisible()
  await send(page, 'Second')
  await expect(input(page)).toHaveValue('Second')
  await expect(sent(page)).toHaveText(['First'])

  await expect(button(page, 'Send')).toBeEnabled()
  await input(page).press('Enter')
  await expect(sent(page)).toHaveText(['First', 'Second'])
})

test('Stop keeps the text so far and does not send the draft', async ({ page }) => {
  await send(page, 'Hello')
  await expect(replies(page)).toHaveText(REPLY_START)
  await input(page).fill('Draft')
  await button(page, 'Stop').dblclick()

  await expect(replies(page)).toHaveText(/^This is a stand-in reply.*Stopped$/s)
  const stopped = await replies(page).innerText()
  await page.waitForTimeout(300)
  expect(await replies(page).innerText()).toBe(stopped)
  await expect(input(page)).toHaveValue('Draft')
  await expect(sent(page)).toHaveText(['Hello'])
})

test('a failed reply can be retried', async ({ page }) => {
  await send(page, '/fail')
  await expect(replies(page)).toHaveText(/Something went wrong/)
  await button(page, 'Retry').click()
  await expect(replies(page)).toHaveCount(1)
  await expectReplyToFinish(page)
  await expect(page.getByText('Something went wrong')).toBeHidden()
  await expect(sent(page)).toHaveText(['/fail'])
})

test('New chat during a reply clears the conversation for good', async ({ page }) => {
  await send(page, 'Hello')
  await expect(replies(page)).toHaveText(REPLY_START)
  await button(page, 'New chat').click()
  await expect(page.getByText('Send a message to start.')).toBeVisible()
  await expect(input(page)).toBeFocused()

  await page.waitForTimeout(300)
  await expect(page.getByRole('article')).toHaveCount(0)

  await send(page, 'Again')
  await expect(sent(page)).toHaveText(['Again'])
  await expectReplyToFinish(page)
})

test('the conversation, the draft and a running reply survive a visit to Tasks', async ({ page }) => {
  await send(page, 'Hello')
  await expect(replies(page)).toHaveText(REPLY_START)
  await input(page).fill('Draft')
  await button(page, 'Tasks').click()
  await expect(page.getByRole('main')).toHaveText('')

  await button(page, 'Chats').click()
  await expect(sent(page)).toHaveText(['Hello'])
  await expect(input(page)).toHaveValue('Draft')
  await expectReplyToFinish(page)
})

test('the view follows a reply until the user scrolls up', async ({ page }) => {
  const long = Array.from({ length: 60 }, (_, line) => `Line ${line}`).join('\n')
  await send(page, long)
  await expectReplyToFinish(page)
  expect(await distanceFromBottom(page)).toBeLessThanOrEqual(2)

  await send(page, 'Short')
  await expect(replies(page).last()).toHaveText(REPLY_START)
  await log(page).hover()
  await page.mouse.wheel(0, -300)
  await expect.poll(() => distanceFromBottom(page)).toBeGreaterThan(200)
  const top = await log(page).evaluate((element) => element.scrollTop)
  await expectReplyToFinish(page)
  expect(await log(page).evaluate((element) => element.scrollTop)).toBe(top)

  await send(page, 'Back to the end')
  await expect.poll(() => distanceFromBottom(page)).toBeLessThanOrEqual(2)
})

test('the message box grows to 8 lines and the last message stays in view', async ({ page }) => {
  const height = () => input(page).evaluate((element) => element.clientHeight)
  await send(page, Array.from({ length: 60 }, () => 'Line').join('\n'))
  await expectReplyToFinish(page)

  expect(await height()).toBe(28)
  await input(page).fill('1\n2\n3')
  expect(await height()).toBe(68)
  await input(page).fill(Array.from({ length: 30 }, () => 'Line').join('\n'))
  expect(await height()).toBe(168)
  await expect.poll(() => distanceFromBottom(page)).toBeLessThanOrEqual(2)
})

test('message text can be selected', async ({ page }) => {
  await send(page, 'Selectable')
  await sent(page).getByText('Selectable').dblclick()
  expect(await page.evaluate(() => getSelection()!.toString())).toBe('Selectable')
})

test('the chat fits at the minimum window size with the widest sidebar', async ({ ollama, app, page }) => {
  ollama.models = [{ name: `long-name-${'x'.repeat(60)}` }]
  await page.reload()
  await expect(page.getByRole('combobox', { name: 'Model' })).toHaveValue(/^long-name/)
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setSize(300, 200))
  await expect.poll(() => page.evaluate(() => innerWidth)).toBe(720)
  await dragHandleTo(page, 700)
  await expect(page.getByRole('main')).toHaveCSS('width', '319px')

  await send(page, 'unbroken'.repeat(40))
  await expectReplyToFinish(page)
  await input(page).fill('unbroken'.repeat(200))
  expect(await log(page).evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0)
  const menu = page.getByRole('combobox', { name: 'Model' })
  for (const control of [input(page), button(page, 'Send'), button(page, 'New chat'), menu]) {
    await expect(control).toBeInViewport({ ratio: 1 })
  }
})
