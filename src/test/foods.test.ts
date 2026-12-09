import { describe, expect, it } from 'vitest'
import { deleteFood, ensurePlan, findPlan, foodErrors, freshData, migrateSeed, newFoodId, saveFood, type AppData } from '../app/state'
import { sectionOptions, seededRng } from '../domain/rules'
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

describe("don't pair", () => {
  const strawberriesAndBlueberries = (picks: Record<string, string | null>) =>
    Object.values(picks).includes('fd-strawberries') && Object.values(picks).includes('fd-blueberries')

  it('never suggests freeze-dried strawberries and blueberries on the same day', () => {
    // Make them the only fruit for both sections so the rule is really tested.
    const foods = SEED_FOODS.map((f) =>
      ['apples', 'raspberries', 'strawberries'].includes(f.id) ? { ...f, inStock: false } : f,
    )
    for (let seed = 0; seed < 200; seed++) {
      const data = ensurePlan({ foods, plans: [] }, ctx(seed), TUESDAY)
      const picks = findPlan(data, kidId, TUESDAY)!.picks
      expect(strawberriesAndBlueberries(picks)).toBe(false)
      // One of the two fruit sections is left empty instead of breaking the rule.
      expect([picks['lunch-top'], picks['snack-little']]).toContain(null)
    }
  })

  it('tap-to-cycle skips a food that clashes with the rest of the day', () => {
    const picks = { 'lunch-top': 'fd-strawberries', 'snack-little': 'raspberries' }
    const input = { layout: DEFAULT_LAYOUT, foods: SEED_FOODS, history: [], kidId, date: TUESDAY, picks }
    const options = sectionOptions(input, 'snack-little').map((f) => f.id)
    expect(options).not.toContain('fd-blueberries')
    expect(options).toContain('raspberries')
  })

  it('re-picks a saved day that now clashes', () => {
    const data: AppData = {
      foods: SEED_FOODS,
      plans: [{ date: TUESDAY, kidId, picks: { 'lunch-top': 'fd-strawberries', 'snack-little': 'fd-blueberries' } }],
    }
    const picks = findPlan(ensurePlan(data, ctx(3), TUESDAY), kidId, TUESDAY)!.picks
    expect(strawberriesAndBlueberries(picks)).toBe(false)
    expect(picks['lunch-top']).toBe('fd-strawberries')
  })

  it('adds the pairing to older saved data, both ways, keeping edits', () => {
    const old: AppData = {
      foods: SEED_FOODS.map(({ avoidWith: _a, ...f }) => (f.id === 'apples' ? { ...f, name: 'Apple slices' } : f)),
      plans: [],
      seedVersion: 2,
    }
    const migrated = migrateSeed(old)
    const byId = new Map(migrated.foods.map((f) => [f.id, f]))
    expect(byId.get('fd-strawberries')!.avoidWith).toEqual(['fd-blueberries'])
    expect(byId.get('fd-blueberries')!.avoidWith).toEqual(['fd-strawberries'])
    expect(byId.get('apples')!.name).toBe('Apple slices')
  })

  it('keeps pairings two-way when edited, and cleans up on delete', () => {
    let data = freshData()
    const apples = data.foods.find((f) => f.id === 'apples')!
    data = saveFood(data, ctx(), { ...apples, avoidWith: ['berries-none', 'raspberries'] })
    const byId = () => new Map(data.foods.map((f) => [f.id, f]))
    expect(byId().get('apples')!.avoidWith).toEqual(['raspberries'])
    expect(byId().get('raspberries')!.avoidWith).toContain('apples')

    data = saveFood(data, ctx(), { ...byId().get('apples')!, avoidWith: [] })
    expect(byId().get('raspberries')!.avoidWith).not.toContain('apples')

    data = deleteFood(data, ctx(), 'fd-blueberries')
    expect(byId().get('fd-strawberries')!.avoidWith).toEqual([])
  })
})
