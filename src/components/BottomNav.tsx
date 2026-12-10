export type Tab = 'lunch' | 'foods'

interface Props {
  /** null when a screen outside the tabs is open (Family sharing). */
  tab: Tab | null
  onChange: (tab: Tab) => void
}

const TABS: { id: Tab; label: string; icon: string }[] = [
  // Lunch box: a box with a handle.
  { id: 'lunch', label: 'Lunch', icon: 'M4 9h16v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V9Zm5 0V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v3M12 9v12' },
  // List.
  { id: 'foods', label: 'Foods', icon: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01' },
]

export function BottomNav({ tab, onChange }: Props) {
  return (
    <nav className="bottom-nav" aria-label="Main">
      {TABS.map((t) => (
        <button
          key={t.id}
          type="button"
          className="bottom-nav-item"
          aria-current={tab === t.id ? 'page' : undefined}
          onClick={() => onChange(t.id)}
        >
          <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
            <path d={t.icon} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span>{t.label}</span>
        </button>
      ))}
    </nav>
  )
}
