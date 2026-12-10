import { describe, expect, it } from 'vitest'
import { applyChange, tidy, type Change } from '../app/ops'
import { findPlan, freshData } from '../app/state'
import { DEFAULT_KID, DEFAULT_LAYOUT } from '../domain/seed'
import type { Food } from '../domain/types'
import { codeMatches } from '../server/auth'
import { memoryStore, type Store } from '../server/store'
import { parseRequest, sync } from '../server/sync'

const ctx = { layout: DEFAULT_LAYOUT, kidId: DEFAULT_KID.id }
const today = '2026-12-09' // a Wednesday
const ensure = (date: string, seed: number): Change => ({ op: { type: 'ensure', date }, seed })
const kiwi: Food = { id: 'kiwi', name: 'Kiwi', sectionIds: ['lunch-top'], kidIds: [], weeklyLimit: 3, preferred: false, inStock: true, avoidWith: [] }

describe('sync', () => {
  it('starts the shared copy from the first phone that connects', async () => {
    const store = memoryStore()
    const res = await sync(store, { today, init: freshData() })
    expect(res.version).toBe(1)
    expect(res.data?.foods.length).toBe(freshData().foods.length)
  })

  it('returns nothing when the server is empty and the phone sent no data', async () => {
    expect(await sync(memoryStore(), { today })).toEqual({ data: null, version: 0 })
  })

  it("ignores a second phone's starting data once a copy exists", async () => {
    const store = memoryStore()
    await sync(store, { today, init: freshData(), changes: [{ op: { type: 'saveFood', food: kiwi, recheck: [] }, seed: 1 }] })
    const second = await sync(store, { today, init: freshData() })
    expect(second.data?.foods.some((f) => f.id === 'kiwi')).toBe(true)
  })

  it('shares a food added on one phone with the other', async () => {
    const store = memoryStore()
    await sync(store, { today, init: freshData() })
    await sync(store, { today, changes: [{ op: { type: 'saveFood', food: kiwi, recheck: [] }, seed: 1 }] })
    const other = await sync(store, { today })
    expect(other.data?.foods.find((f) => f.id === 'kiwi')?.name).toBe('Kiwi')
  })

  it('gives the server the same random picks the phone made', async () => {
    const store = memoryStore()
    const base = tidy(freshData(), today)
    const change = ensure(today, 42)
    const onPhone = applyChange(base, ctx, change)
    const res = await sync(store, { today, init: freshData(), changes: [change] })
    expect(findPlan(res.data!, ctx.kidId, today)?.picks).toEqual(findPlan(onPhone, ctx.kidId, today)?.picks)
  })

  it('keeps the first plan when both phones open the same day', async () => {
    const store = memoryStore()
    const a = await sync(store, { today, init: freshData(), changes: [ensure(today, 1)] })
    const b = await sync(store, { today, changes: [ensure(today, 999)] })
    expect(findPlan(b.data!, ctx.kidId, today)).toEqual(findPlan(a.data!, ctx.kidId, today))
  })

  it("redoes a change on the newer copy when the other phone saved first, so neither is lost", async () => {
    const inner = memoryStore()
    await sync(inner, { today, init: freshData() })
    let interfered = false
    // Another phone saves between this phone's read and write, once.
    const racy: Store = {
      get: () => inner.get(),
      async put(data, expected) {
        if (!interfered) {
          interfered = true
          await sync(inner, { today, changes: [{ op: { type: 'setInStock', foodId: 'chips', inStock: false }, seed: 2 }] })
        }
        return inner.put(data, expected)
      },
    }
    const res = await sync(racy, { today, changes: [{ op: { type: 'saveFood', food: kiwi, recheck: [] }, seed: 3 }] })
    expect(res.data?.foods.some((f) => f.id === 'kiwi')).toBe(true)
    expect(res.data?.foods.find((f) => f.id === 'chips')?.inStock).toBe(false)
    expect(res.version).toBe(3)
  })

  it("doesn't save when nothing changed", async () => {
    const store = memoryStore()
    await sync(store, { today, init: freshData() })
    expect((await sync(store, { today })).version).toBe(1)
  })
})

describe('parseRequest', () => {
  it('accepts a normal request', () => {
    expect(parseRequest({ today, changes: [ensure(today, 1)] })).not.toBeNull()
  })
  it('rejects bad dates, unknown changes and junk', () => {
    expect(parseRequest(null)).toBeNull()
    expect(parseRequest({ today: 'tomorrow' })).toBeNull()
    expect(parseRequest({ today, changes: [{ op: { type: 'dropTables' }, seed: 1 }] })).toBeNull()
    expect(parseRequest({ today, changes: [{ op: { type: 'ensure', date: today } }] })).toBeNull()
    expect(parseRequest({ today, init: { foods: 'nope' } })).toBeNull()
  })
})

describe('codeMatches', () => {
  it('matches ignoring case and spaces at the ends', () => {
    expect(codeMatches('  Purple Dino Lunch ', 'purple dino lunch')).toBe(true)
  })
  it('rejects a wrong or missing code, or no code set up', () => {
    expect(codeMatches('purple dino', 'purple dino lunch')).toBe(false)
    expect(codeMatches(null, 'purple dino lunch')).toBe(false)
    expect(codeMatches('anything', undefined)).toBe(false)
  })
})

describe('invite links', async () => {
  const { codeFromInvite, inviteLink } = await import('../app/syncClient')
  it('round-trips a code through an invite link', () => {
    const link = inviteLink('https://lunchbox-murex.vercel.app', 'maple kite turtle')
    expect(link).toBe('https://lunchbox-murex.vercel.app/#join=maple%20kite%20turtle')
    expect(codeFromInvite(link)).toBe('maple kite turtle')
  })
  it('accepts a typed code, and rejects a link without one', () => {
    expect(codeFromInvite('  maple kite turtle ')).toBe('maple kite turtle')
    expect(codeFromInvite('https://lunchbox-murex.vercel.app/')).toBeNull()
    expect(codeFromInvite('   ')).toBeNull()
  })
})

describe('unknown changes', () => {
  it('leave the shared copy untouched instead of wiping it', async () => {
    const store = memoryStore()
    await sync(store, { today, init: freshData() })
    const res = await sync(store, { today, changes: [{ op: { type: 'fromTheFuture' } as unknown as Change['op'], seed: 1 }] })
    expect(res.data?.foods.length).toBe(freshData().foods.length)
    expect(res.version).toBe(1)
  })
})
