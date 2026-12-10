import { useEffect } from 'react'

/** A short message above the bottom nav that goes away on its own. */
export function Notice({ message, onDone }: { message: string | null; onDone: () => void }) {
  useEffect(() => {
    if (!message) return
    const t = window.setTimeout(onDone, 4000)
    return () => window.clearTimeout(t)
  }, [message, onDone])
  if (!message) return null
  return (
    <div className="notice" role="alert" onClick={onDone}>
      {message}
    </div>
  )
}
