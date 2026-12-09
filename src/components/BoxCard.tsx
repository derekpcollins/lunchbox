import type { Box, Food, Picks } from '../domain/types'

interface Props {
  box: Box
  picks: Picks
  foodsById: Map<string, Food>
}

export function BoxCard({ box, picks, foodsById }: Props) {
  return (
    <section className="box" aria-labelledby={`box-${box.id}`}>
      <h2 className="box-title" id={`box-${box.id}`}>
        {box.name}
      </h2>
      {box.sections.map((section) => {
        const food = picks[section.id] ? foodsById.get(picks[section.id]!) : undefined
        return (
          <div className="section-row" key={section.id}>
            <span className="section-name">
              {section.name}
              <span className="section-hint">{section.hint}</span>
            </span>
            {food ? (
              <span className="section-food">{food.name}</span>
            ) : (
              <span className="section-food section-food--empty">Nothing left to suggest</span>
            )}
          </div>
        )
      })}
    </section>
  )
}
