import { sameWeek } from './dates.js'
import type { DayPlan, Food, Layout, Picks, Section } from './types.js'

/** Weekly limit for a new food. */
export const DEFAULT_WEEKLY_LIMIT = 3

/** Returns a number in [0, 1). Injected so tests can be repeatable. */
export type Rng = () => number

/** Small seeded generator (mulberry32) for repeatable shuffles in tests. */
export function seededRng(seed: number): Rng {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function shuffle<T>(items: T[], rng: Rng): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** True if the two foods must not be in the same day's lunch. */
export function clashes(a: Food, b: Food): boolean {
  return (a.avoidWith ?? []).includes(b.id) || (b.avoidWith ?? []).includes(a.id)
}

/** True if `food` repeats or clashes with any of the foods already in the day. */
function conflictsWithDay(food: Food, used: Set<string>, byId: Map<string, Food>): boolean {
  if (used.has(food.id)) return true
  for (const id of used) {
    const other = byId.get(id)
    if (other && clashes(food, other)) return true
  }
  return false
}

export function layoutSections(layout: Layout): Section[] {
  return layout.boxes.flatMap((box) => box.sections)
}

/**
 * How many times each food was used for this kid on earlier school days in the
 * same Mon–Fri week. Only days before `date` count, so later days never limit
 * earlier ones and re-planning a day doesn't count against itself.
 */
export function weeklyCounts(history: DayPlan[], kidId: string, date: string): Map<string, number> {
  const counts = new Map<string, number>()
  for (const plan of history) {
    if (plan.kidId !== kidId || plan.date >= date || !sameWeek(plan.date, date)) continue
    for (const foodId of Object.values(plan.picks)) {
      if (foodId) counts.set(foodId, (counts.get(foodId) ?? 0) + 1)
    }
  }
  return counts
}

export interface DayContext {
  foods: Food[]
  kidId: string
  /** Output of weeklyCounts for the day being planned. */
  counts: Map<string, number>
}

/** Foods allowed in a section before considering what else is in today's box. */
export function candidatesFor(section: Section, ctx: DayContext): Food[] {
  return ctx.foods.filter(
    (food) =>
      food.inStock &&
      food.sectionIds.includes(section.id) &&
      (food.kidIds.length === 0 || food.kidIds.includes(ctx.kidId)) &&
      (ctx.counts.get(food.id) ?? 0) < food.weeklyLimit,
  )
}

/** Preferred foods first (shuffled among themselves), then the rest shuffled. */
function ordered(foods: Food[], rng: Rng): Food[] {
  return [...shuffle(foods.filter((f) => f.preferred), rng), ...shuffle(foods.filter((f) => !f.preferred), rng)]
}

export interface SuggestInput {
  layout: Layout
  foods: Food[]
  history: DayPlan[]
  kidId: string
  date: string
  rng?: Rng
  /** Sections whose current pick should be kept as-is (e.g. after a swap). */
  keep?: Picks
}

/**
 * Suggests one food per section for a day, following every rule:
 * one food per section, only tagged sections, in stock, no repeats within the
 * day, no two foods that shouldn't be paired, no more days per week than the food's weekly limit, and preferred
 * foods first. Tries hardest-to-fill sections first and backtracks, so it only
 * leaves a section empty (null) when no full valid lunch exists.
 */
export function suggestDay(input: SuggestInput): Picks {
  const rng = input.rng ?? Math.random
  const sections = layoutSections(input.layout)
  const ctx: DayContext = {
    foods: input.foods,
    kidId: input.kidId,
    counts: weeklyCounts(input.history, input.kidId, input.date),
  }

  const byId = new Map(input.foods.map((f) => [f.id, f]))
  const picks: Picks = {}
  const used = new Set<string>()
  for (const [sectionId, foodId] of Object.entries(input.keep ?? {})) {
    if (!sections.some((s) => s.id === sectionId)) continue
    picks[sectionId] = foodId
    if (foodId) used.add(foodId)
  }

  const open = sections
    .filter((s) => !(s.id in picks))
    .map((section) => ({ section, options: ordered(candidatesFor(section, ctx), rng) }))
    .sort((a, b) => a.options.length - b.options.length)

  // Depth-first search; small inputs, so this is instant.
  function fill(i: number): boolean {
    if (i === open.length) return true
    const { section, options } = open[i]
    for (const food of options) {
      if (conflictsWithDay(food, used, byId)) continue
      used.add(food.id)
      picks[section.id] = food.id
      if (fill(i + 1)) return true
      used.delete(food.id)
      delete picks[section.id]
    }
    return false
  }

  if (!fill(0)) {
    // No complete lunch exists: fill greedily and leave the impossible sections empty.
    for (const { section, options } of open) {
      const food = options.find((f) => !conflictsWithDay(f, used, byId))
      picks[section.id] = food ? food.id : null
      if (food) used.add(food.id)
    }
  }
  return picks
}

/** Display/cycle order: preferred first, then A to Z. */
function byPreference(a: Food, b: Food): number {
  return Number(b.preferred) - Number(a.preferred) || a.name.localeCompare(b.name)
}

/**
 * Every food that could fill a section given the rest of the day, in a fixed
 * order (preferred first, then A to Z). Includes the current pick even if it
 * no longer qualifies, so cycling always comes back around to it.
 */
export function sectionOptions(
  input: { layout: Layout; foods: Food[]; history: DayPlan[]; kidId: string; date: string; picks: Picks },
  sectionId: string,
): Food[] {
  const section = layoutSections(input.layout).find((s) => s.id === sectionId)
  if (!section) return []
  const ctx: DayContext = {
    foods: input.foods,
    kidId: input.kidId,
    counts: weeklyCounts(input.history, input.kidId, input.date),
  }
  const usedElsewhere = new Set(
    Object.entries(input.picks)
      .filter(([id, foodId]) => id !== sectionId && foodId)
      .map(([, foodId]) => foodId as string),
  )
  const byId = new Map(input.foods.map((f) => [f.id, f]))
  const options = candidatesFor(section, ctx).filter((food) => !conflictsWithDay(food, usedElsewhere, byId))
  const current = input.foods.find((f) => f.id === input.picks[sectionId])
  if (current && !options.includes(current)) options.push(current)
  return options.sort(byPreference)
}

/** The food after the current pick in the section's cycle, wrapping around. */
export function nextFood(
  input: { layout: Layout; foods: Food[]; history: DayPlan[]; kidId: string; date: string; picks: Picks },
  sectionId: string,
): string | null {
  const options = sectionOptions(input, sectionId)
  if (options.length === 0) return null
  const i = options.findIndex((f) => f.id === input.picks[sectionId])
  return options[(i + 1) % options.length].id
}
