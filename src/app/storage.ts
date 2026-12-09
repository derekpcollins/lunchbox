import type { AppData } from './state'

// Minimal IndexedDB key-value store. Everything lives on this device.
const DB_NAME = 'lunchbox'
const STORE = 'kv'
// Bump when the saved shape changes incompatibly (v2: per-food weekly limits).
const KEY = 'data-v2'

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
