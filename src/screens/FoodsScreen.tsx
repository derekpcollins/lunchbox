import { useState } from 'react'
import type { Lunchbox } from '../app/useLunchbox'
import { DEFAULT_WEEKLY_LIMIT, layoutSections } from '../domain/rules'
import type { Food } from '../domain/types'
import { FoodEditor } from './FoodEditor'

export function FoodsScreen({ lb }: { lb: Lunchbox }) {
  const [editing, setEditing] = useState<Food | null>(null)
  const [isNew, setIsNew] = useState(false)
  if (!lb.data) return <main className="loading">Loading…</main>

  const sectionNames = new Map(
    lb.layout.boxes.flatMap((box) => box.sections.map((s) => [s.id, `${box.name.replace(' box', '')}: ${s.name}`] as const)),
  )
  const foods = [...lb.data.foods].sort((a, b) => a.name.localeCompare(b.name))

  if (editing) {
    return (
      <FoodEditor
        food={editing}
        isNew={isNew}
        layout={lb.layout}
        allFoods={lb.data.foods}
        onSave={(food) => {
          lb.upsertFood(food)
          setEditing(null)
        }}
        onDelete={(id) => {
          lb.removeFood(id)
          setEditing(null)
        }}
        onCancel={() => setEditing(null)}
      />
    )
  }

  const startNew = () => {
    setIsNew(true)
    setEditing({
      id: '',
      name: '',
      sectionIds: [],
      kidIds: [],
      weeklyLimit: DEFAULT_WEEKLY_LIMIT,
      preferred: false,
      inStock: true,
    })
  }

  return (
    <main>
      <header className="app-header screen-header">
        <h1 className="app-date">Foods</h1>
        <button type="button" className="header-action" onClick={startNew}>
          Add food
        </button>
      </header>
      <p className="screen-note">
        {foods.length} foods across {layoutSections(lb.layout).length} sections. Tap one to edit it.
      </p>
      <ul className="box food-list">
        {foods.map((food) => (
          <li key={food.id}>
            <button
              type="button"
              className="food-row"
              onClick={() => {
                setIsNew(false)
                setEditing(food)
              }}
            >
              <span className="food-row-main">
                <span className="food-row-name">
                  {food.name}
                  {!food.inStock && <span className="tag tag--out">Out</span>}
                  {food.preferred && <span className="tag">Preferred</span>}
                </span>
                <span className="food-row-meta">
                  {food.sectionIds.map((id) => sectionNames.get(id) ?? id).join(' · ')}
                </span>
              </span>
              <span className="food-row-limit" aria-label={`Up to ${food.weeklyLimit} days a week`}>
                {food.weeklyLimit}×/wk
              </span>
              <span className="food-row-chevron" aria-hidden="true">
                ›
              </span>
            </button>
          </li>
        ))}
      </ul>
    </main>
  )
}
