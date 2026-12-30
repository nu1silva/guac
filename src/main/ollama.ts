// The only file that knows about Ollama, so another source of replies can be added next to it.

const DEFAULT_URL = 'http://127.0.0.1:11434'

// Ollama's own default can be half this, and it drops the oldest text without saying so.
const CONTEXT_TOKENS = 8192

export interface ModelMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

/** A problem the user can fix. Any other error means that something unexpected went wrong. */
export class ModelError extends Error {
  readonly code: 'unreachable' | 'model-missing'

  constructor(code: ModelError['code'], message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = 'ModelError'
    this.code = code
  }
}

interface ListedModel {
  name: string
  capabilities?: string[]
  remote_host?: string
  remote_model?: string
}

interface ChatChunk {
  message?: { content?: string }
  done?: boolean
  error?: string
}

/** The names of the installed models that can chat and run on this computer. */
export async function listModels(): Promise<string[]> {
  const response = await request('/api/tags')
  if (!response.ok) throw await unexpected(response)
  const { models } = (await response.json()) as { models: ListedModel[] }
  return models.filter((model) => isLocal(model) && canChat(model)).map((model) => model.name)
}

/**
 * Yields the reply to the last message piece by piece. Throws if the reply fails or the signal aborts.
 *
 * Aborting, or leaving the loop early, closes the connection, which makes Ollama stop working on the reply.
 */
export async function* streamChat(
  model: string,
  messages: readonly ModelMessage[],
  signal: AbortSignal
): AsyncGenerator<string> {
  const response = await request('/api/chat', {
    method: 'POST',
    // Without think: false, models that can think do so before the first word.
    body: JSON.stringify({ model, messages, think: false, options: { num_ctx: CONTEXT_TOKENS } }),
    signal
  })
  if (response.status === 404) throw new ModelError('model-missing', `${model} is not installed`)
  if (!response.ok || !response.body) throw await unexpected(response)

  for await (const line of readLines(response.body)) {
    const chunk = JSON.parse(line) as ChatChunk
    // Once a reply has started, errors arrive as a line because the status was already sent.
    if (chunk.error) throw new Error(`Ollama: ${chunk.error}`)
    if (chunk.message?.content) yield chunk.message.content
    if (chunk.done) return
  }
  throw new Error('Ollama ended the reply early')
}

// Models that run in Ollama's cloud are listed too, and using one would send the chat there.
const isLocal = (model: ListedModel) => !model.remote_host && !model.remote_model

// Ollama's documentation does not mention this field here, so a model without it gets the benefit of the doubt.
const canChat = (model: ListedModel) => model.capabilities?.includes('completion') ?? true

async function request(path: string, init: RequestInit = {}): Promise<Response> {
  try {
    return await fetch(new URL(path, process.env['GUAC_OLLAMA_URL'] || DEFAULT_URL), init)
  } catch (error) {
    init.signal?.throwIfAborted()
    throw new ModelError('unreachable', 'Ollama cannot be reached', { cause: error })
  }
}

async function unexpected(response: Response): Promise<Error> {
  return new Error(`Ollama answered with status ${response.status}: ${await response.text()}`)
}

/** Splits a response into lines. A piece of it can end anywhere, even in the middle of a character. */
async function* readLines(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const decoder = new TextDecoder()
  let unfinished = ''
  for await (const bytes of body) {
    const lines = (unfinished + decoder.decode(bytes, { stream: true })).split('\n')
    unfinished = lines.pop()!
    yield* lines.filter((line) => line.trim() !== '')
  }
  if (unfinished.trim() !== '') yield unfinished
}
