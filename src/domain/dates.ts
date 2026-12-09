// Dates are local calendar days as YYYY-MM-DD strings. Math is done in UTC on
// those strings so time zones and daylight saving can't shift a day.

const DAY_MS = 86_400_000

function toUtc(date: string): number {
  const [y, m, d] = date.split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}

function fromUtc(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10)
}

/** Today's local date as YYYY-MM-DD. */
export function localToday(now: Date = new Date()): string {
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function addDays(date: string, days: number): string {
  return fromUtc(toUtc(date) + days * DAY_MS)
}

/** 0 = Sunday ... 6 = Saturday. */
export function weekday(date: string): number {
  return new Date(toUtc(date)).getUTCDay()
}

export function isSchoolDay(date: string): boolean {
  const day = weekday(date)
  return day >= 1 && day <= 5
}

/** The Monday of the week containing `date` (Sunday belongs to the week before). */
export function weekStart(date: string): string {
  const day = weekday(date)
  return addDays(date, day === 0 ? -6 : 1 - day)
}

export function sameWeek(a: string, b: string): boolean {
  return weekStart(a) === weekStart(b)
}

/** The first school day after `date`. Friday or the weekend gives Monday. */
export function nextSchoolDay(date: string): string {
  let next = addDays(date, 1)
  while (!isSchoolDay(next)) next = addDays(next, 1)
  return next
}

/** `date` if it's a school day, otherwise the next one. */
export function schoolDayOnOrAfter(date: string): string {
  return isSchoolDay(date) ? date : nextSchoolDay(date)
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "Today", "Tomorrow", or the weekday name, relative to `today`. */
export function dayLabel(date: string, today: string): string {
  if (date === today) return 'Today'
  if (date === addDays(today, 1)) return 'Tomorrow'
  return WEEKDAYS[weekday(date)]
}

/** e.g. "Tuesday, Dec 8". */
export function longDate(date: string): string {
  const [, m, d] = date.split('-').map(Number)
  return `${WEEKDAYS[weekday(date)]}, ${MONTHS[m - 1]} ${d}`
}
