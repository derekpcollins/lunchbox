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
  vx: number
  vy: number
  size: number
  spin: number
  angle: number
  color: string
}

/** Bursts confetti over the screen each time `burst` goes up. Skipped with Reduce Motion. */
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
    // Two bursts from the bottom corners, aimed up and in.
    const pieces: Piece[] = Array.from({ length: 140 }, (_, i) => {
      const left = i % 2 === 0
      const speed = 9 + Math.random() * 8
      const angle = (left ? -60 : -120) * (Math.PI / 180) + (Math.random() - 0.5) * 0.9
      return {
        x: left ? 0 : w,
        y: h * 0.8,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 6 + Math.random() * 6,
        spin: (Math.random() - 0.5) * 0.4,
        angle: Math.random() * Math.PI,
        color: colors[i % colors.length],
      }
    })
    const start = performance.now()
    let frame = 0
    const tick = (now: number) => {
      const t = now - start
      ctx.clearRect(0, 0, w, h)
      ctx.globalAlpha = Math.max(0, 1 - Math.max(0, t - 1600) / 600)
      for (const p of pieces) {
        p.vy += 0.3
        p.vx *= 0.99
        p.x += p.vx
        p.y += p.vy
        p.angle += p.spin
        ctx.save()
        ctx.translate(p.x, p.y)
        ctx.rotate(p.angle)
        ctx.fillStyle = p.color
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2)
        ctx.restore()
      }
      if (t < 2200) frame = requestAnimationFrame(tick)
      else ctx.clearRect(0, 0, w, h)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [burst])

  return <canvas ref={canvas} className="confetti" aria-hidden="true" />
}
