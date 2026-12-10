import { seededRng } from '../domain/rules.js'
import type { Food } from '../domain/types.js'
import { cycleFood, deleteFood, ensurePlan, migrateSeed, prunePlans, saveFood, setInStock, setPacked, type AppData, type PlanContext } from './state.js'

/**
 * One change to the shared data. The phone applies it right away for an
 * instant response and sends it to the server, which applies the same
 * change to the shared copy. The seed makes random picks come out the same
 * on both.
 */
export type Op =
  | { type: 'ensure'; date: string }
  | { type: 'cycle'; date: string; sectionId: string }
  | { type: 'setInStock'; foodId: string; inStock: boolean; date?: string }
  | { type: 'saveFood'; food: Food; recheck: string[] }
  | { type: 'deleteFood'; foodId: string; recheck: string[] }
  | { type: 'setPacked'; date: string; packed: boolean }

export interface Change {
  op: Op
  seed: number
}

export function applyChange(data: AppData, ctx: Omit<PlanContext, 'rng'>, { op, seed }: Change): AppData {
  const c: PlanContext = { ...ctx, rng: seededRng(seed) }
  switch (op.type) {
    case 'ensure':
      return ensurePlan(data, c, op.date)
    case 'cycle':
      return cycleFood(data, c, op.date, op.sectionId)
    case 'setInStock':
      return setInStock(data, c, op.foodId, op.inStock, op.date)
    case 'saveFood':
      return saveFood(data, c, op.food, op.recheck)
    case 'deleteFood':
      return deleteFood(data, c, op.foodId, op.recheck)
    case 'setPacked':
      return setPacked(data, c, op.date, op.packed)
    default:
      // A change this version doesn't know (e.g. from a newer app): leave the data alone.
      return data
  }
}

/** Brings saved data up to date: new seed foods, and plans older than 8 weeks dropped. */
export function tidy(data: AppData, today: string): AppData {
  return prunePlans(migrateSeed(data), today)
}
