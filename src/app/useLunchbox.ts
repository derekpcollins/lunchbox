import { useCallback, useEffect, useRef, useState } from 'react'
import { localToday } from '../domain/dates'
import { DEFAULT_KID, DEFAULT_LAYOUT } from '../domain/seed'
import type { Food } from '../domain/types'
import { applyChange, tidy, type Change, type Op } from './ops'
import { freshData, plannableDays, type AppData } from './state'
import { loadCode, loadData, requestPersistence, saveCode, saveData } from './storage'
import { callSync, codeFromInvite, failureMessage, inviteLink, type SyncFailure } from './syncClient'

const ctx = { layout: DEFAULT_LAYOUT, kidId: DEFAULT_KID.id }
/** How often to fetch the other phone's changes while the app is open. */
const REFRESH_MS = 60_000

export type SyncState = 'off' | 'syncing' | 'synced' | 'offline' | 'badCode' | 'error'

function stateFor(reason: SyncFailure): SyncState {
  return reason === 'offline' ? 'offline' : reason === 'badCode' ? 'badCode' : 'error'
}

const randomSeed = () => Math.floor(Math.random() * 2 ** 32)

export function useLunchbox() {
  const [data, setData] = useState<AppData | null>(null)
  const [code, setCode] = useState<string | null>(null)
  const [sync, setSync] = useState<SyncState>('off')
  const [lastSynced, setLastSynced] = useState<Date | null>(null)
  /** A message to show briefly after something went wrong. */
  const [notice, setNotice] = useState<string | null>(null)
  const today = localToday()
  const days = plannableDays(today)

  // Refs, so async callbacks always see the latest values.
  const dataRef = useRef<AppData | null>(null)
  const codeRef = useRef<string | null>(null)
  /** The last copy the server confirmed; what a failed change rolls back to. */
  const serverRef = useRef<AppData | null>(null)
  /** Requests run one at a time, in order. */
  const queue = useRef<Promise<void>>(Promise.resolve())
  const pending = useRef(0)

  const show = useCallback((next: AppData) => {
    dataRef.current = next
    setData(next)
    void saveData(next)
  }, [])

  /** Sends changes (or none, to fetch) after any earlier requests finish. */
  const send = useCallback(
    (changes: Change[], init?: AppData) => {
      const c = codeRef.current
      if (!c) return
      pending.current++
      setSync('syncing')
      queue.current = queue.current.then(async () => {
        const out = await callSync(c, { today, changes, init })
        pending.current--
        if (codeRef.current !== c) return // disconnected meanwhile
        if (out.ok) {
          // The server has no copy (e.g. storage was reset): this phone's copy, which
          // already includes these changes, becomes the shared one.
          if (!out.result.data && !init && dataRef.current) {
            pending.current++
            const seed = await callSync(c, { today, init: dataRef.current })
            pending.current--
            if (seed.ok && seed.result.data) out.result.data = seed.result.data
          }
          if (out.result.data) serverRef.current = out.result.data
          // Wait for the last queued request before showing the server's copy,
          // so quick taps don't flicker back and forth.
          if (pending.current === 0 && serverRef.current) show(serverRef.current)
          setSync('synced')
          setLastSynced(new Date())
          return
        }
        setSync(stateFor(out.reason))
        // Opening a day offline just shows a local suggestion; anything else is undone.
        const userChange = changes.some((ch) => ch.op.type !== 'ensure')
        if (userChange) {
          if (serverRef.current) show(serverRef.current)
          setNotice(failureMessage(out.reason))
        }
      })
    },
    [today, show],
  )

  const refresh = useCallback(() => send([]), [send])

  /** Connects to the household. Resolves to an error message, or null when it worked. */
  const connect = useCallback(
    async (input: string): Promise<string | null> => {
      const c = codeFromInvite(input)
      if (!c) return 'Paste the invite link or type the household code.'
      setSync('syncing')
      // This phone's data becomes the shared copy only if there isn't one yet.
      const out = await callSync(c, { today, init: dataRef.current ?? undefined })
      if (!out.ok) {
        setSync(codeRef.current ? stateFor(out.reason) : 'off')
        return out.reason === 'offline' ? "You're offline. Connect to the internet and try again." : failureMessage(out.reason)
      }
      codeRef.current = c
      setCode(c)
      void saveCode(c)
      if (out.result.data) {
        serverRef.current = out.result.data
        show(out.result.data)
      }
      setSync('synced')
      setLastSynced(new Date())
      return null
    },
    [today, show],
  )

  const disconnect = useCallback(() => {
    codeRef.current = null
    serverRef.current = null
    setCode(null)
    setSync('off')
    void saveCode(null)
  }, [])

  // Load this phone's copy, then catch up with the household (or join from an invite link).
  useEffect(() => {
    let cancelled = false
    void requestPersistence()
    Promise.all([loadData(), loadCode()]).then(([saved, savedCode]) => {
      if (cancelled) return
      const loaded = tidy(saved ?? freshData(), today)
      show(loaded)
      const invited = window.location.hash.startsWith('#join=') ? codeFromInvite(window.location.hash) : null
      if (invited) {
        history.replaceState(null, '', window.location.pathname) // keep the code out of the address bar
        void connect(invited).then((err) => err && setNotice(err))
      } else if (savedCode) {
        codeRef.current = savedCode
        setCode(savedCode)
        serverRef.current = loaded
        refresh()
      }
    })
    return () => {
      cancelled = true
    }
  }, [today, show, connect, refresh])

  // An invite link opened while the app is already open only changes the hash.
  useEffect(() => {
    const onHash = () => {
      if (!window.location.hash.startsWith('#join=')) return
      const invited = codeFromInvite(window.location.hash)
      history.replaceState(null, '', window.location.pathname)
      if (invited) void connect(invited).then((err) => err && setNotice(err))
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [connect])

  // Pick up the other phone's changes when the app comes back to the front, and every minute.
  useEffect(() => {
    if (!code) return
    const onVisible = () => document.visibilityState === 'visible' && refresh()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', refresh)
    const timer = window.setInterval(onVisible, REFRESH_MS)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', refresh)
      window.clearInterval(timer)
    }
  }, [code, refresh])

  /** Applies a change here right away, then sends it to the household. */
  const change = useCallback(
    (op: Op) => {
      const current = dataRef.current
      if (!current) return
      const ch: Change = { op, seed: randomSeed() }
      const next = applyChange(current, ctx, ch)
      if (next === current) return
      show(next)
      send([ch])
    },
    [show, send],
  )

  const [day1, day2] = days
  const pack = useCallback((date: string) => change({ type: 'setPacked', date, packed: true }), [change])
  const unpack = useCallback((date: string) => change({ type: 'setPacked', date, packed: false }), [change])
  const ensure = useCallback((date: string) => change({ type: 'ensure', date }), [change])
  const cycle = useCallback((date: string, sectionId: string) => change({ type: 'cycle', date, sectionId }), [change])
  const markOut = useCallback(
    (foodId: string, date: string) => change({ type: 'setInStock', foodId, inStock: false, date }),
    [change],
  )
  const restock = useCallback((foodId: string) => change({ type: 'setInStock', foodId, inStock: true }), [change])
  const upsertFood = useCallback(
    (food: Food) => change({ type: 'saveFood', food, recheck: [day1, day2] }),
    [change, day1, day2],
  )
  const removeFood = useCallback(
    (foodId: string) => change({ type: 'deleteFood', foodId, recheck: [day1, day2] }),
    [change, day1, day2],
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
    pack,
    unpack,
    sync: {
      state: sync,
      connected: code !== null,
      lastSynced,
      invite: code ? inviteLink(window.location.origin, code) : null,
      connect,
      disconnect,
      refresh,
    },
    notice,
    clearNotice: useCallback(() => setNotice(null), []),
  }
}

export type Lunchbox = ReturnType<typeof useLunchbox>
