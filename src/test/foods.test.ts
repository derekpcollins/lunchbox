import { describe, expect, it } from 'vitest'
import { deleteFood, ensurePlan, findPlan, foodErrors, freshData, migrateSeed, newFoodId, saveFood, type AppData } from '../app/state'
import { seededRng } from '../domain/rules'
import { DEFAULT_KID, DEFAULT_LAYOUT, SEED_FOODS, SEED_VERSION } from '../domain/seed'
import type { Food } from '../domain/types'

const kidId = DEFAULT_KID.id
const TUESDAY = '2026-12-08'
const WEDNESDAY = '2026-12-09'
const ctx = (seed = 1) => ({ layout: DEFAULT_LAYOUT, kidId, rng: seededRng(seed) })
const draft = (patch: Partial<Food> = {}): Food => ({
  id: 'x',
  name: 'Cheese stick',
  sectionIds: ['lunch-middle'],
  kidIds: [],
  weeklyLimit: 3,
  preferred: false,
  inStock: true,
  ...patch,
})

describe('seed migration', () => {
  it('adds chocolate chips to data saved before it existed, keeping edits', () => {
    const old: AppData = {
      foods: SEED_FOODS.filter((f) => f.id !== 'chocolate-chips' && f.id !== 'chips').map((f) =>
        f.id === 'noodles' ? { ...f, name: 'Buttered noodles' } : f,
      ),
      plans: [],
    }
    const migrated = migrateSeed(old)
    expect(migrated.foods.some((f) => f.id === 'chocolate-chips')).toBe(true)
    expect(migrated.foods.find((f) => f.id === 'noodles')!.name).toBe('Buttered noodles')
    // A food the user deleted (chips) is not brought back.
    expect(migrated.foods.some((f) => f.id === 'chips')).toBe(false)
    expect(migrated.seedVersion).toBe(SEED_VERSION)
  })

  it('does nothing when already current, and never adds twice', () => {
    const fresh = freshData()
    expect(migrateSeed(fresh)).toBe(fresh)
    const once = migrateSeed({ foods: SEED_FOODS, plans: [] })
    expect(once.foods.filter((f) => f.id === 'chocolate-chips')).toHaveLength(1)
  })
})

describe('food validation', () => {
  it('needs a name, a section and a limit of 1–5', () => {
    expect(foodErrors(draft(), SEED_FOODS)).toEqual([])
    expect(foodErrors(draft({ name: '  ' }), SEED_FOODS)).toContain('Give it a name.')
    expect(foodErrors(draft({ sectionIds: [] }), SEED_FOODS)).toContain('Pick at least one section.')
    expect(foodErrors(draft({ weeklyLimit: 6 }), SEED_FOODS)).toContain('Weekly limit must be 1 to 5.')
  })

  it('rejects a duplicate name, but not the food itself', () => {
    expect(foodErrors(draft({ name: 'pretzels' }), SEED_FOODS)).toContain('There is already a food with that name.')
    const pretzels = SEED_FOODS.find((f) => f.id === 'pretzels')!
    expect(foodErrors(pretzels, SEED_FOODS)).toEqual([])
  })

  it('makes unique ids from names', () => {
    expect(newFoodId('Cheese Stick!', SEED_FOODS)).toBe('cheese-stick')
    expect(newFoodId('Pretzels', SEED_FOODS)).toBe('pretzels-2')
    expect(newFoodId('!!!', SEED_FOODS)).toBe('food')
  })
})

describe('saving and deleting foods', () => {
  it('adds a new food that can then be suggested', () => {
    const data = saveFood(freshData(), ctx(), draft({ id: 'cheese', name: ' Cheese stick ', sectionIds: ['lunch-middle'] }))
    expect(data.foods.find((f) => f.id === 'cheese')!.name).toBe('Cheese stick')
  })

  it("re-picks today's section when an edit makes the food not fit", () => {
    const planned = ensurePlan(freshData(), ctx(1), TUESDAY)
    const main = findPlan(planned, kidId, TUESDAY)!.picks['lunch-main']!
    const food = planned.foods.find((f) => f.id === main)!
    const edited = saveFood(planned, ctx(2), { ...food, sectionIds: ['snack-large'] }, [TUESDAY, WEDNESDAY])
    expect(findPlan(edited, kidId, TUESDAY)!.picks['lunch-main']).not.toBe(main)
  })

  it('leaves the lunch alone for an edit that still fits', () => {
    const planned = ensurePlan(freshData(), ctx(1), TUESDAY)
    const main = findPlan(planned, kidId, TUESDAY)!.picks['lunch-main']!
    const food = planned.foods.find((f) => f.id === main)!
    const edited = saveFood(planned, ctx(2), { ...food, name: 'Renamed' }, [TUESDAY])
    expect(findPlan(edited, kidId, TUESDAY)!.picks).toEqual(findPlan(planned, kidId, TUESDAY)!.picks)
  })

  it('deleting a food removes it and replaces it in upcoming lunches', () => {
    const planned = ensurePlan(freshData(), ctx(1), TUESDAY)
    const top = findPlan(planned, kidId, TUESDAY)!.picks['lunch-top']!
    const after = deleteFood(planned, ctx(2), top, [TUESDAY])
    expect(after.foods.some((f) => f.id === top)).toBe(false)
    expect(findPlan(after, kidId, TUESDAY)!.picks['lunch-top']).not.toBe(top)
    expect(findPlan(after, kidId, TUESDAY)!.picks['lunch-top']).toBeTruthy()
  })
})
