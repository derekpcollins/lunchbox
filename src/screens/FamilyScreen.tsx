import type { Lunchbox } from '../app/useLunchbox'
import { SyncCard } from '../components/SyncCard'

export function FamilyScreen({ lb, onDone }: { lb: Lunchbox; onDone: () => void }) {
  return (
    <main>
      <header className="app-header screen-header">
        <button type="button" className="header-action header-action--left" onClick={onDone}>
          Done
        </button>
        <h1 className="app-date">Family sharing</h1>
      </header>
      <SyncCard sync={lb.sync} />
      {!lb.sync.connected && (
        <p className="screen-note">
          On iPhone, invite links open in Safari. To join in the Home Screen app, press and hold the link, tap Copy, then paste it here.
        </p>
      )}
    </main>
  )
}
