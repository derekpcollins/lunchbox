import { useCallback, useEffect, useMemo, useState } from 'react'
import { findPlan, outOfStock } from '../app/state'
import type { Lunchbox } from '../app/useLunchbox'
import { BoxCard } from '../components/BoxCard'
import { AccountButton } from '../components/AccountButton'
import { BoxPicture } from '../components/BoxPicture'
import { RestockList } from '../components/RestockList'
import { Sheet } from '../components/Sheet'
import { dayLabel, longDate } from '../domain/dates'
import { layoutSections, sectionOptions } from '../domain/rules'

export function LunchScreen({ lb, onFamily }: { lb: Lunchbox; onFamily: () => void }) {
  const [selected, setSelected] = useState(0)
  const [pressed, setPressed] = useState<string | null>(null)
  const date = lb.days[selected]
  const plan = lb.data ? findPlan(lb.data, lb.kidId, date) : undefined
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
    if (loaded) ensure(date)
  }, [loaded, date, ensure])

  return (
    <main>
      <header className="app-header">
        <AccountButton state={lb.sync.state} onOpen={onFamily} />
        <h1 className="app-date">{longDate(date)}</h1>
        <div className="day-tabs" role="tablist" aria-label="Day">
          {lb.days.map((d, i) => (
            <button key={d} role="tab" className="day-tab" aria-selected={i === selected} onClick={() => setSelected(i)}>
              {dayLabel(d, lb.today)}
            </button>
          ))}
        </div>
      </header>

      {!plan ? (
        <p className="loading">Packing ideas…</p>
      ) : (
        <div className="boxes">
          {lb.layout.boxes.map((box) => {
            const props = {
              picks: plan.picks,
              foodsById,
              optionCounts,
              onCycle: (sectionId: string) => lb.cycle(date, sectionId),
              onLongPress: setPressed,
            }
            return box.visual ? (
              <BoxPicture key={box.id} box={{ ...box, visual: box.visual }} {...props} />
            ) : (
              <BoxCard key={box.id} box={box} {...props} />
            )
          })}
        </div>
      )}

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
