/** A section of a box, e.g. "Top left" of the lunch box. */
export interface Section {
  id: string
  name: string
  /** Short description of what belongs here, e.g. "Crunchy". */
  hint: string
}

/**
 * How a box is drawn as a picture of the real thing: a CSS grid where each
 * section id is a named grid area.
 */
export interface BoxVisual {
  /** Which real box it looks like. */
  look: 'steel' | 'snack'
  /** grid-template-columns, e.g. "30fr 18fr 52fr". */
  columns: string
  /** grid-template-rows. */
  rows: string
  /** grid-template-areas, one string per row, using section ids. */
  areas: string[]
  /** Width divided by height. */
  aspect: number
}

export interface Box {
  id: string
  name: string
  sections: Section[]
  /** Optional picture layout. Boxes without one show as a list. */
  visual?: BoxVisual
}

/** The boxes and sections one kid gets packed. */
export interface Layout {
  id: string
  name: string
  boxes: Box[]
}

export interface Kid {
  id: string
  name: string
  layoutId: string
}

export interface Food {
  id: string
  name: string
  /** Sections this food can go in. */
  sectionIds: string[]
  /** Kids this food is for. Empty means every kid. */
  kidIds: string[]
  /** Most school days per Mon–Fri week this food can be packed, 1–5 (5 = every day). */
  weeklyLimit: number
  /** Picked first whenever it's eligible (e.g. fresh berries). */
  preferred: boolean
  inStock: boolean
  /**
   * Foods that must not be in the same day's lunch as this one. Kept
   * symmetric (both foods list each other). Missing in older saved data.
   */
  avoidWith?: string[]
}

/** Section id -> food id, or null when nothing valid was left. */
export type Picks = Record<string, string | null>

/** One kid's lunch for one school day. */
export interface DayPlan {
  /** Local calendar date, YYYY-MM-DD. */
  date: string
  kidId: string
  picks: Picks
  /** Marked "Packed!": the picks are final and nothing re-picks them. */
  packed?: boolean
}
