import { useEffect, useRef } from 'react'

const COLOR_VARS = [
  '--color-surface-header',
  '--color-action-primary',
  '--color-tag-preferred',
  '--color-accent-sky',
  '--color-box-snack-shell',
]

interface Piece {
  x: number
  y: number
  vy: number
  size: number
  spin: number
  angle: number
  sway: number
  phase: number
  color: string
}

/** Drops confetti from under the header each time `burst` goes up. Skipped with Reduce Motion. */
export function Confetti({ burst }: { burst: number }) {
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const el = canvas.current
    if (!burst || !el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const ctx = el.getContext('2d')
    if (!ctx) return
    const dpr = window.devicePixelRatio || 1
    const w = window.innerWidth
    const h = window.innerHeight
    el.width = w * dpr
    el.height = h * dpr
    ctx.scale(dpr, dpr)
    const styles = getComputedStyle(document.documentElement)
    const colors = COLOR_VARS.map((v) => styles.getPropertyValue(v).trim()).filter(Boolean)
    // Only draw between the header and the bottom nav, so pieces seem to come out from under the bar.
    const top = document.querySelector('.app-header')?.getBoundingClientRect().bottom ?? 0
    const bottom = document.querySelector('.bottom-nav')?.getBoundingClientRect().top ?? h
    // Pieces start hidden above the line, staggered, so they keep pouring out for about a second.
    const pieces: Piece[] = Array.from({ length: 150 }, (_, i) => ({
      x: Math.random() * w,
      y: top - 12 - Math.random() * 380,
      vy: 1.5 + Math.random() * 2.5,
      size: 6 + Math.random() * 6,
      spin: (Math.random() - 0.5) * 0.3,
      angle: Math.random() * Math.PI,
      sway: 0.6 + Math.random() * 1.4,
      phase: Math.random() * Math.PI * 2,
      color: colors[i % colors.length],
    }))
    const start = performance.now()
    let frame = 0
    let last = start
    const tick = (now: number) => {
      const t = now - start
      // Step by elapsed time (in 60 fps frames), so speed is the same on 60 and 120 Hz screens.
      const f = Math.min((now - last) / (1000 / 60), 4)
      last = now
      ctx.clearRect(0, 0, w, h)
      ctx.save()
      ctx.beginPath()
      ctx.rect(0, top, w, Math.max(0, bottom - top))
      ctx.clip()
      ctx.globalAlpha = Math.max(0, 1 - Math.max(0, t - 2000) / 600)
      for (const p of pieces) {
        p.vy = Math.min(p.vy + 0.12 * f, 7)
        p.y += p.vy * f
        p.x += Math.sin(t / 260 + p.phase) * p.sway * f
        p.angle += p.spin * f
        ctx.save()
        ctx.translate(p.x, p.y)
        ctx.rotate(p.angle)
        ctx.fillStyle = p.color
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2)
        ctx.restore()
      }
      ctx.restore()
      if (t < 2600) frame = requestAnimationFrame(tick)
      else ctx.clearRect(0, 0, w, h)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [burst])

  return <canvas ref={canvas} className="confetti" aria-hidden="true" />
}
