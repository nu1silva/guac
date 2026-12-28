import { useRef } from 'react'
import { Composer } from './Composer'
import { MessageList } from './MessageList'
import type { ChatState } from './useChat'

interface ChatProps {
  chat: ChatState
}

export function Chat({ chat }: ChatProps) {
  const inputRef = useRef<HTMLTextAreaElement>(null)

  // New chat and Retry are clicked away from the message box, but typing is what comes next.
  const thenFocusInput = (action: () => void) => () => {
    action()
    inputRef.current?.focus()
  }

  return (
    <section className="chat" aria-label="Chat">
      <div className="drag-strip chat-bar">
        <button type="button" className="button" onClick={thenFocusInput(chat.startNew)}>
          New chat
        </button>
      </div>
      {chat.messages.length === 0 ? (
        <p className="chat-empty">Send a message to start.</p>
      ) : (
        <MessageList messages={chat.messages} isReplying={chat.isReplying} onRetry={thenFocusInput(chat.retry)} />
      )}
      <Composer
        inputRef={inputRef}
        draft={chat.draft}
        isReplying={chat.isReplying}
        canSend={chat.canSend}
        onDraftChange={chat.setDraft}
        onSend={chat.send}
        onStop={chat.stop}
      />
    </section>
  )
}
