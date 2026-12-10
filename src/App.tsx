import { useEffect, useRef, useState } from 'react'
import './App.css'
import { useLunchbox } from './app/useLunchbox'
import { BottomNav, type Tab } from './components/BottomNav'
import { Notice } from './components/Notice'
import { FamilyScreen } from './screens/FamilyScreen'
import { FoodsScreen } from './screens/FoodsScreen'
import { LunchScreen } from './screens/LunchScreen'

type View = Tab | 'family'

function viewFromHash(): View {
  // An invite link (#join=…) opens on the Lunch tab.
  if (window.location.hash === '#family') return 'family'
  return window.location.hash === '#foods' ? 'foods' : 'lunch'
}

function App() {
  const lb = useLunchbox()
  const [view, setView] = useState<View>(viewFromHash)
  /** Whether Family sharing was opened from inside the app, so Done can go back. */
  const openedInApp = useRef(false)

  // The view lives in the URL hash so reload and the back button keep your place.
  useEffect(() => {
    const onHash = () => setView(viewFromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const go = (next: Tab) => {
    if (next === view) return
    window.location.hash = next === 'foods' ? 'foods' : ''
  }

  const openFamily = () => {
    openedInApp.current = true
    window.location.hash = 'family'
  }

  const closeFamily = () => {
    if (openedInApp.current) {
      openedInApp.current = false
      history.back()
    } else {
      window.location.hash = ''
    }
  }

  return (
    <>
      {view === 'family' ? (
        <FamilyScreen lb={lb} onDone={closeFamily} />
      ) : view === 'lunch' ? (
        <LunchScreen lb={lb} onFamily={openFamily} />
      ) : (
        <FoodsScreen lb={lb} onFamily={openFamily} />
      )}
      <Notice message={lb.notice} onDone={lb.clearNotice} />
      <BottomNav tab={view === 'family' ? null : view} onChange={go} />
    </>
  )
}

export default App
