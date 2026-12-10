import { applyChange, tidy, type Change } from '../app/ops.js'
import type { AppData } from '../app/state.js'
import { DEFAULT_KID, DEFAULT_LAYOUT } from '../domain/seed.js'
import type { Store } from './store.js'

const ctx = { layout: DEFAULT_LAYOUT, kidId: DEFAULT_KID.id }
const MAX_TRIES = 5

/**
 * What a phone sends. `init` is that phone's data, used only if the server
 * has nothing yet (the first phone to connect becomes the starting copy).
 */
export interface SyncRequest {
  today: string
  init?: AppData
  changes?: Change[]
}

export interface SyncResponse {
  data: AppData | null
  version: number
}

export class SyncConflict extends Error {}

/** Applies a phone's changes to the shared copy, retrying if another phone saved first. */
export async function sync(store: Store, req: SyncRequest): Promise<SyncResponse> {
  for (let i = 0; i < MAX_TRIES; i++) {
    const { data: stored, version } = await store.get()
    const base = stored ?? req.init ?? null
    if (!base) return { data: null, version }
    let next = tidy(base, req.today)
    for (const change of req.changes ?? []) next = applyChange(next, ctx, change)
    if (next === stored) return { data: stored, version }
    if (await store.put(next, version)) return { data: next, version: version + 1 }
  }
  throw new SyncConflict('Too many saves at once. Try again.')
}

const DATE = /^\d{4}-\d{2}-\d{2}$/
const OPS = new Set(['ensure', 'cycle', 'setInStock', 'saveFood', 'deleteFood', 'setPacked'])

/** Checks the shape of a request body; returns null when it's not usable. */
export function parseRequest(body: unknown): SyncRequest | null {
  if (!body || typeof body !== 'object') return null
  const b = body as Record<string, unknown>
  if (typeof b.today !== 'string' || !DATE.test(b.today)) return null
  if (b.init !== undefined) {
    const init = b.init as Record<string, unknown> | null
    if (!init || !Array.isArray(init.foods) || !Array.isArray(init.plans)) return null
  }
  if (b.changes !== undefined) {
    if (!Array.isArray(b.changes) || b.changes.length > 50) return null
    for (const c of b.changes as Record<string, unknown>[]) {
      const op = c?.op as Record<string, unknown> | undefined
      if (typeof c?.seed !== 'number' || !op || !OPS.has(op.type as string)) return null
    }
  }
  return b as unknown as SyncRequest
}
