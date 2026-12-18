import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { writeSession } from '../api.js'
import { useShop } from '../shop.jsx'
import { Loading } from '../ui.jsx'

const decode = (text) => {
  const bytes = Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}

/** Where Facebook sign-in lands: the server puts the sign-in after # in the address, and this page keeps it. */
export default function FacebookReturn() {
  const { session } = useShop()
  // Read once: the address is cleared straight after.
  const [landing] = useState(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1))
    try {
      return { session: JSON.parse(decode(hash.get('session') ?? '')), to: decode(hash.get('to') ?? '') }
    } catch {
      return { session: null, to: '' }
    }
  })

  useEffect(() => {
    // Off the address bar and out of the history at once, so the sign-in can't be copied from there.
    if (window.location.hash) window.history.replaceState(window.history.state, '', window.location.pathname)
    if (landing.session?.token) writeSession(landing.session)
  }, [landing])

  const { to } = landing
  if (session) return <Navigate to={to.startsWith('/') && !to.startsWith('//') ? to : session.role === 'ADMIN' ? '/admin' : '/'} replace />
  if (!landing.session?.token) return <Navigate to="/sign-in?facebook=failed" replace />
  return <Loading what="your account" rows={1} height={120} />
}
