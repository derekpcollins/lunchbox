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
  /** The day is packed: the lid is on and nothing can change. */
  packed?: boolean
  /** Lid lifted to look inside a packed box (read only). */
  open?: boolean
  /** Play the lid-closing animation (right after tapping Packed!). */
  closing?: boolean
  onToggleLid?: () => void
  /** This box's share of the height when the boxes must squeeze to fit (0–1). */
  heightShare?: number
}

/** A box drawn like the real one, with a compartment per section, and a lid once packed. */
export function BoxPicture({
  box,
  picks,
  foodsById,
  optionCounts,
  onCycle,
  onLongPress,
  packed = false,
  open = false,
  closing = false,
  onToggleLid,
  heightShare,
}: Props) {
  const { look, columns, rows, areas, aspect } = box.visual
  const grid = {
    gridTemplateColumns: columns,
    gridTemplateRows: rows,
    gridTemplateAreas: areas.map((r) => `"${r}"`).join(' '),
  }
  const lidClass = ['lid', `lid--${look}`, open && 'lid--open', closing && 'lid--closing'].filter(Boolean).join(' ')
  return (
    <section className="box-picture" aria-labelledby={`box-${box.id}`}>
      <h2 className="visually-hidden" id={`box-${box.id}`}>
        {box.name}
      </h2>
      <div className={`tray tray--${look}`}>
        <div className="tray-grid" style={{ ...grid, aspectRatio: String(aspect), '--share': heightShare } as React.CSSProperties} inert={packed && !open}>
          {box.sections.map((section) => (
            <Compartment
              key={section.id}
              section={section}
              food={picks[section.id] ? foodsById.get(picks[section.id]!) : undefined}
              canCycle={!packed && (optionCounts[section.id] ?? 0) > 1}
              readOnly={packed}
              onCycle={() => (packed ? onToggleLid?.() : onCycle(section.id))}
              onLongPress={() => !packed && onLongPress(section.id)}
            />
          ))}
        </div>
        {packed && (
          <button
            type="button"
            className={lidClass}
            onClick={onToggleLid}
            aria-label={`${box.name}, packed. Tap to look inside.`}
            aria-hidden={open}
            tabIndex={open ? -1 : 0}
          >
            {look === 'steel' && (
              <span className="lid-grid" style={grid}>
                {box.sections.map((section) => (
                  <span key={section.id} className="lid-panel" style={{ gridArea: section.id }} />
                ))}
              </span>
            )}
          </button>
        )}
      </div>
    </section>
  )
}
