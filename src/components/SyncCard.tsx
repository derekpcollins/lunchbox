import { useState, type FormEvent } from 'react'
import type { Lunchbox } from '../app/useLunchbox'

function ago(when: Date | null): string {
  if (!when) return ''
  const mins = Math.round((Date.now() - when.getTime()) / 60_000)
  return mins < 1 ? 'just now' : mins === 1 ? '1 minute ago' : mins < 60 ? `${mins} minutes ago` : 'over an hour ago'
}

function statusText(sync: Lunchbox['sync']): string {
  switch (sync.state) {
    case 'syncing':
      return 'Syncing…'
    case 'offline':
      return "Offline. Showing the last saved copy; changes need a connection."
    case 'badCode':
      return "The household code changed. Disconnect, then paste a new invite link."
    case 'error':
      return "Couldn't reach the server. It'll try again shortly."
    default:
      return `Synced ${ago(sync.lastSynced)}`
  }
}

/** Joining the household, and inviting someone else once joined. */
export function SyncCard({ sync }: { sync: Lunchbox['sync'] }) {
  const [input, setInput] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const [confirmOff, setConfirmOff] = useState(false)

  if (!sync.connected) {
    const submit = async (e: FormEvent) => {
      e.preventDefault()
      setBusy(true)
      setError(await sync.connect(input))
      setBusy(false)
    }
    return (
      <form className="box sync-card" onSubmit={submit}>
        <h2 className="sync-title">Share with family</h2>
        <p className="sync-text">Keep foods, stock and lunches the same on every phone. Paste the invite link you were sent, or type the household code.</p>
        <label className="visually-hidden" htmlFor="household-code">
          Invite link or household code
        </label>
        <input
          id="household-code"
          className="text-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Invite link or household code"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          autoComplete="off"
        />
        {error && (
          <p className="sync-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="sheet-action" disabled={busy || !input.trim()}>
          {busy ? 'Connecting…' : 'Connect'}
        </button>
      </form>
    )
  }

  const invite = async () => {
    if (!sync.invite) return
    const text = 'Tap to share our Lunchbox:'
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Lunchbox', text, url: sync.invite })
        return
      }
      await navigator.clipboard.writeText(sync.invite)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      // Share sheet dismissed; nothing to do.
    }
  }

  return (
    <section className="box sync-card" aria-labelledby="sync-title">
      <h2 className="sync-title" id="sync-title">
        Shared with family
      </h2>
      <p className={`sync-text${sync.state === 'badCode' || sync.state === 'error' ? ' sync-error' : ''}`} role="status">
        {statusText(sync)}
      </p>
      {confirmOff ? (
        <>
          <p className="sync-text">This phone keeps its current copy but stops getting updates.</p>
          <div className="danger-actions">
            <button type="button" className="sheet-action sheet-action--cancel" onClick={() => setConfirmOff(false)}>
              Cancel
            </button>
            <button type="button" className="sheet-action sheet-action--danger" onClick={sync.disconnect}>
              Disconnect
            </button>
          </div>
        </>
      ) : (
        <div className="sync-actions">
          <button type="button" className="sheet-action" onClick={invite}>
            {copied ? 'Link copied' : 'Send invite link'}
          </button>
          <button type="button" className="link-button" onClick={() => setConfirmOff(true)}>
            Disconnect this phone
          </button>
        </div>
      )}
    </section>
  )
}
