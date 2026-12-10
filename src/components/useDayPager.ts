import { useCallback, useLayoutEffect, useRef } from 'react'

const START_PX = 10 // movement before a press counts as a drag (matches long-press tolerance)
const COMMIT_SHARE = 0.25 // drag past a quarter of the width to move a day
const FLICK_PX_PER_MS = 0.5 // or flick at least this fast
const SNAP = 'transform 260ms cubic-bezier(0.2, 0.8, 0.2, 1)'

type Dir = -1 | 1

/**
 * Card-style paging over a track of three panes (previous, current, next).
 * The track follows the finger; on release it snaps to a neighbour (calling
 * `onMove`) or back. Past the first or last day it stretches and springs back.
 * A drag that starts on a button doesn't also count as a tap on it.
 */
export function useDayPager(opts: { key: string; canPrev: boolean; canNext: boolean; onMove: (dir: Dir) => void }) {
  const track = useRef<HTMLDivElement>(null)
  const drag = useRef<{ id: number; x: number; y: number; t: number; dx: number; on: boolean } | null>(null)
  const swallowClick = useRef(false)
  const busy = useRef(false)
  const latest = useRef(opts)
  useLayoutEffect(() => {
    latest.current = opts
  })

  const place = (dx: number, animate: boolean) => {
    const el = track.current
    if (!el) return
    el.style.transition = animate ? SNAP : 'none'
    el.style.transform = `translateX(calc(-100% + ${dx}px))`
  }

  // After the day changes, the new current pane is in the middle again.
  useLayoutEffect(() => {
    busy.current = false
    place(0, false)
  }, [opts.key])

  const go = useCallback((dir: Dir) => {
    const { canPrev, canNext, onMove } = latest.current
    if (busy.current || (dir < 0 ? !canPrev : !canNext)) return
    const el = track.current
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return onMove(dir)
    busy.current = true
    const done = () => {
      el.removeEventListener('transitionend', done)
      window.clearTimeout(fallback)
      onMove(dir)
    }
    const fallback = window.setTimeout(done, 400)
    el.addEventListener('transitionend', done)
    place(-dir * el.parentElement!.clientWidth, true)
  }, [])

  const end = (e: React.PointerEvent, cancelled: boolean) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    drag.current = null
    if (!d.on) return
    // Swallow the click this drag may produce, but only that one: a drag doesn't always end in a click.
    swallowClick.current = true
    window.setTimeout(() => (swallowClick.current = false), 0)
    const width = track.current?.parentElement?.clientWidth ?? 1
    const speed = Math.abs(d.dx) / Math.max(1, performance.now() - d.t)
    const dir: Dir = d.dx < 0 ? 1 : -1
    const allowed = dir < 0 ? latest.current.canPrev : latest.current.canNext
    if (!cancelled && allowed && (Math.abs(d.dx) > width * COMMIT_SHARE || speed > FLICK_PX_PER_MS)) go(dir)
    else place(0, true)
  }

  const handlers = {
    onPointerDown: (e: React.PointerEvent) => {
      if (!e.isPrimary || busy.current) return
      swallowClick.current = false
      drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), dx: 0, on: false }
    },
    onPointerMove: (e: React.PointerEvent) => {
      const d = drag.current
      if (!d || d.id !== e.pointerId) return
      const dx = e.clientX - d.x
      if (!d.on) {
        if (Math.abs(dx) < START_PX || Math.abs(dx) < Math.abs(e.clientY - d.y)) return
        d.on = true
        d.t = performance.now()
        // Keep getting moves if the finger leaves the pager; harmless if capture isn't possible.
        try {
          ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
        } catch {
          /* the pointer is already gone */
        }
      }
      const { canPrev, canNext } = latest.current
      const blocked = (dx > 0 && !canPrev) || (dx < 0 && !canNext)
      d.dx = blocked ? dx / 4 : dx
      place(d.dx, false)
    },
    onPointerUp: (e: React.PointerEvent) => end(e, false),
    onPointerCancel: (e: React.PointerEvent) => end(e, true),
    onClickCapture: (e: React.MouseEvent) => {
      if (!swallowClick.current) return
      swallowClick.current = false
      e.stopPropagation()
      e.preventDefault()
    },
  }

  return { track, handlers, go }
}
