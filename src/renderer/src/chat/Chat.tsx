import { useRef } from 'react'
import { Composer } from './Composer'
import { MessageList } from './MessageList'
import { ModelMenu } from './ModelMenu'
import { PROBLEMS } from './problems'
import type { ChatState } from './useChat'
import type { ModelsState } from './useModels'

const SUGGESTED_MODEL = 'gemma4:e2b-it-qat'

interface ChatProps {
  chat: ChatState
  models: ModelsState
}

export function Chat({ chat, models }: ChatProps) {
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const hasModels = models.models !== undefined && models.models.length > 0

  // New chat and Retry are clicked away from the message box, but typing is what comes next.
  const thenFocusInput = (action: () => void) => () => {
    action()
    inputRef.current?.focus()
  }

  return (
    <section className="chat" aria-label="Chat">
      <div className="drag-strip chat-bar">
        {hasModels && <ModelMenu models={models.models!} selected={models.selected} onChoose={models.choose} />}
        <button type="button" className="button chat-new" onClick={thenFocusInput(chat.startNew)}>
          New chat
        </button>
      </div>
      {chat.messages.length === 0 ? (
        <p className="chat-empty">
          {models.selected ? 'Send a message to start.' : hasModels && 'Choose a model to start.'}
        </p>
      ) : (
        <MessageList
          messages={chat.messages}
          isReplying={chat.isReplying}
          canRetry={models.selected !== undefined}
          onRetry={thenFocusInput(chat.retry)}
        />
      )}
      {!hasModels && <ModelNotice models={models} />}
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

/** Says why there is no model to talk to. Empty while the first list is loading, which takes a moment. */
function ModelNotice({ models: { models, problem, refresh } }: { models: ModelsState }) {
  return (
    <div className="chat-notice" role="status">
      {problem ? (
        <p>{PROBLEMS[problem]}</p>
      ) : (
        models && (
          <p>
            Guac needs a model. In a terminal, run <code>ollama pull {SUGGESTED_MODEL}</code>.
          </p>
        )
      )}
      {(problem || models) && (
        <button type="button" className="button" onClick={() => void refresh()}>
          Try again
        </button>
      )}
    </div>
  )
}
