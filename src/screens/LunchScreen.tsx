import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { browsableDays, findPlan, outOfStock } from '../app/state'
import type { Lunchbox } from '../app/useLunchbox'
import { BoxCard } from '../components/BoxCard'
import { AccountButton } from '../components/AccountButton'
import { BoxPicture } from '../components/BoxPicture'
import { Confetti } from '../components/Confetti'
import { RestockList } from '../components/RestockList'
import { useSwipe } from '../components/useSwipe'
import { Sheet } from '../components/Sheet'
import { addDays, dayLabel, longDate } from '../domain/dates'
import { layoutSections, sectionOptions } from '../domain/rules'

/** How long Unpack shows after tapping Packed!; after that the day is final. */
const UNPACK_MS = 10_000

export function LunchScreen({ lb, onFamily }: { lb: Lunchbox; onFamily: () => void }) {
  /** The day being shown; null means the first plannable day ("Today"). */
  const [picked, setPicked] = useState<string | null>(null)
  /** Which way the last move went, for the slide-in. */
  const [slide, setSlide] = useState<'next' | 'prev' | null>(null)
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
  const days = useMemo(() => browsableDays(lb.data, lb.kidId, lb.today), [lb.data, lb.kidId, lb.today])
  const home = lb.days[0]
  const date = picked && days.includes(picked) ? picked : home
  const index = days.indexOf(date)
  /** Earlier days are view only, like a packed day. */
  const past = date < home
  const plan = lb.data ? findPlan(lb.data, lb.kidId, date) : undefined
  const packed = Boolean(plan?.packed)
  const locked = packed || past

  const goTo = (i: number) => {
    const next = days[i]
    if (!next || next === date) return
    setSlide(i > index ? 'next' : 'prev')
    setPicked(next)
    setPressed(null)
  }
  const swipe = useSwipe(
    () => goTo(index - 1),
    () => goTo(index + 1),
  )
  const foodsById = useMemo(() => new Map((lb.data?.foods ?? []).map((f) => [f.id, f])), [lb.data?.foods])

  const optionCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    if (!lb.data || !plan) return counts
    const input = { layout: lb.layout, foods: lb.data.foods, history: lb.data.plans, kidId: lb.kidId, date, picks: plan.picks }
    for (const s of layoutSections(lb.layout)) counts[s.id] = sectionOptions(input, s.id).length
    return counts
  }, [lb.data, lb.layout, lb.kidId, date, plan])

  const pressedFood = pressed && plan?.picks[pressed] ? foodsById.get(plan.picks[pressed]!) : undefined
  const closeSheet = useCallback(() => setPressed(null), [])

  const { loaded, ensure } = lb
  useEffect(() => {
    if (loaded && !past) ensure(date)
  }, [loaded, past, date, ensure])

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
    <main>
      <header className="app-header">
        <AccountButton state={lb.sync.state} onOpen={onFamily} />
        {date !== home && (
          <button type="button" className="today-button" onClick={() => goTo(days.indexOf(home))}>
            {dayLabel(home, lb.today)}
          </button>
        )}
        <h1 className="app-date app-date--paged" aria-live="polite">
          {longDate(date)}
        </h1>
        <div className="day-nav">
          <button
            type="button"
            className="day-arrow"
            aria-label="Previous day"
            disabled={index <= 0}
            onClick={() => goTo(index - 1)}
          >
            ‹
          </button>
          <p className="day-label">{past ? pastLabel(date, lb.today) : dayLabel(date, lb.today)}</p>
          <button
            type="button"
            className="day-arrow"
            aria-label="Next day"
            disabled={index >= days.length - 1}
            onClick={() => goTo(index + 1)}
          >
            ›
          </button>
        </div>
      </header>

      <div className="day-swipe" {...swipe}>
      {!plan ? (
        <p className="loading">Packing ideas…</p>
      ) : (
        <div key={date} className={slide ? `boxes slide-${slide}` : 'boxes'}>
          {lb.layout.boxes.map((box) => {
            const props = {
              picks: plan.picks,
              foodsById,
              optionCounts,
              onCycle: (sectionId: string) => !locked && lb.cycle(date, sectionId),
              onLongPress: (sectionId: string) => !locked && setPressed(sectionId),
            }
            return box.visual ? (
              <BoxPicture
                key={box.id}
                box={{ ...box, visual: box.visual }}
                {...props}
                packed={locked}
                open={isOpen(box.id)}
                closing={closingDay === date}
                onToggleLid={() => toggleLid(box.id)}
              />
            ) : (
              <BoxCard key={box.id} box={box} {...props} />
            )
          })}
        </div>
      )}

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

      {lb.data && <RestockList foods={outOfStock(lb.data)} onRestock={lb.restock} />}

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
