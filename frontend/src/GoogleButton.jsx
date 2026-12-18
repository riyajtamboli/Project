import { useEffect, useRef, useState } from 'react'
import { Box } from '@mantine/core'
import { api, writeSession } from './api.js'
import { ErrorNote, useSubmit } from './ui.jsx'

const SCRIPT = 'https://accounts.google.com/gsi/client'
let loading

/** Loads Google's sign-in script once, only on pages that show the button. */
function loadGoogle() {
  loading ??= new Promise((resolve, reject) => {
    const script = Object.assign(document.createElement('script'), { src: SCRIPT, async: true })
    script.onload = () => resolve(window.google)
    script.onerror = () => {
      loading = null
      reject(new Error("Google's sign-in didn't load. Check your connection, or sign in with your email."))
    }
    document.head.append(script)
  })
  return loading
}

/** Google's own button: Google's rules say it must look like theirs. Shown only when the owner set a client ID. */
export default function GoogleButton({ clientId, register }) {
  const holder = useRef(null)
  const [loadError, setLoadError] = useState(null)
  const { error, submit } = useSubmit(async (credential) => {
    writeSession(await api('/auth/google', { method: 'POST', body: { credential } }))
  })
  const signIn = useRef(submit)
  signIn.current = submit

  useEffect(() => {
    let gone = false
    loadGoogle().then((google) => {
      if (gone || !holder.current) return
      google.accounts.id.initialize({ client_id: clientId, callback: ({ credential }) => signIn.current(credential) })
      google.accounts.id.renderButton(holder.current, {
        theme: 'outline',
        size: 'large',
        shape: 'pill',
        text: register ? 'signup_with' : 'continue_with',
        width: Math.min(holder.current.offsetWidth, 400),
      })
    }, (e) => !gone && setLoadError(e))
    return () => { gone = true }
  }, [clientId, register])

  return (
    <>
      <Box ref={holder} mih={44} style={{ display: 'flex', justifyContent: 'center' }} />
      <ErrorNote error={loadError ?? error} />
    </>
  )
}
