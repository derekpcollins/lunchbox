import { useEffect, useState } from 'react'
import './App.css'
import { useLunchbox } from './app/useLunchbox'
import { BottomNav, type Tab } from './components/BottomNav'
import { Notice } from './components/Notice'
import { FoodsScreen } from './screens/FoodsScreen'
import { LunchScreen } from './screens/LunchScreen'

function tabFromHash(): Tab {
  // An invite link (#join=…) opens on the Lunch tab.
  return window.location.hash === '#foods' ? 'foods' : 'lunch'
}

function App() {
  const lb = useLunchbox()
  const [tab, setTab] = useState<Tab>(tabFromHash)

  // The tab lives in the URL hash so reload and the back button keep your place.
  useEffect(() => {
    const onHash = () => setTab(tabFromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const go = (next: Tab) => {
    if (next === tab) return
    window.location.hash = next === 'foods' ? 'foods' : ''
  }

  return (
    <>
      {tab === 'lunch' ? <LunchScreen lb={lb} /> : <FoodsScreen lb={lb} />}
      <Notice message={lb.notice} onDone={lb.clearNotice} />
      <BottomNav tab={tab} onChange={go} />
    </>
  )
}

export default App
