import type { Food, Section } from '../domain/types'
import { useLongPress } from './useLongPress'

interface Props {
  section: Section
  food: Food | undefined
  canCycle: boolean
  onCycle: () => void
  onLongPress: () => void
}

/** One compartment of a box picture. Tap for the next food, hold if you're out. */
export function Compartment({ section, food, canCycle, onCycle, onLongPress }: Props) {
  const press = useLongPress(
    () => canCycle && onCycle(),
    () => food && onLongPress(),
  )
  return (
    <button
      type="button"
      className="compartment"
      style={{ gridArea: section.id }}
      aria-disabled={!canCycle}
      aria-label={`${section.name}: ${food ? food.name : 'nothing'}.${canCycle ? ' Tap for the next option.' : ''}${food ? ' Press and hold if you are out.' : ''}`}
      {...press}
    >
      <span className={food ? 'compartment-food' : 'compartment-food compartment-food--empty'}>
        {food ? food.name : 'Nothing left'}
      </span>
      {canCycle && (
        <span className="compartment-cycle" aria-hidden="true">
          ↻
        </span>
      )}
    </button>
  )
}
