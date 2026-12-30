import { once } from 'node:events'
import { createServer } from 'node:http'
import type { IncomingMessage, Server, ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'

const WORD_DELAY_MS = 40

const CANNED_REPLY = `This is a stand-in reply. It comes from the tests, so every message gets this same answer.

It arrives one word at a time, the way a real reply would, so that the tests can stop it, scroll while it grows, or switch to Tasks and back.

To see what a failed reply looks like, send /fail.`

export interface FakeModel {
  name: string
  capabilities?: string[]
  remote_host?: string
}

interface ChatRequest {
  model: string
  messages: { role: string; content: string }[]
}

/** A small server that behaves like Ollama, so that the tests need no model. */
export class FakeOllama {
  models: FakeModel[] = [{ name: 'gemma4:e2b-it-qat', capabilities: ['completion'] }]
  /** While true, replies wait before their first word, as they do when a model is loading. */
  loading = false
  readonly requests: ChatRequest[] = []
  /** Replies whose connection is still open. */
  openReplies = 0

  private server: Server | undefined
  private port = 0
  private hasFailed = false

  get url() {
    return `http://127.0.0.1:${this.port}`
  }

  /** Starts it, on the same address as before if it was stopped. */
  async start() {
    this.server = createServer((request, response) => void this.answer(request, response))
    this.server.listen(this.port, '127.0.0.1')
    await once(this.server, 'listening')
    this.port = (this.server.address() as AddressInfo).port
  }

  async stop() {
    const { server } = this
    if (!server?.listening) return
    server.close()
    server.closeAllConnections()
    await once(server, 'close')
  }

  private async answer(request: IncomingMessage, response: ServerResponse) {
    if (request.url === '/api/tags') {
      response.end(JSON.stringify({ models: this.models }))
      return
    }

    let body = ''
    for await (const bytes of request) body += bytes
    const chat = JSON.parse(body) as ChatRequest
    this.requests.push(chat)
    if (!this.models.some(({ name }) => name === chat.model)) {
      response.writeHead(404).end(JSON.stringify({ error: `model '${chat.model}' not found` }))
      return
    }

    this.openReplies++
    response.on('close', () => this.openReplies--)
    const send = (chunk: object) => response.write(`${JSON.stringify(chunk)}\n`)

    // Fails only once, so that retrying works.
    const shouldFail = chat.messages.at(-1)?.content === '/fail' && !this.hasFailed
    // Splits after each space or line break, so the pieces join back into the same text.
    for (const [index, word] of CANNED_REPLY.split(/(?<=\s)(?=\S)/).entries()) {
      do await new Promise((resolve) => setTimeout(resolve, WORD_DELAY_MS))
      while (this.loading && !response.destroyed)
      if (response.destroyed) return
      if (shouldFail && index === 5) {
        this.hasFailed = true
        send({ error: 'asked to fail' })
        response.end()
        return
      }
      send({ message: { role: 'assistant', content: word }, done: false })
    }
    send({ message: { role: 'assistant', content: '' }, done: true, done_reason: 'stop' })
    response.end()
  }
}
