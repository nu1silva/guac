import type { IpcMainEvent, IpcMainInvokeEvent, WebContents } from 'electron'
import { CHANNELS } from '../shared/chat'
import type { ChatMessage, ModelList, ProblemCode, ReplyEvent } from '../shared/chat'
import { listModels, ModelError, streamChat } from './ollama'

// Asks for plain text because the chat does not display Markdown yet.
const INSTRUCTIONS =
  "Your name is Guac. You are a personal assistant that runs on the user's own computer. " +
  'Answer in plain text, without Markdown.'

/** Answers one window's requests for models and replies. */
export function connectChat(contents: WebContents): void {
  const replies = new Map<number, AbortController>()

  const cancelAll = () => {
    for (const controller of replies.values()) controller.abort()
    replies.clear()
  }
  // A reply nobody can see any more would keep the computer busy. A reload counts as a navigation.
  contents.on('did-navigate', cancelAll)
  contents.on('render-process-gone', cancelAll)
  contents.on('destroyed', cancelAll)

  // Only this window's messages arrive here, but a frame inside its page could send some too.
  const isFromPage = (event: IpcMainEvent | IpcMainInvokeEvent) => event.senderFrame === contents.mainFrame

  const reply = async (id: number, model: string, messages: readonly ChatMessage[]) => {
    const controller = new AbortController()
    const { signal } = controller
    replies.set(id, controller)
    const send = (event: ReplyEvent) => {
      if (!signal.aborted) contents.send(CHANNELS.replyEvent, id, event)
    }

    try {
      for await (const text of streamChat(model, toModelMessages(messages), signal)) send({ type: 'text', text })
      send({ type: 'done' })
    } catch (error) {
      if (!signal.aborted) send({ type: 'failed', problem: report(error) })
    } finally {
      // A reloaded page counts from 1 again, so the number may already belong to a newer reply.
      if (replies.get(id) === controller) replies.delete(id)
    }
  }

  contents.ipc.handle(CHANNELS.listModels, async (event): Promise<ModelList> => {
    if (!isFromPage(event)) throw new Error('Refused')
    try {
      return { models: await listModels() }
    } catch (error) {
      return { problem: report(error) }
    }
  })

  contents.ipc.on(CHANNELS.startReply, (event, id: unknown, model: unknown, messages: unknown) => {
    if (!isFromPage(event) || typeof id !== 'number' || replies.has(id)) return
    if (typeof model !== 'string' || !isConversation(messages)) return
    void reply(id, model, messages)
  })

  contents.ipc.on(CHANNELS.cancelReply, (event, id: unknown) => {
    if (isFromPage(event) && typeof id === 'number') replies.get(id)?.abort()
  })
}

function isConversation(value: unknown): value is ChatMessage[] {
  return (
    Array.isArray(value) &&
    value.every(
      (message) =>
        (message?.role === 'user' || message?.role === 'assistant') && typeof message.text === 'string'
    )
  )
}

function toModelMessages(messages: readonly ChatMessage[]) {
  return [
    { role: 'system' as const, content: INSTRUCTIONS },
    // A reply that was stopped or failed before its first word has nothing to say.
    ...messages.filter(({ text }) => text !== '').map(({ role, text }) => ({ role, content: text }))
  ]
}

/** The code the page needs. Anything unexpected is also logged, since the page never sees the details. */
function report(error: unknown): ProblemCode {
  if (error instanceof ModelError) return error.code
  console.error(error)
  return 'failed'
}
