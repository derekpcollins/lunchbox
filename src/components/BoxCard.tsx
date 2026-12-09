import type { Box, Food, Picks } from '../domain/types'

interface Props {
  box: Box
  picks: Picks
  foodsById: Map<string, Food>
  /** How many foods each section can cycle through. */
  optionCounts: Record<string, number>
  onCycle: (sectionId: string) => void
}

export function BoxCard({ box, picks, foodsById, optionCounts, onCycle }: Props) {
  return (
    <section className="box" aria-labelledby={`box-${box.id}`}>
      <h2 className="box-title" id={`box-${box.id}`}>
        {box.name}
      </h2>
      {box.sections.map((section) => {
        const food = picks[section.id] ? foodsById.get(picks[section.id]!) : undefined
        const canCycle = (optionCounts[section.id] ?? 0) > 1
        return (
          <button
            type="button"
            className="section-row"
            key={section.id}
            onClick={() => onCycle(section.id)}
            disabled={!canCycle}
            aria-label={`${section.name}: ${food ? food.name : 'nothing'}.${canCycle ? ' Tap for the next option.' : ''}`}
          >
            <span className="section-name">
              {section.name}
              <span className="section-hint">{section.hint}</span>
            </span>
            <span className={food ? 'section-food' : 'section-food section-food--empty'}>
              {food ? food.name : 'Nothing left to suggest'}
              {canCycle && (
                <span className="section-cycle" aria-hidden="true">
                  ↻
                </span>
              )}
            </span>
          </button>
        )
      })}
    </section>
  )
}
