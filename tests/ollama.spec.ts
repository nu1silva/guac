import { once } from 'node:events'
import { createServer } from 'node:http'
import type { RequestListener, ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { expect, test as base } from '@playwright/test'
import { listModels, streamChat } from '../src/main/ollama'
import type { ModelMessage } from '../src/main/ollama'

// These run without a window: they call the client directly and answer it from a small local server.
const test = base.extend<{ serve: (listener: RequestListener) => Promise<void> }>({
  serve: async ({}, use) => {
    const server = createServer()
    await use(async (listener) => {
      server.on('request', listener).listen(0, '127.0.0.1')
      await once(server, 'listening')
      process.env['GUAC_OLLAMA_URL'] = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
    })
    server.closeAllConnections()
    server.close()
  }
})

test.afterEach(() => {
  delete process.env['GUAC_OLLAMA_URL']
})

const QUESTION: ModelMessage[] = [{ role: 'user', content: 'Hello' }]

const line = (chunk: object) => `${JSON.stringify(chunk)}\n`
const text = (content: string) => line({ message: { role: 'assistant', content }, done: false })
const END = line({ message: { role: 'assistant', content: '' }, done: true, done_reason: 'stop' })

const chat = (signal = new AbortController().signal) => streamChat('some-model', QUESTION, signal)

/** Everything the reply yielded, and the error that ended it, if any. */
async function collect(reply: AsyncGenerator<string>) {
  const pieces: string[] = []
  try {
    for await (const piece of reply) pieces.push(piece)
    return { pieces, error: undefined }
  } catch (error) {
    return { pieces, error }
  }
}

test('lists only models that can chat and run on this computer', async ({ serve }) => {
  await serve((request, response) => {
    expect(request.url).toBe('/api/tags')
    response.end(
      JSON.stringify({
        models: [
          { name: 'chat', capabilities: ['completion', 'tools'] },
          { name: 'embedding', capabilities: ['embedding'] },
          { name: 'cloud', capabilities: ['completion'], remote_host: 'https://ollama.com', remote_model: 'big' },
          { name: 'no-capabilities-listed' }
        ]
      })
    )
  })
  expect(await listModels()).toEqual(['chat', 'no-capabilities-listed'])
})

test('sends the conversation and yields the text of the reply', async ({ serve }) => {
  let sent = ''
  await serve(async (request, response) => {
    for await (const bytes of request) sent += bytes
    // Thinking text can arrive even though it was turned off, and is left out.
    response.end(line({ message: { content: '', thinking: 'Hmm' }, done: false }) + text('Hi') + text(' there') + END)
  })
  expect(await collect(chat())).toEqual({ pieces: ['Hi', ' there'], error: undefined })
  expect(JSON.parse(sent)).toEqual({
    model: 'some-model',
    messages: QUESTION,
    think: false,
    options: { num_ctx: 8192 }
  })
})

test('a reply can be split anywhere, even inside a character', async ({ serve }) => {
  await serve(async (_request, response) => {
    // One byte at a time, and without a line break at the end.
    for (const byte of Buffer.from((text('Olá 🥑') + END).trimEnd())) {
      response.write(Buffer.of(byte))
      await new Promise((resolve) => setImmediate(resolve))
    }
    response.end()
  })
  expect(await collect(chat())).toEqual({ pieces: ['Olá 🥑'], error: undefined })
})

test('says when Ollama cannot be reached', async () => {
  // Takes a free port and gives it up again, so that nothing is listening there.
  const server = createServer().listen(0, '127.0.0.1')
  await once(server, 'listening')
  const { port } = server.address() as AddressInfo
  server.close()
  await once(server, 'close')
  process.env['GUAC_OLLAMA_URL'] = `http://127.0.0.1:${port}`

  await expect(listModels()).rejects.toMatchObject({ code: 'unreachable' })
  expect((await collect(chat())).error).toMatchObject({ code: 'unreachable' })
})

test('says when the model is not installed', async ({ serve }) => {
  await serve((_request, response) => {
    response.writeHead(404).end(JSON.stringify({ error: "model 'some-model' not found" }))
  })
  expect((await collect(chat())).error).toMatchObject({ code: 'model-missing' })
})

const failures: { name: string; answer: (response: ServerResponse) => void; pieces: string[]; message: RegExp }[] = [
  {
    name: 'an error status',
    answer: (response) => response.writeHead(500).end('{"error":"out of memory"}'),
    pieces: [],
    message: /500.*out of memory/
  },
  {
    name: 'an error in the middle of a reply',
    answer: (response) => response.end(text('Hi') + line({ error: 'the model crashed' })),
    pieces: ['Hi'],
    message: /the model crashed/
  },
  {
    name: 'a reply that ends without being done',
    answer: (response) => response.end(text('Hi')),
    pieces: ['Hi'],
    message: /ended the reply early/
  },
  {
    name: 'a connection that drops',
    answer: (response) => response.write(text('Hi'), () => setTimeout(() => response.destroy(), 50)),
    pieces: ['Hi'],
    message: /terminated/
  }
]

for (const { name, answer, pieces, message } of failures) {
  test(`${name} is a failure and keeps the text so far`, async ({ serve }) => {
    await serve((_request, response) => answer(response))
    const result = await collect(chat())
    expect(result.pieces).toEqual(pieces)
    expect(result.error).toMatchObject({ message: expect.stringMatching(message) })
    // Only problems the user can fix have a code.
    expect(result.error).not.toHaveProperty('code')
  })
}

test('aborting before the reply starts closes the connection', async ({ serve }) => {
  const controller = new AbortController()
  let closed = false
  await serve((_request, response) => {
    response.on('close', () => { closed = true })
    controller.abort()
  })
  expect((await collect(chat(controller.signal))).error).toMatchObject({ name: 'AbortError' })
  await expect.poll(() => closed).toBe(true)
})

test('aborting during the reply closes the connection', async ({ serve }) => {
  const controller = new AbortController()
  let closed = false
  await serve((_request, response) => {
    response.on('close', () => { closed = true })
    response.write(text('Hi'))
  })
  const reply = chat(controller.signal)
  expect(await reply.next()).toEqual({ value: 'Hi', done: false })
  controller.abort()
  expect((await collect(reply)).error).toMatchObject({ name: 'AbortError' })
  await expect.poll(() => closed).toBe(true)
})

test('leaving the loop early closes the connection', async ({ serve }) => {
  let closed = false
  await serve((_request, response) => {
    response.on('close', () => { closed = true })
    response.write(text('Hi'))
  })
  for await (const piece of chat()) {
    expect(piece).toBe('Hi')
    break
  }
  await expect.poll(() => closed).toBe(true)
})
