import { useState } from 'react'
import { api, useApi } from '../api.js'
import { useShop } from '../shop.jsx'
import { ErrorNote, Field, formatDay, useSubmit, useTitle } from '../ui.jsx'

const BLANK = { code: '', percentOff: '', minimumOrder: '0', lastDay: '' }

export default function AdminCoupons() {
  const { data: coupons, error: loadError, reload } = useApi('/admin/coupons')
  const [form, setForm] = useState(BLANK)
  useTitle('Manage coupons')

  const { busy, error, submit } = useSubmit(async () => {
    await api('/admin/coupons', { method: 'POST', body: { ...form, lastDay: form.lastDay || null } })
    setForm(BLANK)
    reload()
  })

  const field = (name, label, props) => (
    <Field label={label} value={form[name]} onChange={(e) => setForm({ ...form, [name]: e.target.value })} error={error?.fields?.[name]} {...props} />
  )

  return (
    <>
      <h1>Coupons</h1>
      <div className="split">
        <section>
          <ErrorNote error={loadError} retry={reload} />
          {coupons?.length === 0 && <p>No coupons yet. Customers see the ones you create here.</p>}
          {coupons?.length > 0 && (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Code</th><th className="num">Discount</th><th className="num">Minimum order</th><th>Last day</th><th>Status</th></tr></thead>
                <tbody>{coupons.map((c) => <CouponRow key={c.id} coupon={c} onChange={reload} />)}</tbody>
              </table>
            </div>
          )}
        </section>
        <form className="summary" onSubmit={submit}>
          <h2>New coupon</h2>
          {field('code', 'Code', { required: true, pattern: '[A-Za-z0-9]{3,20}', title: '3 to 20 letters and numbers', hint: 'For example SAVE10' })}
          {field('percentOff', 'Percent off', { required: true, type: 'number', min: 1, max: 90 })}
          {field('minimumOrder', 'Minimum order', { required: true, type: 'number', min: 0, step: '0.01' })}
          {field('lastDay', 'Last day (optional)', { type: 'date' })}
          <ErrorNote error={error} />
          <button className="button" disabled={busy}>Create coupon</button>
        </form>
      </div>
    </>
  )
}

function CouponRow({ coupon: c, onChange }) {
  const { money } = useShop()
  const { busy, error, submit } = useSubmit(async () => {
    await api(`/admin/coupons/${c.id}/active`, { method: 'PUT', body: { active: !c.active } })
    onChange()
  })
  return (
    <tr>
      <td><strong>{c.code}</strong></td>
      <td className="num">{c.percentOff}%</td>
      <td className="num">{money(c.minimumOrder)}</td>
      <td>{c.lastDay ? formatDay(c.lastDay) : 'No end'}</td>
      <td>
        {!c.active ? 'Off' : c.usable ? 'On' : 'Ended'}{' '}
        <button className="link" aria-label={`Turn ${c.active ? 'off' : 'on'} ${c.code}`} disabled={busy} onClick={submit}>Turn {c.active ? 'off' : 'on'}</button>
        <ErrorNote error={error} />
      </td>
    </tr>
  )
}
