import { describe, expect, it } from 'vitest'
import { addDays } from '../domain/dates'
import { layoutSections, nextFood, sectionOptions, seededRng, suggestDay, weeklyCounts } from '../domain/rules'
import { DEFAULT_KID, DEFAULT_LAYOUT, SEED_FOODS } from '../domain/seed'
import type { DayPlan, Food, Layout } from '../domain/types'

const MONDAY = '2026-12-07'
const kidId = DEFAULT_KID.id
const sections = layoutSections(DEFAULT_LAYOUT)
const byId = new Map(SEED_FOODS.map((f) => [f.id, f]))

function food(id: string, sectionIds: string[], flags: Partial<Food> = {}): Food {
  return { id, name: id, sectionIds, kidIds: [], weeklyLimit: 3, preferred: false, inStock: true, ...flags }
}

/** Plans Monday to Friday in order, returning the week's history. */
function packWeek(seed: number, foods = SEED_FOODS): DayPlan[] {
  const rng = seededRng(seed)
  const history: DayPlan[] = []
  for (let d = 0; d < 5; d++) {
    const date = addDays(MONDAY, d)
    const picks = suggestDay({ layout: DEFAULT_LAYOUT, foods, history, kidId, date, rng })
    history.push({ date, kidId, picks })
  }
  return history
}

describe('suggestDay', () => {
  it('fills every section with a food tagged for it', () => {
    for (let seed = 0; seed < 200; seed++) {
      const picks = suggestDay({ layout: DEFAULT_LAYOUT, foods: SEED_FOODS, history: [], kidId, date: MONDAY, rng: seededRng(seed) })
      for (const section of sections) {
        const foodId = picks[section.id]
        expect(foodId).toBeTruthy()
        expect(byId.get(foodId!)!.sectionIds).toContain(section.id)
      }
    }
  })

  it('never repeats a food within a day', () => {
    for (let seed = 0; seed < 200; seed++) {
      const picks = suggestDay({ layout: DEFAULT_LAYOUT, foods: SEED_FOODS, history: [], kidId, date: MONDAY, rng: seededRng(seed) })
      const ids = Object.values(picks)
      expect(new Set(ids).size).toBe(ids.length)
    }
  })

  it("never packs a food more than its weekly limit", () => {
    for (let seed = 0; seed < 200; seed++) {
      const history = packWeek(seed)
      const counts = weeklyCounts(history, kidId, addDays(MONDAY, 6))
      for (const [foodId, count] of counts) {
        expect(count).toBeLessThanOrEqual(byId.get(foodId)!.weeklyLimit)
      }
      // And every day was still a complete lunch.
      for (const plan of history) expect(Object.values(plan.picks)).not.toContain(null)
    }
  })

  it('lets a food with a limit of 5 be packed every day', () => {
    const counts = weeklyCounts(packWeek(1), kidId, addDays(MONDAY, 6))
    expect(counts.get('cashews')).toBe(5)
  })

  it('always fills the little side with fresh berries when either kind is in stock', () => {
    for (let seed = 0; seed < 50; seed++) {
      const onlyStrawberries = SEED_FOODS.map((f) => (f.id === 'raspberries' ? { ...f, inStock: false } : f))
      expect(packWeek(seed, onlyStrawberries).map((p) => p.picks['snack-little'])).toEqual(Array(5).fill('strawberries'))
      for (const plan of packWeek(seed)) expect(['raspberries', 'strawberries']).toContain(plan.picks['snack-little'])
    }
  })

  it('picks preferred foods first until they hit the weekly limit', () => {
    const foods = [
      ...SEED_FOODS.filter((f) => f.id !== 'strawberries'),
    ].map((f) => (f.id === 'raspberries' ? { ...f, weeklyLimit: 3 } : f))
    const little = packWeek(7, foods).map((p) => p.picks['snack-little'])
    expect(little.slice(0, 3)).toEqual(['raspberries', 'raspberries', 'raspberries'])
    expect(little.slice(3)).not.toContain('raspberries')
  })

  it('skips foods that are out of stock', () => {
    const foods = SEED_FOODS.map((f) => (f.id === 'uncrustable' || f.id === 'raspberries' ? { ...f, inStock: false } : f))
    for (let seed = 0; seed < 100; seed++) {
      const picks = suggestDay({ layout: DEFAULT_LAYOUT, foods, history: [], kidId, date: MONDAY, rng: seededRng(seed) })
      expect(Object.values(picks)).not.toContain('uncrustable')
      expect(Object.values(picks)).not.toContain('raspberries')
    }
  })

  it('only counts earlier days of the week', () => {
    const history: DayPlan[] = [
      { date: MONDAY, kidId, picks: { a: 'x' } },
      { date: addDays(MONDAY, 1), kidId, picks: { a: 'x' } },
      { date: addDays(MONDAY, 3), kidId, picks: { a: 'x' } },
    ]
    expect(weeklyCounts(history, kidId, addDays(MONDAY, 2)).get('x')).toBe(2)
    expect(weeklyCounts(history, kidId, addDays(MONDAY, 1)).get('x')).toBe(1)
    expect(weeklyCounts(history, kidId, MONDAY).size).toBe(0)
  })

  it('starts fresh each Monday', () => {
    const lastWeek = packWeek(3).map((p) => ({ ...p, date: addDays(p.date, -7) }))
    expect(weeklyCounts(lastWeek, kidId, MONDAY).size).toBe(0)
  })

  it('ignores other kids and foods meant for other kids', () => {
    const history: DayPlan[] = [1, 2, 3].map((d) => ({ date: addDays(MONDAY, d - 1), kidId: 'kid-2', picks: { a: 'x' } }))
    expect(weeklyCounts(history, kidId, addDays(MONDAY, 4)).size).toBe(0)

    const layout: Layout = { id: 'l', name: 'l', boxes: [{ id: 'b', name: 'b', sections: [{ id: 's', name: 's', hint: '' }] }] }
    const foods = [food('mine', ['s'], { kidIds: [kidId] }), food('theirs', ['s'], { kidIds: ['kid-2'] })]
    for (let seed = 0; seed < 50; seed++) {
      expect(suggestDay({ layout, foods, history: [], kidId, date: MONDAY, rng: seededRng(seed) }).s).toBe('mine')
    }
  })

  it('backtracks instead of getting stuck on a bad early choice', () => {
    // "x" fits a or b, "y" fits only a. The only full lunch is a=y, b=x, even if
    // the search tries x in a first.
    const layout: Layout = {
      id: 'l',
      name: 'l',
      boxes: [{ id: 'b', name: 'b', sections: [{ id: 'a', name: 'a', hint: '' }, { id: 'b', name: 'b', hint: '' }] }],
    }
    const foods = [food('x', ['a', 'b']), food('y', ['a'])]
    for (let seed = 0; seed < 50; seed++) {
      expect(suggestDay({ layout, foods, history: [], kidId, date: MONDAY, rng: seededRng(seed) })).toEqual({ a: 'y', b: 'x' })
    }
  })

  it('leaves a section empty only when nothing valid is left, and fills the rest', () => {
    const foods = SEED_FOODS.map((f) => (f.sectionIds.includes('lunch-main') ? { ...f, inStock: false } : f))
    const picks = suggestDay({ layout: DEFAULT_LAYOUT, foods, history: [], kidId, date: MONDAY, rng: seededRng(1) })
    expect(picks['lunch-main']).toBeNull()
    for (const s of sections.filter((s) => s.id !== 'lunch-main')) expect(picks[s.id]).toBeTruthy()
  })

  it('keeps sections it is told to keep and plans around them', () => {
    for (let seed = 0; seed < 50; seed++) {
      const picks = suggestDay({
        layout: DEFAULT_LAYOUT, foods: SEED_FOODS, history: [], kidId, date: MONDAY, rng: seededRng(seed),
        keep: { 'lunch-top-left': 'popcorn' },
      })
      expect(picks['lunch-top-left']).toBe('popcorn')
      expect(picks['snack-large']).not.toBe('popcorn')
    }
  })
})

