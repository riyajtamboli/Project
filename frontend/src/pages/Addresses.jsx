import { useState } from 'react'
import AddressFields, { BLANK_ADDRESS } from '../AddressFields.jsx'
import { api, useApi } from '../api.js'
import { useShop } from '../shop.jsx'
import { ErrorNote, useSubmit, useTitle } from '../ui.jsx'

export default function Addresses() {
  const { session } = useShop()
  const { data: saved, error, reload } = useApi('/me/addresses')
  const [editing, setEditing] = useState(null) // { id, address }; a new address has no id
  useTitle('Saved Addresses')

  const done = () => {
    setEditing(null)
    reload()
  }

  return (
    <>
      <div className="title-row">
        <h1>Saved Addresses</h1>
        {!editing && <button className="button" onClick={() => setEditing({ address: { ...BLANK_ADDRESS, fullName: session.name } })}>Add address</button>}
      </div>
      <ErrorNote error={error} retry={reload} />
      {editing && <AddressForm key={editing.id ?? 'new'} {...editing} onDone={done} onCancel={() => setEditing(null)} />}
      {!saved && !error && <p>Loading addresses…</p>}
      {saved?.length === 0 && !editing && <p className="empty">No saved addresses. Add one to check out faster.</p>}
      <ul className="boxes">
        {saved?.map((s) => <SavedAddress key={s.id} saved={s} onEdit={() => setEditing(s)} onDeleted={done} />)}
      </ul>
    </>
  )
}

function AddressForm({ id, address, onDone, onCancel }) {
  const [value, setValue] = useState(address)
  const { busy, error, submit } = useSubmit(async () => {
    await api(id ? `/me/addresses/${id}` : '/me/addresses', { method: id ? 'PUT' : 'POST', body: value })
    onDone()
  })
  return (
    <form className="stack address-form" onSubmit={submit}>
      <h2>{id ? 'Edit address' : 'New address'}</h2>
      <AddressFields value={value} onChange={setValue} errors={error?.fields} />
      <ErrorNote error={error} />
      <div className="buy">
        <button className="button" disabled={busy}>Save address</button>
        <button type="button" className="button quiet" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}

function SavedAddress({ saved, onEdit, onDeleted }) {
  const { address: a } = saved
  const { busy, error, submit } = useSubmit(async () => {
    if (!window.confirm('Delete this address?')) return
    await api(`/me/addresses/${saved.id}`, { method: 'DELETE' })
    onDeleted()
  })
  return (
    <li>
      <address><strong>{a.fullName}</strong><br />{a.line}<br />{a.city}, {a.state} {a.pincode}<br />{a.phone}</address>
      <div className="line-actions">
        <button className="link" aria-label={`Edit address ${a.line}`} onClick={onEdit}>Edit</button>
        <button className="link" aria-label={`Delete address ${a.line}`} disabled={busy} onClick={submit}>Delete</button>
      </div>
      <ErrorNote error={error} />
    </li>
  )
}
