import type { AppData } from './state'

// Minimal IndexedDB key-value store: this device's copy of the data, plus the household code.
const DB_NAME = 'lunchbox'
const STORE = 'kv'
// Bump when the saved shape changes incompatibly (v3: no packed flag).
const KEY = 'data-v3'

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function withStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode)
    const req = run(tx.objectStore(STORE))
    tx.oncomplete = () => {
      db.close()
      resolve(req.result)
    }
    tx.onerror = () => reject(tx.error)
  })
}

export async function loadData(): Promise<AppData | undefined> {
  try {
    return (await withStore<AppData | undefined>('readonly', (s) => s.get(KEY))) ?? undefined
  } catch {
    return undefined // Private mode or storage blocked: start fresh, in memory only.
  }
}

export async function saveData(data: AppData): Promise<void> {
  try {
    await withStore('readwrite', (s) => s.put(data, KEY))
  } catch {
    // Storage unavailable; the app keeps working for this session.
  }
}

const CODE_KEY = 'household-code'

export async function loadCode(): Promise<string | null> {
  try {
    return (await withStore<string | undefined>('readonly', (s) => s.get(CODE_KEY))) ?? null
  } catch {
    return null
  }
}

export async function saveCode(code: string | null): Promise<void> {
  try {
    if (code) await withStore('readwrite', (s) => s.put(code, CODE_KEY))
    else await withStore('readwrite', (s) => s.delete(CODE_KEY))
  } catch {
    // Storage unavailable; the code lasts for this session only.
  }
}

/**
 * Asks the browser not to clear our data when space runs low or the site
 * hasn't been visited for a while. Safari also keeps data for apps added to
 * the Home Screen. Safe to call repeatedly; failure is harmless.
 */
export async function requestPersistence(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false
    if (await navigator.storage.persisted()) return true
    return await navigator.storage.persist()
  } catch {
    return false
  }
}
