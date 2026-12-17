import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { api, writeSession } from '../api.js'
import { useShop } from '../shop.jsx'
import { ErrorNote, Field, useSubmit, useTitle } from '../ui.jsx'

export default function SignIn({ register }) {
  const { session, loggedOut } = useShop()
  const { state } = useLocation()
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const title = register ? 'Create account' : 'Sign in'
  useTitle(title)
  useEffect(() => {
    loggedOut.current = false
  }, [loggedOut])

  const { busy, error, submit } = useSubmit(async () => {
    writeSession(await api(register ? '/auth/register' : '/auth/login', { method: 'POST', body: form }))
  })

  if (session) return <Navigate to={state?.from ?? (session.role === 'ADMIN' ? '/admin' : '/')} replace />

  const field = (name, label, props) => (
    <Field label={label} value={form[name]} onChange={(e) => setForm({ ...form, [name]: e.target.value })} error={error?.fields?.[name]} required {...props} />
  )

  return (
    <section className="narrow">
      <h1>{title}</h1>
      {state?.from === '/checkout' && <p>You need an account to order, so you can follow your delivery.</p>}
      <form className="stack" onSubmit={submit}>
        {register && field('name', 'Name', { autoComplete: 'name', maxLength: 100 })}
        {field('email', 'Email', { type: 'email', autoComplete: 'email' })}
        {field('password', 'Password', register
          ? { type: 'password', autoComplete: 'new-password', minLength: 8, maxLength: 72, hint: 'At least 8 characters' }
          : { type: 'password', autoComplete: 'current-password' })}
        <ErrorNote error={error} />
        <button className="button" disabled={busy}>{title}</button>
      </form>
      {register
        ? <p>Already have an account? <Link to="/sign-in" state={state}>Sign in</Link></p>
        : <p>New here? <Link to="/register" state={state}>Create account</Link></p>}
    </section>
  )
}
