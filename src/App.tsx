import { useEffect, useMemo, useState } from 'react'
import './App.css'
import { findPlan } from './app/state'
import { useLunchbox } from './app/useLunchbox'
import { APP_NAME } from './appInfo'
import { BoxCard } from './components/BoxCard'
import { dayLabel, longDate } from './domain/dates'

function App() {
  const lb = useLunchbox()
  const [selected, setSelected] = useState(0)
  const date = lb.days[selected]
  const plan = lb.data ? findPlan(lb.data, lb.kidId, date) : undefined
  const foodsById = useMemo(() => new Map((lb.data?.foods ?? []).map((f) => [f.id, f])), [lb.data?.foods])

  const { loaded, ensure } = lb
  useEffect(() => {
    if (loaded) ensure(date)
  }, [loaded, date, ensure])

  return (
    <main>
      <header className="app-header">
        <h1 className="app-title">{APP_NAME}</h1>
        <span className="app-date">{longDate(date)}</span>
      </header>

      <div className="day-tabs" role="tablist" aria-label="Day">
        {lb.days.map((d, i) => (
          <button key={d} role="tab" className="day-tab" aria-selected={i === selected} onClick={() => setSelected(i)}>
            {dayLabel(d, lb.today)}
          </button>
        ))}
      </div>

      {!plan ? (
        <p className="loading">Packing ideas…</p>
      ) : (
        <>
          {plan.packed && <div className="packed-banner">Packed. This lunch counts toward the week.</div>}
          <div className="boxes">
            {lb.layout.boxes.map((box) => (
              <BoxCard key={box.id} box={box} picks={plan.picks} foodsById={foodsById} />
            ))}
          </div>
          <div className="actions">
            <button className="button button--secondary" onClick={() => lb.shuffle(date)} disabled={plan.packed}>
              Shuffle
            </button>
            {plan.packed ? (
              <button className="button button--secondary" onClick={() => lb.pack(date, false)}>
                Unpack
              </button>
            ) : (
              <button className="button button--primary" onClick={() => lb.pack(date, true)}>
                Pack it
              </button>
            )}
          </div>
        </>
      )}
    </main>
  )
}

export default App
