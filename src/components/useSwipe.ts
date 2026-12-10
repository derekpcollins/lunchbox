import { useRef } from 'react'

const MIN_PX = 50
const MAX_MS = 800

/**
 * Horizontal swipe: left calls `onNext`, right calls `onPrev`. A swipe that
 * starts on a button doesn't also count as a tap on it. Pair with
 * `touch-action: pan-y` so vertical scrolling still works.
 */
export function useSwipe(onPrev: () => void, onNext: () => void) {
  const start = useRef<{ x: number; y: number; t: number } | null>(null)
  const swiped = useRef(false)

  return {
    onPointerDown: (e: React.PointerEvent) => {
      if (!e.isPrimary) return
      swiped.current = false
      start.current = { x: e.clientX, y: e.clientY, t: performance.now() }
    },
    onPointerUp: (e: React.PointerEvent) => {
      const s = start.current
      start.current = null
      if (!s) return
      const dx = e.clientX - s.x
      const dy = e.clientY - s.y
      if (Math.abs(dx) < MIN_PX || Math.abs(dx) < Math.abs(dy) * 1.5 || performance.now() - s.t > MAX_MS) return
      swiped.current = true
      if (dx < 0) onNext()
      else onPrev()
    },
    onPointerCancel: () => {
      start.current = null
    },
    onClickCapture: (e: React.MouseEvent) => {
      if (!swiped.current) return
      swiped.current = false
      e.stopPropagation()
      e.preventDefault()
    },
  }
}
