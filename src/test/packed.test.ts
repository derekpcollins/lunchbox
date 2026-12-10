import { describe, expect, it } from 'vitest'
import { cycleFood, deleteFood, ensurePlan, findPlan, saveFood, setInStock, setPacked, type AppData } from '../app/state'
import { weeklyCounts } from '../domain/rules'
import { seededRng } from '../domain/rules'
import { DEFAULT_KID, DEFAULT_LAYOUT, SEED_FOODS } from '../domain/seed'

const kidId = DEFAULT_KID.id
const TUESDAY = '2026-12-08'
const ctx = (seed = 1) => ({ layout: DEFAULT_LAYOUT, kidId, rng: seededRng(seed) })

function packedDay(): AppData {
  const planned = ensurePlan({ foods: SEED_FOODS, plans: [] }, ctx(), TUESDAY)
  return setPacked(planned, ctx(), TUESDAY, true)
}
const picks = (d: AppData) => findPlan(d, kidId, TUESDAY)!.picks

describe('packed days', () => {
  it('marks a day packed and back', () => {
    const d = packedDay()
    expect(findPlan(d, kidId, TUESDAY)?.packed).toBe(true)
    expect(findPlan(setPacked(d, ctx(), TUESDAY, false), kidId, TUESDAY)?.packed).toBeUndefined()
  })

  it('does nothing for a day with no plan', () => {
    const d: AppData = { foods: SEED_FOODS, plans: [] }
    expect(setPacked(d, ctx(), TUESDAY, true)).toBe(d)
  })

  it("can't be cycled", () => {
    const d = packedDay()
    expect(cycleFood(d, ctx(), TUESDAY, 'lunch-top')).toBe(d)
  })

  it('keeps its picks when a packed food is marked out', () => {
    const d = packedDay()
    const main = picks(d)['lunch-main']!
    const after = setInStock(d, ctx(2), main, false, TUESDAY)
    expect(picks(after)).toEqual(picks(d))
    expect(after.foods.find((f) => f.id === main)?.inStock).toBe(false)
  })

  it('keeps its picks when a packed food is edited or deleted', () => {
    const d = packedDay()
    const top = picks(d)['lunch-top']!
    const food = d.foods.find((f) => f.id === top)!
    const edited = saveFood(d, ctx(3), { ...food, sectionIds: ['snack-large'] }, [TUESDAY])
    expect(picks(edited)).toEqual(picks(d))
    expect(picks(deleteFood(d, ctx(4), top, [TUESDAY]))).toEqual(picks(d))
  })

  it("isn't re-picked when opened again", () => {
    const d = packedDay()
    expect(ensurePlan(d, ctx(5), TUESDAY)).toBe(d)
  })

  it('still counts toward the weekly limit like any other day', () => {
    const d = packedDay()
    const counts = weeklyCounts(d.plans, kidId, '2026-12-09')
    expect(counts.get(picks(d)['lunch-main']!)).toBe(1)
  })
})
