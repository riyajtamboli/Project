import { useState } from 'react'
import { api } from '../api.js'
import { useShop } from '../shop.jsx'
import { ErrorNote, Field, useSubmit, useTitle } from '../ui.jsx'

const BLANK = { currentPassword: '', newPassword: '' }

export default function Account() {
  const { session, signOut } = useShop()
  const [form, setForm] = useState(BLANK)
  const [saved, setSaved] = useState(false)
  useTitle('Account')

  const { busy, error, submit } = useSubmit(async () => {
    setSaved(false)
    await api('/auth/password', { method: 'PUT', body: form })
    setForm(BLANK)
    setSaved(true)
  })

  const field = (name, label, props) => (
    <Field label={label} type="password" value={form[name]} onChange={(e) => setForm({ ...form, [name]: e.target.value })} error={error?.fields?.[name]} required {...props} />
  )

  return (
    <section className="narrow">
      <h1>Account</h1>
      <p>{session.name}<br />{session.email}</p>
      <button className="button quiet" onClick={signOut}>Sign out</button>
      <h2>Change password</h2>
      <form className="stack" onSubmit={submit}>
        {field('currentPassword', 'Current password', { autoComplete: 'current-password' })}
        {field('newPassword', 'New password', { autoComplete: 'new-password', minLength: 8, maxLength: 72, hint: 'At least 8 characters' })}
        <ErrorNote error={error} />
        {saved && <p role="status"><strong>Password changed.</strong></p>}
        <button className="button" disabled={busy}>Change password</button>
      </form>
    </section>
  )
}
