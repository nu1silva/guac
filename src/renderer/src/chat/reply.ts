import type { Message } from './useChat'

const WORD_DELAY_MS = 40

const CANNED_REPLY = `This is a stand-in reply. Guac is not connected to a model yet, so every message gets this same answer.

It arrives one word at a time, the way a real reply would, so you can try stopping it, scrolling while it grows, or switching to Tasks and back.

To see what a failed reply looks like, send /fail.`

// So that retrying a failed message works.
const alreadyFailed = new Set<number>()

/**
 * Yields the reply to the last message piece by piece. Throws if the reply fails or the signal aborts.
 *
 * A stand-in: this is the one place to connect a real model.
 */
export async function* streamReply(messages: readonly Message[], signal: AbortSignal): AsyncGenerator<string> {
  const question = messages.at(-1)
  const shouldFail = question?.text === '/fail' && !alreadyFailed.has(question.id)

  // Splits after each space or line break, so the pieces join back into the same text.
  for (const [index, word] of CANNED_REPLY.split(/(?<=\s)(?=\S)/).entries()) {
    await new Promise((resolve) => setTimeout(resolve, WORD_DELAY_MS))
    signal.throwIfAborted()
    if (shouldFail && index === 5) {
      alreadyFailed.add(question.id)
      throw new Error('The stand-in was asked to fail')
    }
    yield word
  }
}
