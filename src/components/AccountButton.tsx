import type { SyncState } from '../app/useLunchbox'

/** Top-left two-person icon that opens Family sharing. A dot means it needs attention. */
export function AccountButton({ state, onOpen }: { state: SyncState; onOpen: () => void }) {
  const attention = state === 'off' || state === 'badCode' || state === 'error'
  const label = state === 'off' ? 'Family sharing (not connected)' : attention ? 'Family sharing (needs attention)' : 'Family sharing'
  return (
    <button type="button" className="account-button" onClick={onOpen} aria-label={label} title="Family sharing">
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
        {/* Two people: this opens Family sharing. */}
        <circle cx="9" cy="8.5" r="3.5" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M2.5 20c0-3.6 2.9-5.5 6.5-5.5s6.5 1.9 6.5 5.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        <path d="M15 5.2a3.5 3.5 0 0 1 0 6.6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        <path d="M17.5 14.8c2.4.6 4 2.3 4 5.2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
      {attention && <span className="account-dot" aria-hidden="true" />}
    </button>
  )
}
