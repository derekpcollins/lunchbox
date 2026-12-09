import { describe, expect, it } from 'vitest'
import { cycleFood, ensurePlan, findPlan, outOfStock, plannableDays, prunePlans, setInStock, type AppData } from '../app/state'
import { dayLabel } from '../domain/dates'
import { seededRng } from '../domain/rules'
import { DEFAULT_KID, DEFAULT_LAYOUT, SEED_FOODS } from '../domain/seed'

const kidId = DEFAULT_KID.id
const TUESDAY = '2026-12-08'
const ctx = (seed = 1) => ({ layout: DEFAULT_LAYOUT, kidId, rng: seededRng(seed) })
function validRestOfDay() {
  return {
    'lunch-top': 'apples',
    'lunch-top-left': 'chips',
    'lunch-bottom-left': 'granola-bar',
    'lunch-middle': 'cashews',
    'snack-large': 'veggie-straws',
    'snack-little': 'raspberries',
  }
}
const empty: AppData = { foods: SEED_FOODS, plans: [] }

describe('plannableDays', () => {
  it('offers today and tomorrow on a school day', () => {
    expect(plannableDays(TUESDAY)).toEqual(['2026-12-08', '2026-12-09'])
  })
  it('offers Friday and Monday on a Friday', () => {
    expect(plannableDays('2026-12-11')).toEqual(['2026-12-11', '2026-12-14'])
  })
  it('offers Monday and Tuesday on a weekend', () => {
    expect(plannableDays('2026-12-12')).toEqual(['2026-12-14', '2026-12-15'])
  })
  it('labels days relative to today', () => {
    expect(dayLabel('2026-12-08', TUESDAY)).toBe('Today')
    expect(dayLabel('2026-12-09', TUESDAY)).toBe('Tomorrow')
    expect(dayLabel('2026-12-14', '2026-12-11')).toBe('Monday')
  })
})

describe('plans', () => {
  it('creates a suggestion once and keeps it', () => {
    const a = ensurePlan(empty, ctx(1), TUESDAY)
    const b = ensurePlan(a, ctx(2), TUESDAY)
    expect(b).toBe(a)
    expect(findPlan(b, kidId, TUESDAY)).toBeDefined()
  })

  it('tapping a section changes only that section and saves it', () => {
    const planned = ensurePlan(empty, ctx(1), TUESDAY)
    const before = findPlan(planned, kidId, TUESDAY)!.picks
    const after = findPlan(cycleFood(planned, ctx(), TUESDAY, 'lunch-main'), kidId, TUESDAY)!.picks
    expect(after['lunch-main']).not.toBe(before['lunch-main'])
    expect({ ...after, 'lunch-main': null }).toEqual({ ...before, 'lunch-main': null })
  })

  it('tapping a single-option section changes nothing', () => {
    const planned = ensurePlan(empty, ctx(1), TUESDAY)
    expect(cycleFood(planned, ctx(), TUESDAY, 'lunch-middle')).toBe(planned)
  })

  it('re-checks a later day when an earlier day changes', () => {
    const thu = '2026-12-10'
    const pick = (foodId: string) => ({ 'lunch-main': foodId })
    const data: AppData = {
      foods: SEED_FOODS,
      plans: [
        { date: '2026-12-07', kidId, picks: pick('uncrustable') },
        { date: TUESDAY, kidId, picks: pick('uncrustable') },
        { date: '2026-12-09', kidId, picks: pick('uncrustable') },
        { date: thu, kidId, picks: { ...validRestOfDay(), 'lunch-main': 'uncrustable' } },
      ],
    }
    const fixed = findPlan(ensurePlan(data, ctx(4), thu), kidId, thu)!.picks
    expect(fixed['lunch-main']).not.toBe('uncrustable')
    // Sections that were still fine are kept.
    expect(fixed['lunch-middle']).toBe('cashews')
    expect(fixed['snack-large']).toBe('veggie-straws')
  })

  it('leaves a still-valid day alone', () => {
    const data = ensurePlan(empty, ctx(1), TUESDAY)
    expect(ensurePlan(data, ctx(9), TUESDAY)).toBe(data)
  })

  it('drops plans older than 8 weeks', () => {
    const data: AppData = {
      foods: SEED_FOODS,
      plans: [
        { date: '2026-09-01', kidId, picks: {} },
        { date: '2026-12-01', kidId, picks: {} },
      ],
    }
    expect(prunePlans(data, TUESDAY).plans.map((p) => p.date)).toEqual(['2026-12-01'])
  })
})

describe('out of stock', () => {
  it("marking a food out replaces it in today's lunch right away and keeps the rest", () => {
    const planned = ensurePlan(empty, ctx(1), TUESDAY)
    const before = findPlan(planned, kidId, TUESDAY)!.picks
    const main = before['lunch-main']!
    const after = setInStock(planned, ctx(2), main, false, TUESDAY)
    const picks = findPlan(after, kidId, TUESDAY)!.picks
    expect(picks['lunch-main']).not.toBe(main)
    expect(picks['lunch-main']).toBeTruthy()
    expect({ ...picks, 'lunch-main': null }).toEqual({ ...before, 'lunch-main': null })
    expect(outOfStock(after).map((f) => f.id)).toEqual([main])
  })

  it('the out food is skipped on other days too', () => {
    const out = setInStock(empty, ctx(), 'uncrustable', false)
    for (let seed = 0; seed < 30; seed++) {
      const picks = findPlan(ensurePlan(out, ctx(seed), '2026-12-09'), kidId, '2026-12-09')!.picks
      expect(picks['lunch-main']).not.toBe('uncrustable')
    }
  })

  it('marking the only option out leaves the section empty', () => {
    const planned = ensurePlan(empty, ctx(1), TUESDAY)
    const after = setInStock(planned, ctx(), 'cashews', false, TUESDAY)
    expect(findPlan(after, kidId, TUESDAY)!.picks['lunch-middle']).toBeNull()
  })

  it('back in stock clears it from the list without changing plans', () => {
    const out = setInStock(ensurePlan(empty, ctx(1), TUESDAY), ctx(), 'chips', false, TUESDAY)
    const back = setInStock(out, ctx(), 'chips', true)
    expect(outOfStock(back)).toEqual([])
    expect(back.plans).toEqual(out.plans)
  })
})
