import { addDays, nextSchoolDay, schoolDayOnOrAfter, weekStart } from '../domain/dates'
import { candidatesFor, layoutSections, suggestDay, weeklyCounts, type Rng } from '../domain/rules'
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

function suggest(data: AppData, ctx: PlanContext, date: string): DayPlan {
  const picks = suggestDay({ layout: ctx.layout, foods: data.foods, history: data.plans, kidId: ctx.kidId, date, rng: ctx.rng })
  return { date, kidId: ctx.kidId, picks, packed: false }
}

/** Picks in an unpacked plan that still follow every rule, given what's packed now. */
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
 * stays put across reloads), and for an unpacked day re-picks only the
 * sections that broke a rule since it was made (e.g. another day got packed).
 * Packed days are never changed.
 */
export function ensurePlan(data: AppData, ctx: PlanContext, date: string): AppData {
  const existing = findPlan(data, ctx.kidId, date)
  if (!existing) return { ...data, plans: upsert(data.plans, suggest(data, ctx, date)) }
  if (existing.packed) return data
  const keep = stillValid(data, ctx, existing)
  const complete = layoutSections(ctx.layout).every((s) => keep[s.id] !== undefined)
  if (complete) return data
  const picks = suggestDay({ layout: ctx.layout, foods: data.foods, history: data.plans, kidId: ctx.kidId, date, rng: ctx.rng, keep })
  return { ...data, plans: upsert(data.plans, { ...existing, picks }) }
}

/** Replaces the day's suggestion with a fresh one. Packed days are left alone. */
export function shufflePlan(data: AppData, ctx: PlanContext, date: string): AppData {
  if (findPlan(data, ctx.kidId, date)?.packed) return data
  return { ...data, plans: upsert(data.plans, suggest(data, ctx, date)) }
}

export function setPacked(data: AppData, kidId: string, date: string, packed: boolean): AppData {
  const plan = findPlan(data, kidId, date)
  if (!plan) return data
  return { ...data, plans: upsert(data.plans, { ...plan, packed }) }
}

/** Drops plans older than 8 weeks; the weekly limit only needs the current week. */
export function prunePlans(data: AppData, today: string): AppData {
  const cutoff = addDays(weekStart(today), -56)
  const plans = data.plans.filter((p) => p.date >= cutoff)
  return plans.length === data.plans.length ? data : { ...data, plans }
}
