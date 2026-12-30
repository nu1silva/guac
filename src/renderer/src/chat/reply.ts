import type { ChatMessage, ProblemCode, ReplyEvent } from '../../../shared/chat'

export class ReplyError extends Error {
  constructor(readonly problem: ProblemCode) {
    super(`Reply failed: ${problem}`)
    this.name = 'ReplyError'
  }
}

/** Yields the reply to the last message piece by piece. Throws if the reply fails or the signal aborts. */
export async function* streamReply(
  model: string,
  messages: readonly ChatMessage[],
  signal: AbortSignal
): AsyncGenerator<string> {
  // Text can arrive faster than it is read, so it waits here.
  const events: ReplyEvent[] = []
  let wake = () => {}

  const id = window.guac.startReply(
    model,
    messages.map(({ role, text }) => ({ role, text })),
    (event) => {
      events.push(event)
      wake()
    }
  )
  // The signal itself cannot cross to the main process.
  const cancel = () => {
    window.guac.cancelReply(id)
    wake()
  }
  signal.addEventListener('abort', cancel)

  try {
    while (true) {
      signal.throwIfAborted()
      const event = events.shift()
      if (!event) await new Promise<void>((resolve) => { wake = resolve })
      else if (event.type === 'text') yield event.text
      else if (event.type === 'done') return
      else throw new ReplyError(event.problem)
    }
  } finally {
    signal.removeEventListener('abort', cancel)
  }
}
