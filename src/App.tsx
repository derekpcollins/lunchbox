import { APP_NAME, TAGLINE } from './appInfo'

function App() {
  return (
    <main>
      <h1 style={{ fontSize: 'var(--font-size-xl)', margin: 0 }}>{APP_NAME}</h1>
      <p style={{ color: 'var(--color-text-muted)' }}>{TAGLINE}</p>
    </main>
  )
}

export default App
