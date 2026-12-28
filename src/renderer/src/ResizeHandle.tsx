import { useRef } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'

const KEYBOARD_STEP = 10

interface ResizeHandleProps {
  /** id of the panel being resized */
  controls: string
  value: number
  min: number
  max: number
  onChange: (value: number) => void
}

export function ResizeHandle({ controls, value, min, max, onChange }: ResizeHandleProps) {
  // Distance from the pointer to the panel edge, so the edge doesn't jump when a drag starts.
  const grabOffset = useRef(0)

  const resizeTo = (next: number) => onChange(Math.round(Math.min(max, Math.max(min, next))))

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return
    grabOffset.current = value - event.clientX
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
    resizeTo(event.clientX + grabOffset.current)
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowLeft') resizeTo(value - KEYBOARD_STEP)
    else if (event.key === 'ArrowRight') resizeTo(value + KEYBOARD_STEP)
    else return
    event.preventDefault()
  }

  return (
    <div
      className="resize-handle"
      role="separator"
      tabIndex={0}
      aria-label="Resize sidebar"
      aria-orientation="vertical"
      aria-controls={controls}
      aria-valuenow={value}
      aria-valuemin={min}
      aria-valuemax={max}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onKeyDown={handleKeyDown}
    />
  )
}
