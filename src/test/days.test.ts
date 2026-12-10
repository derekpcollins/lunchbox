import { describe, expect, it } from 'vitest'
import { browsableDays, type AppData } from '../app/state'
import { DEFAULT_KID, SEED_FOODS } from '../domain/seed'

const kidId = DEFAULT_KID.id
const plan = (date: string, kid = kidId) => ({ date, kidId: kid, picks: {} })
const data = (...dates: string[]): AppData => ({ foods: SEED_FOODS, plans: dates.map((d) => plan(d)) })

describe('browsable days', () => {
  it('is just today and the next school day with no history', () => {
    expect(browsableDays(data(), kidId, '2026-12-10')).toEqual(['2026-12-10', '2026-12-11'])
    expect(browsableDays(null, kidId, '2026-12-10')).toEqual(['2026-12-10', '2026-12-11'])
  })

  it('adds earlier saved days, oldest first, without gaps for missing days', () => {
    const d = data('2026-12-09', '2026-12-03', '2026-12-10', '2026-12-11')
    expect(browsableDays(d, kidId, '2026-12-10')).toEqual(['2026-12-03', '2026-12-09', '2026-12-10', '2026-12-11'])
  })

  it('on a weekend, Friday is earlier and Monday is first', () => {
    const d = data('2026-12-11')
    expect(browsableDays(d, kidId, '2026-12-12')).toEqual(['2026-12-11', '2026-12-14', '2026-12-15'])
  })

  it("ignores another kid's days", () => {
    const d: AppData = { foods: SEED_FOODS, plans: [plan('2026-12-09', 'other')] }
    expect(browsableDays(d, kidId, '2026-12-10')).toEqual(['2026-12-10', '2026-12-11'])
  })
})
