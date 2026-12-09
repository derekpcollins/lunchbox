import { createHash, timingSafeEqual } from 'node:crypto'

/** Compares the household code without leaking how much of it matched. */
export function codeMatches(given: string | null, expected: string | undefined): boolean {
  if (!given || !expected) return false
  const a = createHash('sha256').update(given.trim().toLowerCase()).digest()
  const b = createHash('sha256').update(expected.trim().toLowerCase()).digest()
  return timingSafeEqual(a, b)
}
