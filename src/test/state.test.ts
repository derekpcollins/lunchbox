import { describe, expect, it } from 'vitest'
import { ensurePlan, findPlan, plannableDays, prunePlans, setPacked, shufflePlan, type AppData } from '../app/state'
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
    expect(findPlan(b, kidId, TUESDAY)?.packed).toBe(false)
  })

  it('shuffles an unpacked day but never a packed one', () => {
    const planned = ensurePlan(empty, ctx(1), TUESDAY)
    const before = findPlan(planned, kidId, TUESDAY)!.picks
    let changed = false
    for (let seed = 2; seed < 20 && !changed; seed++) {
      changed = JSON.stringify(findPlan(shufflePlan(planned, ctx(seed), TUESDAY), kidId, TUESDAY)!.picks) !== JSON.stringify(before)
    }
    expect(changed).toBe(true)

    const packed = setPacked(planned, kidId, TUESDAY, true)
    expect(shufflePlan(packed, ctx(3), TUESDAY)).toBe(packed)
  })

  it('packing makes the day count toward tomorrow', () => {
    let data = ensurePlan(empty, ctx(1), TUESDAY)
    data = setPacked(data, kidId, TUESDAY, true)
    expect(findPlan(data, kidId, TUESDAY)?.packed).toBe(true)
    data = setPacked(data, kidId, TUESDAY, false)
    expect(findPlan(data, kidId, TUESDAY)?.packed).toBe(false)
    expect(data.plans).toHaveLength(1)
  })

  it('re-checks an unpacked day when an earlier day gets packed', () => {
    const wed = '2026-12-09'
    const thu = '2026-12-10'
    const pick = (foodId: string) => ({ 'lunch-main': foodId })
    // Uncrustable packed Mon and Tue; Thursday was planned with it before Wednesday was packed.
    let data: AppData = {
      foods: SEED_FOODS,
      plans: [
        { date: '2026-12-07', kidId, picks: pick('uncrustable'), packed: true },
        { date: TUESDAY, kidId, picks: pick('uncrustable'), packed: true },
        { date: wed, kidId, picks: pick('uncrustable'), packed: true },
      ],
    }
    data = { ...data, plans: [...data.plans, { date: thu, kidId, picks: { ...validRestOfDay(), 'lunch-main': 'uncrustable' }, packed: false }] }
    const fixed = findPlan(ensurePlan(data, ctx(4), thu), kidId, thu)!.picks
    expect(fixed['lunch-main']).not.toBe('uncrustable')
    // Sections that were still fine are kept.
    expect(fixed['lunch-middle']).toBe('cashews')
    expect(fixed['snack-large']).toBe('veggie-straws')
  })

  it('leaves a still-valid unpacked day alone', () => {
    const data = ensurePlan(empty, ctx(1), TUESDAY)
    expect(ensurePlan(data, ctx(9), TUESDAY)).toBe(data)
  })

  it('drops plans older than 8 weeks', () => {
    const data: AppData = {
      foods: SEED_FOODS,
      plans: [
        { date: '2026-09-01', kidId, picks: {}, packed: true },
        { date: '2026-12-01', kidId, picks: {}, packed: true },
      ],
    }
    expect(prunePlans(data, TUESDAY).plans.map((p) => p.date)).toEqual(['2026-12-01'])
  })
})
