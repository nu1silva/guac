import { useRef, useState } from 'react'
import { streamReply } from './reply'

export interface Message {
  id: number
  role: 'user' | 'assistant'
  text: string
  /** Only replies are ever anything but done. */
  status: 'streaming' | 'done' | 'stopped' | 'failed'
}

export type ChatState = ReturnType<typeof useChat>

export function useChat() {
  const [messages, setMessages] = useState<readonly Message[]>([])
  const [draft, setDraft] = useState('')
  const lastId = useRef(0)
  const request = useRef<AbortController>(null)

  const isReplying = messages.at(-1)?.status === 'streaming'
  const canSend = !isReplying && draft.trim() !== ''

  const requestReply = async (history: readonly Message[]) => {
    const id = ++lastId.current
    const { signal } = (request.current = new AbortController())

    const updateReply = (change: (reply: Message) => Partial<Message>) =>
      setMessages((current) =>
        current.map((message) => (message.id === id ? { ...message, ...change(message) } : message))
      )

    setMessages([...history, { id, role: 'assistant', text: '', status: 'streaming' }])
    try {
      for await (const piece of streamReply(history, signal)) {
        // Whoever aborted has already updated the messages, so late text is dropped.
        if (signal.aborted) return
        updateReply((reply) => ({ text: reply.text + piece }))
      }
      if (!signal.aborted) updateReply(() => ({ status: 'done' }))
    } catch (error) {
      if (signal.aborted) return
      console.error('Reply failed:', error)
      updateReply(() => ({ status: 'failed' }))
    }
  }

  const send = () => {
    if (!canSend) return
    setDraft('')
    void requestReply([...messages, { id: ++lastId.current, role: 'user', text: draft.trim(), status: 'done' }])
  }

  const stop = () => {
    request.current?.abort()
    setMessages((current) =>
      current.map((message) => (message.status === 'streaming' ? { ...message, status: 'stopped' } : message))
    )
  }

  /** Asks again for the last reply, if it failed. */
  const retry = () => {
    if (messages.at(-1)?.status === 'failed') void requestReply(messages.slice(0, -1))
  }

  /** Clears the conversation but keeps the draft, which has not been sent anywhere yet. */
  const startNew = () => {
    request.current?.abort()
    setMessages([])
  }

  return { messages, draft, setDraft, isReplying, canSend, send, stop, retry, startNew }
}
