import { useState } from 'react'
import { foodErrors, newFoodId } from '../app/state'
import type { Food, Layout } from '../domain/types'

interface Props {
  food: Food
  isNew: boolean
  layout: Layout
  allFoods: Food[]
  onSave: (food: Food) => void
  onDelete: (foodId: string) => void
  onCancel: () => void
}

export function FoodEditor({ food, isNew, layout, allFoods, onSave, onDelete, onCancel }: Props) {
  const [draft, setDraft] = useState<Food>(food)
  const [tried, setTried] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  // Start open only if the food already has pairings; after that the user controls it.
  const [avoidOpenInitially] = useState((food.avoidWith ?? []).length > 0)
  const errors = foodErrors(draft, allFoods)
  const set = (patch: Partial<Food>) => setDraft((d) => ({ ...d, ...patch }))

  const avoid = draft.avoidWith ?? []
  const otherFoods = allFoods.filter((f) => f.id !== draft.id).sort((a, b) => a.name.localeCompare(b.name))
  const avoidNames = otherFoods.filter((f) => avoid.includes(f.id)).map((f) => f.name)
  const toggleAvoid = (id: string) =>
    set({ avoidWith: avoid.includes(id) ? avoid.filter((a) => a !== id) : [...avoid, id] })

  const toggleSection = (id: string) =>
    set({ sectionIds: draft.sectionIds.includes(id) ? draft.sectionIds.filter((s) => s !== id) : [...draft.sectionIds, id] })

  const save = () => {
    setTried(true)
    if (errors.length) return
    onSave(isNew ? { ...draft, id: newFoodId(draft.name, allFoods) } : draft)
  }

  return (
    <main>
      <header className="app-header screen-header">
        <button type="button" className="header-action header-action--left" onClick={onCancel}>
          Cancel
        </button>
        <h1 className="app-date">{isNew ? 'New food' : 'Edit food'}</h1>
      </header>


      <div className="box form">
        <label className="field">
          <span className="field-label">Name</span>
          <input
            className="text-input"
            value={draft.name}
            onChange={(e) => set({ name: e.target.value })}
            placeholder="e.g. Cheese stick"
            autoFocus={isNew}
            enterKeyHint="done"
          />
        </label>

        <fieldset className="field">
          <legend className="field-label">Sections</legend>
          {layout.boxes.map((box) => (
            <div key={box.id} className="check-group">
              <span className="check-group-title">{box.name}</span>
              {box.sections.map((s) => (
                <label key={s.id} className="check">
                  <input type="checkbox" checked={draft.sectionIds.includes(s.id)} onChange={() => toggleSection(s.id)} />
                  <span>
                    {s.name} <span className="check-hint">{s.hint}</span>
                  </span>
                </label>
              ))}
            </div>
          ))}
        </fieldset>

        <fieldset className="field">
          <legend className="field-label">Days per week, at most</legend>
          <div className="segmented" role="radiogroup">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={draft.weeklyLimit === n}
                className="segment"
                onClick={() => set({ weeklyLimit: n })}
              >
                {n}
              </button>
            ))}
          </div>
          <span className="field-help">5 means it can go in every day.</span>
        </fieldset>

        <details className="field disclosure" open={avoidOpenInitially}>
          <summary className="field-label">
            Not on the same day as
            <span className="field-help">{avoidNames.length ? avoidNames.join(', ') : 'No limits'}</span>
          </summary>
          <div className="check-group">
            {otherFoods.map((f) => (
              <label key={f.id} className="check">
                <input type="checkbox" checked={avoid.includes(f.id)} onChange={() => toggleAvoid(f.id)} />
                <span>{f.name}</span>
              </label>
            ))}
          </div>
        </details>

        <label className="toggle">
          <span>
            Preferred
            <span className="field-help">Picked first whenever it's in stock and under its limit.</span>
          </span>
          <input type="checkbox" role="switch" checked={draft.preferred} onChange={(e) => set({ preferred: e.target.checked })} />
        </label>

        <label className="toggle">
          <span>In stock</span>
          <input type="checkbox" role="switch" checked={draft.inStock} onChange={(e) => set({ inStock: e.target.checked })} />
        </label>
      </div>

      {tried && errors.length > 0 && (
        <div className="form-errors" role="alert">
          {errors.map((e) => (
            <p key={e}>{e}</p>
          ))}
        </div>
      )}
      <button type="button" className="sheet-action big-action" onClick={save}>
        Save
      </button>

      {!isNew &&
        (confirmDelete ? (
          <div className="box danger-zone">
            <p>Delete {food.name}? This can't be undone.</p>
            <div className="danger-actions">
              <button type="button" className="sheet-action sheet-action--cancel" onClick={() => setConfirmDelete(false)}>
                Keep it
              </button>
              <button type="button" className="sheet-action sheet-action--danger" onClick={() => onDelete(food.id)}>
                Delete
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="link-button link-button--danger" onClick={() => setConfirmDelete(true)}>
            Delete this food
          </button>
        ))}
    </main>
  )
}
