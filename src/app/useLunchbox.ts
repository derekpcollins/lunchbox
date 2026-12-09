import { useCallback, useEffect, useState } from 'react'
import { localToday } from '../domain/dates'
import { DEFAULT_KID, DEFAULT_LAYOUT, SEED_FOODS } from '../domain/seed'
import { cycleFood, ensurePlan, plannableDays, prunePlans, setInStock, type AppData, type PlanContext } from './state'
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
      setData(prunePlans(saved ?? { foods: SEED_FOODS, plans: [] }, today))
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
  const cycle = useCallback(
    (date: string, sectionId: string) => update((d) => cycleFood(d, ctx, date, sectionId)),
    [update],
  )

  const markOut = useCallback(
    (foodId: string, date: string) => update((d) => setInStock(d, ctx, foodId, false, date)),
    [update],
  )
  const restock = useCallback((foodId: string) => update((d) => setInStock(d, ctx, foodId, true)), [update])

  return { loaded: data !== null, data, today, days, layout: ctx.layout, kidId: ctx.kidId, ensure, cycle, markOut, restock }
}
