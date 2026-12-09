import { addDays, nextSchoolDay, schoolDayOnOrAfter, weekStart } from '../domain/dates'
import { candidatesFor, layoutSections, nextFood, suggestDay, weeklyCounts, type Rng } from '../domain/rules'
import { SEED_ADDITIONS, SEED_FOODS, SEED_VERSION } from '../domain/seed'
import type { DayPlan, Food, Layout, Picks } from '../domain/types'

export interface AppData {
  foods: Food[]
  plans: DayPlan[]
  /** Which SEED_ADDITIONS this device already has. Missing means 1. */
  seedVersion?: number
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

/** A brand-new device's data. */
export function freshData(): AppData {
  return { foods: SEED_FOODS, plans: [], seedVersion: SEED_VERSION }
}

/** Adds seed foods introduced since this device's data was saved, once. */
export function migrateSeed(data: AppData): AppData {
  const from = data.seedVersion ?? 1
  if (from >= SEED_VERSION) return data
  const have = new Set(data.foods.map((f) => f.id))
  const added: Food[] = []
  for (let v = from + 1; v <= SEED_VERSION; v++) {
    for (const id of SEED_ADDITIONS[v] ?? []) {
      const food = SEED_FOODS.find((f) => f.id === id)
      if (food && !have.has(id)) added.push(food)
    }
  }
  return { ...data, foods: [...data.foods, ...added], seedVersion: SEED_VERSION }
}

/** Problems with a food before saving it; empty means it's fine. */
export function foodErrors(food: Food, others: Food[]): string[] {
  const errors: string[] = []
  const name = food.name.trim()
  if (!name) errors.push('Give it a name.')
  else if (others.some((f) => f.id !== food.id && f.name.trim().toLowerCase() === name.toLowerCase()))
    errors.push('There is already a food with that name.')
  if (food.sectionIds.length === 0) errors.push('Pick at least one section.')
  if (!Number.isInteger(food.weeklyLimit) || food.weeklyLimit < 1 || food.weeklyLimit > 5)
    errors.push('Weekly limit must be 1 to 5.')
  return errors
}

/** A new, unique food id based on its name. */
export function newFoodId(name: string, existing: Food[]): string {
  const base = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'food'
  const ids = new Set(existing.map((f) => f.id))
  let id = base
  for (let n = 2; ids.has(id); n++) id = `${base}-${n}`
  return id
}

/**
 * Adds or updates a food, then re-checks the given days so a lunch never
 * shows a food that no longer fits its section, limit or stock.
 */
export function saveFood(data: AppData, ctx: PlanContext, food: Food, recheck: string[] = []): AppData {
  const clean = { ...food, name: food.name.trim() }
  const exists = data.foods.some((f) => f.id === clean.id)
  const foods = exists ? data.foods.map((f) => (f.id === clean.id ? clean : f)) : [...data.foods, clean]
  return recheck.reduce((d, date) => ensurePlan(d, ctx, date), { ...data, foods })
}

/** Removes a food and re-checks the given days. Past days keep their record. */
export function deleteFood(data: AppData, ctx: PlanContext, foodId: string, recheck: string[] = []): AppData {
  if (!data.foods.some((f) => f.id === foodId)) return data
  const next = { ...data, foods: data.foods.filter((f) => f.id !== foodId) }
  return recheck.reduce((d, date) => ensurePlan(d, ctx, date), next)
}
