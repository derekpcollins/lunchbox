import { useRef } from 'react'

const HOLD_MS = 500
const MOVE_TOLERANCE_PX = 10

/**
 * Tap calls `onTap`; press-and-hold (or right-click / the context-menu key)
 * calls `onLongPress` instead. Spread the returned props onto a button.
 */
export function useLongPress(onTap: () => void, onLongPress: () => void) {
  const timer = useRef<number | undefined>(undefined)
  const start = useRef<{ x: number; y: number } | null>(null)
  const fired = useRef(false)

  const cancel = () => {
    window.clearTimeout(timer.current)
    start.current = null
  }

  return {
    onPointerDown: (e: React.PointerEvent) => {
      if (e.button !== 0) return
      fired.current = false
      start.current = { x: e.clientX, y: e.clientY }
      timer.current = window.setTimeout(() => {
        fired.current = true
        onLongPress()
      }, HOLD_MS)
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (!start.current) return
      if (Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > MOVE_TOLERANCE_PX) cancel()
    },
    onPointerUp: cancel,
    onPointerLeave: cancel,
    onPointerCancel: cancel,
    onClick: () => {
      if (fired.current) {
        fired.current = false
        return
      }
      onTap()
    },
    onContextMenu: (e: React.MouseEvent) => {
      e.preventDefault()
      cancel()
      // A touch long-press may also fire contextmenu; only open once.
      if (!fired.current) onLongPress()
      fired.current = true
    },
  }
}
