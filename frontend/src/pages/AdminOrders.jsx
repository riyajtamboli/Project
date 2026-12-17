import { useState } from 'react'
import { api, useApi } from '../api.js'
import { useShop } from '../shop.jsx'
import { ErrorNote, formatDate, Status, statusLabel, useSubmit, useTitle } from '../ui.jsx'

export default function AdminOrders() {
  const [status, setStatus] = useState('PLACED')
  const [page, setPage] = useState(0)
  const { data, error, loading, reload } = useApi(`/admin/orders?page=${page}${status && `&status=${status}`}`)
  useTitle('Manage orders')

  return (
    <>
      <h1>Orders</h1>
      <div className="filters">
        <div className="chips" role="group" aria-label="Order status">
          {['PLACED', 'SHIPPED', 'DELIVERED', 'CANCELLED', ''].map((s) => (
            <button
              key={s}
              aria-pressed={status === s}
              onClick={() => {
                setStatus(s)
                setPage(0)
              }}
            >
              {s === 'PLACED' ? 'To ship' : s ? statusLabel(s) : 'All'}
            </button>
          ))}
        </div>
        <button className="button quiet" onClick={reload}>Check for new orders</button>
      </div>
      <ErrorNote error={error} retry={reload} />
      {!data && loading && <p>Loading orders…</p>}
      {data?.items.length === 0 && (
        <p className="empty">{status === 'PLACED' ? 'Nothing to ship. New orders appear here.' : 'No orders here.'}</p>
      )}
      <ul className="admin-orders" aria-busy={loading}>
        {data?.items.map((o) => <AdminOrder key={o.id} order={o} onChange={reload} />)}
      </ul>
      {data?.totalPages > 1 && (
        <nav className="pager" aria-label="Pages">
          <button className="button quiet" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button>
          <span>Page {page + 1} of {data.totalPages}</span>
          <button className="button quiet" disabled={page + 1 >= data.totalPages} onClick={() => setPage(page + 1)}>Next</button>
        </nav>
      )}
    </>
  )
}

function AdminOrder({ order, onChange }) {
  const { money } = useShop()
  const { address } = order

  const { busy, error, submit } = useSubmit(async (event) => {
    const next = event.currentTarget.value
    if (next === 'CANCELLED' && !window.confirm(`Cancel order ${order.id}? Its items go back into stock.`)) return
    await api(`/admin/orders/${order.id}/status`, { method: 'PUT', body: { status: next } })
    onChange()
  })

  const action = (status, label, className) => (
    <button className={className} disabled={busy} value={status} onClick={submit}>{label}</button>
  )

  return (
    <li>
      <div>
        <strong>Order {order.id}</strong>
        <p className="muted">{formatDate(order.placedAt)}</p>
        <Status value={order.status} />
      </div>
      <ul>
        {order.items.map((i) => <li key={i.productId}>{i.quantity} × {i.productName}</li>)}
        <li><strong>{money(order.total)}</strong> cash on delivery{order.couponCode && `, coupon ${order.couponCode}`}</li>
      </ul>
      <address>
        {address.fullName}<br />{address.line}<br />{address.city}, {address.state} {address.pincode}<br />
        <a href={`tel:${address.phone}`}>{address.phone}</a><br />{order.customerEmail}
      </address>
      <div className="order-actions">
        {order.status === 'PLACED' && action('SHIPPED', 'Mark as shipped', 'button')}
        {order.status === 'SHIPPED' && action('DELIVERED', 'Mark as delivered', 'button')}
        {(order.status === 'PLACED' || order.status === 'SHIPPED') && action('CANCELLED', 'Cancel order', 'link')}
        <ErrorNote error={error} />
      </div>
    </li>
  )
}
