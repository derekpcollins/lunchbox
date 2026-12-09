import { addDays, nextSchoolDay, schoolDayOnOrAfter, weekStart } from '../domain/dates'
import { candidatesFor, layoutSections, nextFood, suggestDay, weeklyCounts, type Rng } from '../domain/rules'
import type { DayPlan, Food, Layout, Picks } from '../domain/types'

export interface AppData {
  foods: Food[]
  plans: DayPlan[]
}

export interface PlanContext {
  layout: Layout
  kidId: string
  rng?: Rng
}

/** The two days the app offers: the current (or next) school day and the one after. */
export function plannableDays(today: string): [string, string] {
  const first = schoolDayOnOrAfter(today)
  return [first, nextSchoolDay(first)]
}

export function findPlan(data: AppData, kidId: string, date: string): DayPlan | undefined {
  return data.plans.find((p) => p.kidId === kidId && p.date === date)
}

function upsert(plans: DayPlan[], plan: DayPlan): DayPlan[] {
  const rest = plans.filter((p) => !(p.kidId === plan.kidId && p.date === plan.date))
  return [...rest, plan].sort((a, b) => a.date.localeCompare(b.date))
}

/** Picks in a plan that still follow every rule, given the earlier days of the week. */
function stillValid(data: AppData, ctx: PlanContext, plan: DayPlan): Picks {
  const counts = weeklyCounts(data.plans, ctx.kidId, plan.date)
  const valid: Picks = {}
  const used = new Set<string>()
  for (const section of layoutSections(ctx.layout)) {
    const foodId = plan.picks[section.id]
    if (!foodId || used.has(foodId)) continue
    if (candidatesFor(section, { foods: data.foods, kidId: ctx.kidId, counts }).some((f) => f.id === foodId)) {
      valid[section.id] = foodId
      used.add(foodId)
    }
  }
  return valid
}

/**
 * Makes sure the day has a valid suggestion: creates one if missing (so it
 * stays put across reloads), otherwise re-picks only the sections that broke
 * a rule since it was made (e.g. an earlier day was changed).
 */
export function ensurePlan(data: AppData, ctx: PlanContext, date: string): AppData {
  const existing = findPlan(data, ctx.kidId, date)
  if (existing) {
    const keep = stillValid(data, ctx, existing)
    if (layoutSections(ctx.layout).every((s) => keep[s.id] !== undefined)) return data
    const picks = suggestDay({ layout: ctx.layout, foods: data.foods, history: data.plans, kidId: ctx.kidId, date, rng: ctx.rng, keep })
    return { ...data, plans: upsert(data.plans, { ...existing, picks }) }
  }
  const picks = suggestDay({ layout: ctx.layout, foods: data.foods, history: data.plans, kidId: ctx.kidId, date, rng: ctx.rng })
  return { ...data, plans: upsert(data.plans, { date, kidId: ctx.kidId, picks }) }
}

/** Moves one section to its next valid food, wrapping back to the original. */
export function cycleFood(data: AppData, ctx: PlanContext, date: string, sectionId: string): AppData {
  const plan = findPlan(data, ctx.kidId, date)
  if (!plan) return data
  const next = nextFood({ layout: ctx.layout, foods: data.foods, history: data.plans, kidId: ctx.kidId, date, picks: plan.picks }, sectionId)
  if (!next || next === plan.picks[sectionId]) return data
  return { ...data, plans: upsert(data.plans, { ...plan, picks: { ...plan.picks, [sectionId]: next } }) }
}

/**
 * Marks a food in or out of stock. Marking it out re-picks that food's
 * section on `date` right away; other days are re-checked when opened.
 */
export function setInStock(data: AppData, ctx: PlanContext, foodId: string, inStock: boolean, date?: string): AppData {
  const food = data.foods.find((f) => f.id === foodId)
  if (!food || food.inStock === inStock) return data
  const next = { ...data, foods: data.foods.map((f) => (f.id === foodId ? { ...f, inStock } : f)) }
  return date && !inStock ? ensurePlan(next, ctx, date) : next
}

/** Foods marked out, A to Z. */
export function outOfStock(data: AppData): Food[] {
  return data.foods.filter((f) => !f.inStock).sort((a, b) => a.name.localeCompare(b.name))
}

/** Drops plans older than 8 weeks; the weekly limit only needs the current week. */
export function prunePlans(data: AppData, today: string): AppData {
  const cutoff = addDays(weekStart(today), -56)
  const plans = data.plans.filter((p) => p.date >= cutoff)
  return plans.length === data.plans.length ? data : { ...data, plans }
}
