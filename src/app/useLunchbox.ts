import { useCallback, useEffect, useState } from 'react'
import { localToday } from '../domain/dates'
import { DEFAULT_KID, DEFAULT_LAYOUT } from '../domain/seed'
import type { Food } from '../domain/types'
import {
  cycleFood,
  deleteFood,
  ensurePlan,
  freshData,
  migrateSeed,
  plannableDays,
  prunePlans,
  saveFood,
  setInStock,
  type AppData,
  type PlanContext,
} from './state'
import { loadData, requestPersistence, saveData } from './storage'

const ctx: PlanContext = { layout: DEFAULT_LAYOUT, kidId: DEFAULT_KID.id }

export function useLunchbox() {
  const [data, setData] = useState<AppData | null>(null)
  const today = localToday()
  const days = plannableDays(today)

  useEffect(() => {
    let cancelled = false
    void requestPersistence()
    loadData().then((saved) => {
      if (cancelled) return
      const loaded = prunePlans(saved ? migrateSeed(saved) : freshData(), today)
      setData(loaded)
      if (loaded !== saved) void saveData(loaded)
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

  const [day1, day2] = days
  const upsertFood = useCallback(
    (food: Food) => update((d) => saveFood(d, ctx, food, [day1, day2])),
    [update, day1, day2],
  )
  const removeFood = useCallback(
    (foodId: string) => update((d) => deleteFood(d, ctx, foodId, [day1, day2])),
    [update, day1, day2],
  )

  return {
    loaded: data !== null,
    data,
    today,
    days,
    layout: ctx.layout,
    kidId: ctx.kidId,
    ensure,
    cycle,
    markOut,
    restock,
    upsertFood,
    removeFood,
  }
}

export type Lunchbox = ReturnType<typeof useLunchbox>
