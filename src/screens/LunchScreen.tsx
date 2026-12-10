import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { browsableDays, findPlan } from '../app/state'
import type { Lunchbox } from '../app/useLunchbox'
import { BoxCard } from '../components/BoxCard'
import { AccountButton } from '../components/AccountButton'
import { BoxPicture } from '../components/BoxPicture'
import { Confetti } from '../components/Confetti'
import { useDayPager } from '../components/useDayPager'
import { Sheet } from '../components/Sheet'
import { addDays, dayLabel, longDate } from '../domain/dates'
import { layoutSections, sectionOptions } from '../domain/rules'

/** How long Unpack shows after tapping Packed!; after that the day is final. */
const UNPACK_MS = 10_000

export function LunchScreen({ lb, onFamily }: { lb: Lunchbox; onFamily: () => void }) {
  /** The day being shown; null means the first plannable day ("Today"). */
  const [picked, setPicked] = useState<string | null>(null)
  const [pressed, setPressed] = useState<string | null>(null)
  /** Packed boxes whose lid is lifted to look inside, for one day. */
  const [openLids, setOpenLids] = useState<{ date: string; ids: Set<string> }>({ date: '', ids: new Set() })
  /** The day that was just packed here, so its lids animate closed once. */
  const [closingDay, setClosingDay] = useState<string | null>(null)
  const [confetti, setConfetti] = useState(0)
  /** The day just packed on this phone, while it can still be unpacked. */
  const [unpackDay, setUnpackDay] = useState<string | null>(null)
  const unpackTimer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(unpackTimer.current), [])
  // This screen fits the window; stop the page from scrolling or bouncing while it's shown.
  useEffect(() => {
    document.documentElement.classList.add('no-scroll')
    return () => document.documentElement.classList.remove('no-scroll')
  }, [])
  const days = useMemo(() => browsableDays(lb.data, lb.kidId, lb.today), [lb.data, lb.kidId, lb.today])
  const home = lb.days[0]
  const date = picked && days.includes(picked) ? picked : home
  const index = days.indexOf(date)
  /** Earlier days are view only, like a packed day. */
  const past = date < home
  const plan = lb.data ? findPlan(lb.data, lb.kidId, date) : undefined
  const packed = Boolean(plan?.packed)

  const show = (next: string) => {
    setPicked(next)
    setPressed(null)
  }
  const pager = useDayPager({
    key: date,
    canPrev: index > 0,
    canNext: index < days.length - 1,
    onMove: (dir) => show(days[index + dir]),
  })
  /** Previous, current and next day; the neighbours peek in while you drag. */
  const panes = [days[index - 1], date, days[index + 1]]
  const foodsById = useMemo(() => new Map((lb.data?.foods ?? []).map((f) => [f.id, f])), [lb.data?.foods])

  const optionCounts = useMemo(() => {
    const byDay: Record<string, Record<string, number>> = {}
    if (!lb.data) return byDay
    for (const d of [days[index - 1], date, days[index + 1]]) {
      const p = d ? findPlan(lb.data, lb.kidId, d) : undefined
      if (!d || !p) continue
      const input = { layout: lb.layout, foods: lb.data.foods, history: lb.data.plans, kidId: lb.kidId, date: d, picks: p.picks }
      byDay[d] = Object.fromEntries(layoutSections(lb.layout).map((sec) => [sec.id, sectionOptions(input, sec.id).length]))
    }
    return byDay
  }, [lb.data, lb.layout, lb.kidId, days, index, date])

  const pressedFood = pressed && plan?.picks[pressed] ? foodsById.get(plan.picks[pressed]!) : undefined
  const closeSheet = useCallback(() => setPressed(null), [])

  const { loaded, ensure } = lb
  useEffect(() => {
    if (!loaded) return
    // Plan the shown day and the next one, so it's ready to peek at while swiping.
    for (const d of [date, days[index + 1]]) if (d && d >= home) ensure(d)
  }, [loaded, date, days, index, home, ensure])

  // Lids start closed on every day; lifting one only lasts while that day is shown.
  const isOpen = (boxId: string) => openLids.date === date && openLids.ids.has(boxId)
  const toggleLid = (boxId: string) => {
    setClosingDay(null)
    setOpenLids((open) => {
      const ids = new Set(open.date === date ? open.ids : [])
      if (ids.has(boxId)) ids.delete(boxId)
      else ids.add(boxId)
      return { date, ids }
    })
  }

  const packIt = () => {
    lb.pack(date)
    setOpenLids({ date, ids: new Set() })
    setClosingDay(date)
    setConfetti((n) => n + 1)
    setUnpackDay(date)
    window.clearTimeout(unpackTimer.current)
    unpackTimer.current = window.setTimeout(() => setUnpackDay(null), UNPACK_MS)
  }

  const unpack = () => {
    window.clearTimeout(unpackTimer.current)
    setUnpackDay(null)
    setClosingDay(null)
    lb.unpack(date)
  }

  return (
    <main className="lunch-screen">
      <header className="app-header lunch-header">
        <AccountButton state={lb.sync.state} onOpen={onFamily} />
        {date !== home && (
          <button
            type="button"
            className="today-button"
            aria-label={`Go to ${dayLabel(home, lb.today)}`}
            onClick={() => show(home)}
          >
            {/* The chevron points the way you'd travel, so it reads as "go to", not a tag. */}
            {date > home && <span aria-hidden="true">‹ </span>}
            {dayLabel(home, lb.today)}
            {date < home && <span aria-hidden="true"> ›</span>}
          </button>
        )}
        <h1 className="app-date" aria-live="polite">
          {longDate(date)}
        </h1>
        <div className="day-nav">
          <button
            type="button"
            className="day-arrow"
            aria-label="Previous day"
            disabled={index <= 0}
            onClick={() => pager.go(-1)}
          >
            ‹
          </button>
          <p className="day-label">{past ? pastLabel(date, lb.today) : dayLabel(date, lb.today)}</p>
          <button
            type="button"
            className="day-arrow"
            aria-label="Next day"
            disabled={index >= days.length - 1}
            onClick={() => pager.go(1)}
          >
            ›
          </button>
        </div>
      </header>

      <div className="day-pager" {...pager.handlers}>
        <div className="day-track" ref={pager.track}>
          {panes.map((d, i) => {
            const current = i === 1
            const p = d && lb.data ? findPlan(lb.data, lb.kidId, d) : undefined
            const lockedDay = d ? Boolean(p?.packed) || d < home : true
            return (
              <div key={d ?? `edge-${i}`} className="day-pane" inert={!current} aria-hidden={!current}>
                {!d ? null : !p ? (
                  <p className="loading">Packing ideas…</p>
                ) : (
                  <div className="boxes">
                    {lb.layout.boxes.map((box) => {
                      const props = {
                        picks: p.picks,
                        foodsById,
                        optionCounts: optionCounts[d] ?? {},
                        onCycle: (sectionId: string) => current && !lockedDay && lb.cycle(d, sectionId),
                        onLongPress: (sectionId: string) => current && !lockedDay && setPressed(sectionId),
                      }
                      return box.visual ? (
                        <BoxPicture
                          key={box.id}
                          box={{ ...box, visual: box.visual }}
                          {...props}
                          packed={lockedDay}
                          open={current && isOpen(box.id)}
                          closing={current && closingDay === d}
                          onToggleLid={() => toggleLid(box.id)}
                        />
                      ) : (
                        <BoxCard key={box.id} box={box} {...props} />
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>

      <div className="packed-area">
        {plan &&
          (past ? (
            packed && (
              <div className="packed-status">
                <span className="packed-label">
                  <span aria-hidden="true">✓</span> Packed
                </span>
              </div>
            )
          ) : packed ? (
            <div className="packed-status">
              <span className="packed-label" role="status">
                <span aria-hidden="true">✓</span> Packed
              </span>
              {unpackDay === date && (
                <button
                  type="button"
                  className="link-button unpack-button"
                  style={{ '--unpack-ms': `${UNPACK_MS}ms` } as React.CSSProperties}
                  onClick={unpack}
                >
                  <span aria-hidden="true">↺</span> Unpack
                </button>
              )}
            </div>
          ) : (
            <button type="button" className="sheet-action packed-button" onClick={packIt}>
              Packed!
            </button>
          ))}
      </div>
      <Confetti burst={confetti} />


      {pressedFood && (
        <Sheet title={pressedFood.name} onClose={closeSheet}>
          <button
            type="button"
            className="sheet-action"
            onClick={() => {
              lb.markOut(pressedFood.id, date)
              closeSheet()
            }}
          >
            We're out
          </button>
          <button type="button" className="sheet-action sheet-action--cancel" onClick={closeSheet}>
            Cancel
          </button>
        </Sheet>
      )}
    </main>
  )
}

/** "Yesterday", or "Earlier" for any day before that. */
function pastLabel(date: string, today: string): string {
  return date === addDays(today, -1) ? 'Yesterday' : 'Earlier'
}
