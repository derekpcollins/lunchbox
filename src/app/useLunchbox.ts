import { useCallback, useEffect, useState } from 'react'
import { localToday } from '../domain/dates'
import { DEFAULT_KID, DEFAULT_LAYOUT, SEED_FOODS } from '../domain/seed'
import { ensurePlan, plannableDays, prunePlans, setPacked, shufflePlan, type AppData, type PlanContext } from './state'
import { loadData, saveData } from './storage'

const ctx: PlanContext = { layout: DEFAULT_LAYOUT, kidId: DEFAULT_KID.id }

export function useLunchbox() {
  const [data, setData] = useState<AppData | null>(null)
  const today = localToday()
  const days = plannableDays(today)

  useEffect(() => {
    let cancelled = false
    loadData().then((saved) => {
      if (cancelled) return
      let next: AppData = saved ?? { foods: SEED_FOODS, plans: [] }
      next = prunePlans(next, today)
      setData(next)
    })
    return () => {
      cancelled = true
    }
  }, [today])

  const update = useCallback((fn: (d: AppData) => AppData) => {
    setData((current) => {
      if (!current) return current
      const next = fn(current)
      if (next !== current) void saveData(next)
      return next
    })
  }, [])

  const ensure = useCallback((date: string) => update((d) => ensurePlan(d, ctx, date)), [update])
  const shuffle = useCallback((date: string) => update((d) => shufflePlan(d, ctx, date)), [update])
  const pack = useCallback(
    (date: string, packed: boolean) => update((d) => setPacked(d, ctx.kidId, date, packed)),
    [update],
  )

  return {
    loaded: data !== null,
    data,
    today,
    days,
    layout: ctx.layout,
    kidId: ctx.kidId,
    ensure,
    shuffle,
    pack,
  }
}
