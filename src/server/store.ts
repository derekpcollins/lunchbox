import type { AppData } from '../app/state.js'

export interface Stored {
  data: AppData | null
  /** Goes up by one on every save. 0 means nothing saved yet. */
  version: number
}

/** Where the household's shared copy lives. */
export interface Store {
  get(): Promise<Stored>
  /** Saves only if the stored version is still `expected`; returns false otherwise. */
  put(data: AppData, expected: number): Promise<boolean>
}

/** In-memory store for tests and local development. */
export function memoryStore(initial: Stored = { data: null, version: 0 }): Store {
  let current = initial
  return {
    async get() {
      return current
    },
    async put(data, expected) {
      if (current.version !== expected) return false
      current = { data, version: expected + 1 }
      return true
    },
  }
}


// Sets both keys only if the version hasn't moved, in one atomic step.
const PUT_SCRIPT = `
if (redis.call('GET', KEYS[2]) or '0') == ARGV[1] then
  redis.call('SET', KEYS[1], ARGV[2])
  redis.call('SET', KEYS[2], ARGV[3])
  return 1
end
return 0`

/**
 * Upstash Redis over its REST API (no client library needed). `space` keeps
 * production and preview apart, since they share one database.
 */
export function upstashStore(url: string, token: string, space: string): Store {
  const DOC_KEY = `lunchbox:${space}:data`
  const VERSION_KEY = `lunchbox:${space}:version`
  async function command(args: (string | number)[]): Promise<unknown> {
    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
    })
    if (!res.ok) throw new Error(`Redis request failed (${res.status})`)
    const body = (await res.json()) as { result?: unknown; error?: string }
    if (body.error) throw new Error('Redis returned an error')
    return body.result
  }
  return {
    async get() {
      const [doc, version] = (await command(['MGET', DOC_KEY, VERSION_KEY])) as [string | null, string | null]
      return { data: doc ? (JSON.parse(doc) as AppData) : null, version: Number(version ?? 0) }
    },
    async put(data, expected) {
      const ok = await command(['EVAL', PUT_SCRIPT, 2, DOC_KEY, VERSION_KEY, String(expected), JSON.stringify(data), String(expected + 1)])
      return ok === 1
    },
  }
}
