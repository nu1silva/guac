import type { KeyboardEvent, MouseEvent, RefObject } from 'react'

interface ComposerProps {
  inputRef: RefObject<HTMLTextAreaElement | null>
  draft: string
  isReplying: boolean
  canSend: boolean
  onDraftChange: (draft: string) => void
  onSend: () => void
  onStop: () => void
}

export function Composer({ inputRef, draft, isReplying, canSend, onDraftChange, onSend, onStop }: ComposerProps) {
  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // While composing, Enter confirms an input-method suggestion instead of sending.
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
    event.preventDefault()
    onSend()
  }

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    // The first click swaps Send and Stop, so the second half of a double-click would undo it.
    if (event.detail > 1) return
    if (isReplying) onStop()
    else onSend()
    inputRef.current?.focus()
  }

  return (
    <div className="composer">
      <textarea
        ref={inputRef}
        className="composer-input"
        aria-label="Message"
        placeholder="Message Guac"
        rows={1}
        autoFocus
        value={draft}
        onChange={(event) => onDraftChange(event.target.value)}
        onKeyDown={handleKeyDown}
      />
      <button type="button" className="button" disabled={!isReplying && !canSend} onClick={handleClick}>
        {isReplying ? 'Stop' : 'Send'}
      </button>
    </div>
  )
}
