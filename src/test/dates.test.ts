import { describe, expect, it } from 'vitest'
import { addDays, nextSchoolDay, sameWeek, schoolDayOnOrAfter, weekStart } from '../domain/dates'

// 2026-12-07 is a Monday.
describe('dates', () => {
  it('adds days across month and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  })

  it('finds the Monday of the week, with Sunday in the week before', () => {
    expect(weekStart('2026-12-07')).toBe('2026-12-07')
    expect(weekStart('2026-12-11')).toBe('2026-12-07')
    expect(weekStart('2026-12-13')).toBe('2026-12-07')
    expect(weekStart('2026-12-14')).toBe('2026-12-14')
  })

  it('treats Friday and next Monday as different weeks', () => {
    expect(sameWeek('2026-12-11', '2026-12-14')).toBe(false)
    expect(sameWeek('2026-12-08', '2026-12-10')).toBe(true)
  })

  it('skips weekends for the next school day', () => {
    expect(nextSchoolDay('2026-12-08')).toBe('2026-12-09')
    expect(nextSchoolDay('2026-12-11')).toBe('2026-12-14')
    expect(nextSchoolDay('2026-12-12')).toBe('2026-12-14')
    expect(schoolDayOnOrAfter('2026-12-13')).toBe('2026-12-14')
    expect(schoolDayOnOrAfter('2026-12-09')).toBe('2026-12-09')
  })
})
