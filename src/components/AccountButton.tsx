import type { SyncState } from '../app/useLunchbox'

/** Top-left person icon that opens Family sharing. A dot means it needs attention. */
export function AccountButton({ state, onOpen }: { state: SyncState; onOpen: () => void }) {
  const attention = state === 'off' || state === 'badCode' || state === 'error'
  const label = state === 'off' ? 'Family sharing (not connected)' : attention ? 'Family sharing (needs attention)' : 'Family sharing'
  return (
    <button type="button" className="account-button" onClick={onOpen} aria-label={label} title="Family sharing">
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
        <circle cx="12" cy="8" r="4" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M4 20c0-4 3.6-6 8-6s8 2 8 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
      {attention && <span className="account-dot" aria-hidden="true" />}
    </button>
  )
}
