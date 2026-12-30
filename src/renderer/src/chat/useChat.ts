import { useRef, useState } from 'react'
import type { ChatMessage, ProblemCode } from '../../../shared/chat'
import { ReplyError, streamReply } from './reply'

export interface Message extends ChatMessage {
  id: number
  /** Only replies are ever anything but done. */
  status: 'streaming' | 'done' | 'stopped' | 'failed'
  /** The model that was asked for this reply. */
  model?: string
  /** Why the reply failed. */
  problem?: ProblemCode
}

export type ChatState = ReturnType<typeof useChat>

/** Replies come from the given model. Without one, nothing can be sent. */
export function useChat(model: string | undefined, onModelMissing: () => void) {
  const [messages, setMessages] = useState<readonly Message[]>([])
  const [draft, setDraft] = useState('')
  const lastId = useRef(0)
  const request = useRef<AbortController>(null)

  const isReplying = messages.at(-1)?.status === 'streaming'
  const canSend = model !== undefined && !isReplying && draft.trim() !== ''

  const requestReply = async (model: string, history: readonly Message[]) => {
    const id = ++lastId.current
    const { signal } = (request.current = new AbortController())

    const updateReply = (change: (reply: Message) => Partial<Message>) =>
      setMessages((current) =>
        current.map((message) => (message.id === id ? { ...message, ...change(message) } : message))
      )

    setMessages([...history, { id, role: 'assistant', text: '', status: 'streaming', model }])
    try {
      for await (const piece of streamReply(model, history, signal)) {
        // Whoever aborted has already updated the messages, so late text is dropped.
        if (signal.aborted) return
        updateReply((reply) => ({ text: reply.text + piece }))
      }
      if (!signal.aborted) updateReply(() => ({ status: 'done' }))
    } catch (error) {
      if (signal.aborted) return
      if (!(error instanceof ReplyError)) console.error(error)
      const problem = error instanceof ReplyError ? error.problem : 'failed'
      updateReply(() => ({ status: 'failed', problem }))
      if (problem === 'model-missing') onModelMissing()
    }
  }

  const send = () => {
    if (!canSend) return
    setDraft('')
    void requestReply(model, [...messages, { id: ++lastId.current, role: 'user', text: draft.trim(), status: 'done' }])
  }

  const stop = () => {
    request.current?.abort()
    setMessages((current) =>
      current.map((message) => (message.status === 'streaming' ? { ...message, status: 'stopped' } : message))
    )
  }

  /** Asks again for the last reply, if it failed. The model may be a different one by now. */
  const retry = () => {
    if (model !== undefined && messages.at(-1)?.status === 'failed') void requestReply(model, messages.slice(0, -1))
  }

  /** Clears the conversation but keeps the draft, which has not been sent anywhere yet. */
  const startNew = () => {
    request.current?.abort()
    setMessages([])
  }

  return { messages, draft, setDraft, isReplying, canSend, send, stop, retry, startNew }
}
