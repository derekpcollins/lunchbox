import type { Change } from './ops'
import type { AppData } from './state'

export interface SyncResult {
  data: AppData | null
  version: number
}

/** Why a sync didn't go through. */
export type SyncFailure = 'offline' | 'badCode' | 'notSetUp' | 'error'

export type SyncOutcome = { ok: true; result: SyncResult } | { ok: false; reason: SyncFailure }

/** Sends this phone's changes (or nothing, to just fetch) and gets the shared copy back. */
export async function callSync(
  code: string,
  body: { today: string; init?: AppData; changes?: Change[] },
): Promise<SyncOutcome> {
  let res: Response
  try {
    res = await fetch('/api/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-household-code': code },
      body: JSON.stringify(body),
    })
  } catch {
    return { ok: false, reason: 'offline' }
  }
  if (res.status === 401) return { ok: false, reason: 'badCode' }
  if (res.status === 503) return { ok: false, reason: 'notSetUp' }
  if (!res.ok) return { ok: false, reason: 'error' }
  try {
    return { ok: true, result: (await res.json()) as SyncResult }
  } catch {
    return { ok: false, reason: 'error' }
  }
}

const JOIN = '#join='

/** The link to text to someone so their phone joins this household. */
export function inviteLink(origin: string, code: string): string {
  return `${origin}/${JOIN}${encodeURIComponent(code)}`
}

/**
 * Reads a household code from an invite link or from the code itself.
 * The code sits after `#`, which browsers never send to a server.
 */
export function codeFromInvite(input: string): string | null {
  const text = input.trim()
  const at = text.indexOf(JOIN)
  if (at >= 0) {
    try {
      return decodeURIComponent(text.slice(at + JOIN.length)).trim() || null
    } catch {
      return null
    }
  }
  if (/^https?:\/\//i.test(text)) return null // a link without a code in it
  return text || null
}

export function failureMessage(reason: SyncFailure): string {
  switch (reason) {
    case 'offline':
      return "You're offline, so that change wasn't saved."
    case 'badCode':
      return "That household code isn't right."
    case 'notSetUp':
      return "Sync isn't set up on the server yet."
    case 'error':
      return "Couldn't reach the server. Try again."
  }
}
