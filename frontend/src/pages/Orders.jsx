import { Link, useLocation, useParams } from 'react-router-dom'
import { api, useApi } from '../api.js'
import { useShop } from '../shop.jsx'
import { ErrorNote, formatDate, Status, Totals, useSubmit, useTitle } from '../ui.jsx'

export function Orders() {
  const { money } = useShop()
  const { data: orders, error, reload } = useApi('/orders')
  useTitle('Your orders')

  return (
    <>
      <h1>Your orders</h1>
      <ErrorNote error={error} retry={reload} />
      {!orders && !error && <p>Loading orders…</p>}
      {orders?.length === 0 && (
        <div className="empty">
          <p>You haven't ordered anything yet.</p>
          <Link className="button" to="/">See all products</Link>
        </div>
      )}
      <ul className="order-list">
        {orders?.map((o) => (
          <li key={o.id}>
            <Link to={`/orders/${o.id}`}>
              <span>
                <strong>Order {o.id}</strong>
                <span className="muted">{formatDate(o.placedAt)}</span>
              </span>
              <span className="order-items">{o.items.map((i) => i.productName).join(', ')}</span>
              <Status value={o.status} />
              <strong className="amount">{money(o.total)}</strong>
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}

export function OrderPage() {
  const { id } = useParams()
  const { state } = useLocation()
  const { money } = useShop()
  const { data: order, error, setData } = useApi(`/orders/${id}`)
  useTitle(`Order ${id}`)

  const cancel = useSubmit(async () => {
    if (!window.confirm('Cancel this order?')) return
    const updated = await api(`/orders/${id}/cancel`, { method: 'POST' })
    setData(() => updated)
  })

  if (error) return <ErrorNote error={error} />
  if (!order) return <p>Loading order…</p>

  const { address } = order
  return (
    <>
      <h1>{state?.justPlaced && order.status === 'PLACED' ? 'Thank you, your order is placed' : `Order ${order.id}`}</h1>
      <p className="order-meta"><Status value={order.status} /> Order {order.id}, {formatDate(order.placedAt)}</p>
      <div className="split">
        <section>
          <h2>Items</h2>
          <ul className="brief">
            {order.items.map((i) => (
              <li key={i.productId}><span>{i.quantity} × {i.productName}</span><span>{money(i.unitPrice * i.quantity)}</span></li>
            ))}
          </ul>
          <h2>Delivery address</h2>
          <address>
            {address.fullName}<br />{address.line}<br />{address.city}, {address.state} {address.pincode}<br />{address.phone}
          </address>
        </section>
        <aside className="summary">
          <Totals {...order} />
          {order.status !== 'CANCELLED' && <p>Cash on delivery</p>}
          <ErrorNote error={cancel.error} />
          {order.status === 'PLACED' && (
            <button className="button quiet" disabled={cancel.busy} onClick={cancel.submit}>Cancel order</button>
          )}
          <Link to="/orders">See all your orders</Link>
        </aside>
      </div>
    </>
  )
}
