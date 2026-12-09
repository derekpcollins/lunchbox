import { useEffect, useMemo, useState } from 'react'
import './App.css'
import { findPlan } from './app/state'
import { useLunchbox } from './app/useLunchbox'
import { BoxCard } from './components/BoxCard'
import { dayLabel, longDate } from './domain/dates'
import { layoutSections, sectionOptions } from './domain/rules'

function App() {
  const lb = useLunchbox()
  const [selected, setSelected] = useState(0)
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

  const { loaded, ensure } = lb
  useEffect(() => {
    if (loaded) ensure(date)
  }, [loaded, date, ensure])

  return (
    <main>
      <header className="app-header">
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
          {lb.layout.boxes.map((box) => (
            <BoxCard
              key={box.id}
              box={box}
              picks={plan.picks}
              foodsById={foodsById}
              optionCounts={optionCounts}
              onCycle={(sectionId) => lb.cycle(date, sectionId)}
            />
          ))}
        </div>
      )}
    </main>
  )
}

export default App
