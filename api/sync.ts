import { codeMatches } from '../src/server/auth.js'
import { memoryStore, upstashStore, type Store } from '../src/server/store.js'
import { parseRequest, sync, SyncConflict } from '../src/server/sync.js'

let local: Store | undefined

// Upstash added through the Vercel Marketplace sets one of these pairs.
function store(): Store | null {
  const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN
  // Production and preview share one database, so each keeps its own copy.
  if (url && token) return upstashStore(url, token, process.env.VERCEL_ENV ?? 'local')
  // Outside Vercel (local dev), one in-memory copy for as long as the server runs.
  return process.env.VERCEL ? null : (local ??= memoryStore())
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  })
}

/** POST /api/sync with header `x-household-code`. Body: { today, init?, changes? }. */
export async function POST(request: Request): Promise<Response> {
  if (!process.env.SYNC_CODE) return json({ error: 'Sync is not set up yet.' }, 503)
  if (!codeMatches(request.headers.get('x-household-code'), process.env.SYNC_CODE))
    return json({ error: 'That household code is not right.' }, 401)
  const s = store()
  if (!s) return json({ error: 'Sync storage is not connected yet.' }, 503)
  const req = parseRequest(await request.json().catch(() => null))
  if (!req) return json({ error: 'Bad request.' }, 400)
  try {
    return json(await sync(s, req))
  } catch (e) {
    if (e instanceof SyncConflict) return json({ error: e.message }, 409)
    console.error('sync failed', e instanceof Error ? e.message : 'unknown')
    return json({ error: 'Sync failed. Try again.' }, 500)
  }
}
