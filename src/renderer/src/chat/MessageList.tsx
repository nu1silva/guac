import { useEffect, useLayoutEffect, useRef } from 'react'
import { PROBLEMS } from './problems'
import type { Message } from './useChat'

// Scroll positions can be fractions of a pixel, so the bottom is rarely exact.
const BOTTOM_TOLERANCE = 2

interface MessageListProps {
  messages: readonly Message[]
  isReplying: boolean
  canRetry: boolean
  onRetry: () => void
}

export function MessageList({ messages, isReplying, canRetry, onRetry }: MessageListProps) {
  const { scrollerRef, contentRef, handleScroll } = useFollowBottom(messages.at(-1)?.id)

  return (
    <div
      ref={scrollerRef}
      className="messages"
      role="log"
      tabIndex={0}
      aria-label="Conversation"
      aria-busy={isReplying}
      onScroll={handleScroll}
    >
      <div ref={contentRef} className="messages-content">
        {messages.map((message, index) => (
          <article
            key={message.id}
            className={`message message-${message.role}`}
            aria-label={message.role === 'user' ? 'You' : 'Guac'}
          >
            {message.text !== '' && (
              <div className="message-text" data-streaming={message.status === 'streaming' || undefined}>
                {message.text}
              </div>
            )}
            {message.status === 'streaming' && message.text === '' && (
              <p className="message-note" data-streaming>
                Waiting for {message.model}…
              </p>
            )}
            {message.status === 'stopped' && <p className="message-note">Stopped</p>}
            {message.status === 'failed' && (
              <p className="message-note message-error">
                {PROBLEMS[message.problem ?? 'failed']}
                {index === messages.length - 1 && (
                  <button type="button" className="button" disabled={!canRetry} onClick={onRetry}>
                    Retry
                  </button>
                )}
              </p>
            )}
          </article>
        ))}
      </div>
    </div>
  )
}

/** Keeps the end in view as content grows, until the user scrolls up. A new last message resumes it. */
function useFollowBottom(lastMessageId: number | undefined) {
  const scrollerRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const following = useRef(true)
  const previousTop = useRef(0)

  const scrollToBottom = () => {
    const scroller = scrollerRef.current!
    scroller.scrollTop = scroller.scrollHeight
  }

  const handleScroll = () => {
    const { scrollTop, scrollHeight, clientHeight } = scrollerRef.current!
    // Being away from the bottom is not enough: text can arrive between a scroll and its event.
    if (scrollHeight - scrollTop - clientHeight <= BOTTOM_TOLERANCE) following.current = true
    else if (scrollTop < previousTop.current) following.current = false
    previousTop.current = scrollTop
  }

  useLayoutEffect(() => {
    following.current = true
    scrollToBottom()
  }, [lastMessageId])

  // Covers new text, a growing message box, and the window or sidebar being resized.
  useEffect(() => {
    const observer = new ResizeObserver(() => {
      if (following.current) scrollToBottom()
    })
    observer.observe(scrollerRef.current!)
    observer.observe(contentRef.current!)
    return () => observer.disconnect()
  }, [])

  return { scrollerRef, contentRef, handleScroll }
}
