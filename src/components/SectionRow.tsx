import type { Food, Section } from '../domain/types'
import { useLongPress } from './useLongPress'

interface Props {
  section: Section
  food: Food | undefined
  canCycle: boolean
  onCycle: () => void
  onLongPress: () => void
}

export function SectionRow({ section, food, canCycle, onCycle, onLongPress }: Props) {
  const press = useLongPress(
    () => canCycle && onCycle(),
    () => food && onLongPress(),
  )
  return (
    <button
      type="button"
      className="section-row"
      aria-disabled={!canCycle}
      aria-label={`${section.name}: ${food ? food.name : 'nothing'}.${canCycle ? ' Tap for the next option.' : ''}${food ? ' Press and hold if you are out.' : ''}`}
      {...press}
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
}
