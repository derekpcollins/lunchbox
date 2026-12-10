import type { Food, Section } from '../domain/types'
import { useLongPress } from './useLongPress'

interface Props {
  section: Section
  food: Food | undefined
  canCycle: boolean
  /** Packed: shows what's inside; a tap closes the lid instead of cycling. */
  readOnly?: boolean
  onCycle: () => void
  onLongPress: () => void
}

/** One compartment of a box picture. Tap for the next food, hold if you're out. */
export function Compartment({ section, food, canCycle, readOnly = false, onCycle, onLongPress }: Props) {
  const press = useLongPress(
    () => (readOnly || canCycle) && onCycle(),
    () => food && onLongPress(),
  )
  return (
    <button
      type="button"
      className="compartment"
      style={{ gridArea: section.id }}
      aria-disabled={!canCycle && !readOnly}
      aria-label={
        readOnly
          ? `${section.name}: ${food ? food.name : 'nothing'}. View only. Tap to close the lid.`
          : `${section.name}: ${food ? food.name : 'nothing'}.${canCycle ? ' Tap for the next option.' : ''}${food ? ' Press and hold if you are out.' : ''}`
      }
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
