import type { Box, Food, Picks } from '../domain/types'
import { SectionRow } from './SectionRow'

interface Props {
  box: Box
  picks: Picks
  foodsById: Map<string, Food>
  /** How many foods each section can cycle through. */
  optionCounts: Record<string, number>
  onCycle: (sectionId: string) => void
  onLongPress: (sectionId: string) => void
}

export function BoxCard({ box, picks, foodsById, optionCounts, onCycle, onLongPress }: Props) {
  return (
    <section className="box" aria-labelledby={`box-${box.id}`}>
      <h2 className="box-title" id={`box-${box.id}`}>
        {box.name}
      </h2>
      {box.sections.map((section) => (
        <SectionRow
          key={section.id}
          section={section}
          food={picks[section.id] ? foodsById.get(picks[section.id]!) : undefined}
          canCycle={(optionCounts[section.id] ?? 0) > 1}
          onCycle={() => onCycle(section.id)}
          onLongPress={() => onLongPress(section.id)}
        />
      ))}
    </section>
  )
}
