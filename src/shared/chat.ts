// What the page and the main process say to each other. Shared by both, and by the preload script between them.

export interface ChatMessage {
  role: 'user' | 'assistant'
  text: string
}

/** Problems travel as codes, because an Error loses everything but its message on the way. */
export type ProblemCode = 'unreachable' | 'model-missing' | 'failed'

export type ModelList = { models: string[] } | { problem: ProblemCode }

export type ReplyEvent = { type: 'text'; text: string } | { type: 'done' } | { type: 'failed'; problem: ProblemCode }

/** Everything the page can ask for, as `window.guac`. */
export interface GuacApi {
  listModels(): Promise<ModelList>
  /** Returns the number to cancel the reply with. The last event is done or failed, unless it is cancelled. */
  startReply(model: string, messages: readonly ChatMessage[], onEvent: (event: ReplyEvent) => void): number
  cancelReply(id: number): void
}

export const CHANNELS = {
  listModels: 'models:list',
  startReply: 'reply:start',
  cancelReply: 'reply:cancel',
  replyEvent: 'reply:event'
} as const
