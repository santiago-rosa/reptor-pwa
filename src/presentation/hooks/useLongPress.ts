import { useCallback, useEffect, useRef } from 'react'
import type { PointerEvent } from 'react'

/** Hold this long (ms) without moving to trigger a long press */
export const LONG_PRESS_MS = 450
/** Moving further than this (px) before the timer fires means a scroll, not a press */
const MOVE_TOLERANCE = 10

/**
 * Long press on a card (P24.2c). Presses that start on a control (input, button, select…) are
 * ignored, so typing a weight or tapping a button never triggers it, and moving the finger
 * (scrolling) cancels it. Returns pointer handlers to spread on the element.
 */
export function useLongPress(onLongPress: () => void, delay = LONG_PRESS_MS) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const start = useRef<{ x: number; y: number } | null>(null)
  const callback = useRef(onLongPress)
  useEffect(() => {
    callback.current = onLongPress
  }, [onLongPress])

  const cancel = useCallback(() => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    start.current = null
  }, [])

  useEffect(() => cancel, [cancel])

  const onPointerDown = useCallback(
    (e: PointerEvent<HTMLElement>) => {
      if (e.button !== 0) return
      if ((e.target as HTMLElement).closest('input, textarea, select, button, a, [role="dialog"]')) return
      cancel()
      start.current = { x: e.clientX, y: e.clientY }
      timer.current = setTimeout(() => {
        timer.current = null
        start.current = null
        navigator.vibrate?.(15)
        callback.current()
      }, delay)
    },
    [cancel, delay]
  )

  const onPointerMove = useCallback(
    (e: PointerEvent<HTMLElement>) => {
      if (!start.current) return
      if (Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > MOVE_TOLERANCE) cancel()
    },
    [cancel]
  )

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp: cancel,
    onPointerCancel: cancel,
    onPointerLeave: cancel,
    // A long press would otherwise open the browser's context menu on some phones (inputs keep theirs)
    onContextMenu: (e: { preventDefault: () => void; target: EventTarget }) => {
      if ((e.target as HTMLElement).closest?.('input, textarea')) return
      e.preventDefault()
    },
  }
}
