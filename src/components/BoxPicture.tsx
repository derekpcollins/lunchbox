import type { Box, BoxVisual, Food, Picks } from '../domain/types'
import { Compartment } from './Compartment'

interface Props {
  box: Box & { visual: BoxVisual }
  picks: Picks
  foodsById: Map<string, Food>
  /** How many foods each section can cycle through. */
  optionCounts: Record<string, number>
  onCycle: (sectionId: string) => void
  onLongPress: (sectionId: string) => void
}

/** A box drawn like the real one, with a compartment per section. */
export function BoxPicture({ box, picks, foodsById, optionCounts, onCycle, onLongPress }: Props) {
  const { look, columns, rows, areas, aspect } = box.visual
  return (
    <section className="box-picture" aria-labelledby={`box-${box.id}`}>
      <h2 className="visually-hidden" id={`box-${box.id}`}>
        {box.name}
      </h2>
      <div className={`tray tray--${look}`}>
        <div
          className="tray-grid"
          style={{
            gridTemplateColumns: columns,
            gridTemplateRows: rows,
            gridTemplateAreas: areas.map((r) => `"${r}"`).join(' '),
            aspectRatio: String(aspect),
          }}
        >
          {box.sections.map((section) => (
            <Compartment
              key={section.id}
              section={section}
              food={picks[section.id] ? foodsById.get(picks[section.id]!) : undefined}
              canCycle={(optionCounts[section.id] ?? 0) > 1}
              onCycle={() => onCycle(section.id)}
              onLongPress={() => onLongPress(section.id)}
            />
          ))}
        </div>
      </div>
    </section>
  )
}