describe('tap to cycle', () => {
  const picks = suggestDay({ layout: DEFAULT_LAYOUT, foods: SEED_FOODS, history: [], kidId, date: MONDAY, rng: seededRng(5) })
  const input = { layout: DEFAULT_LAYOUT, foods: SEED_FOODS, history: [] as DayPlan[], kidId, date: MONDAY, picks }

  it('offers only valid foods for the section, plus the current pick, minus the rest of today', () => {
    const options = sectionOptions(input, 'snack-large').map((f) => f.id)
    expect(options).toContain(picks['snack-large'])
    expect(options).not.toContain(picks['lunch-top-left'])
    for (const id of options) expect(byId.get(id)!.sectionIds).toContain('snack-large')
  })

  it('goes all the way around and back to the original', () => {
    for (const section of sections) {
      const n = sectionOptions(input, section.id).length
      let current = { ...picks }
      const seen: string[] = []
      for (let i = 0; i < n; i++) {
        current = { ...current, [section.id]: nextFood({ ...input, picks: current }, section.id) }
        seen.push(current[section.id]!)
      }
      expect(current[section.id]).toBe(picks[section.id])
      expect(new Set(seen).size).toBe(n)
    }
  })

  it('stays put when a section has only one option', () => {
    expect(sectionOptions(input, 'lunch-middle')).toHaveLength(1)
    expect(nextFood(input, 'lunch-middle')).toBe('cashews')
  })

  it('skips foods at the weekly limit and out of stock', () => {
    const history: DayPlan[] = [0, 1, 2].map((d) => ({ date: addDays(MONDAY, d), kidId, picks: { 'lunch-main': 'noodles' } }))
    const foods = SEED_FOODS.map((f) => (f.id === 'ritz-pb' ? { ...f, inStock: false } : f))
    const thursday = addDays(MONDAY, 3)
    const options = sectionOptions({ ...input, foods, history, date: thursday, picks: { 'lunch-main': 'uncrustable' } }, 'lunch-main')
    expect(options.map((f) => f.id)).toEqual(['uncrustable'])
  })

  it('lists preferred foods first', () => {
    const options = sectionOptions({ ...input, picks: { 'snack-little': 'fd-blueberries' } }, 'snack-little')
    expect(options.slice(0, 2).map((f) => f.id).sort()).toEqual(['raspberries', 'strawberries'])
  })
})
