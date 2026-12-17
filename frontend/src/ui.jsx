import { useEffect, useId, useState } from 'react'
import { MAX_QUANTITY, useShop } from './shop.jsx'

export function useTitle(title) {
  const { config } = useShop()
  useEffect(() => {
    document.title = title ? `${title} · ${config.name}` : config.name
  }, [title, config.name])
}

/** Runs a form's save action and keeps track of "busy" and any error. */
export function useSubmit(action) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  async function submit(event) {
    event?.preventDefault()
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await action(event)
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, submit }
}

export function Field({ label, error, hint, as: Control = 'input', wide, ...props }) {
  const id = useId()
  return (
    <div className={wide ? 'field wide' : 'field'}>
      <label htmlFor={id}>{label}</label>
      <Control
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? `${id}-note` : undefined}
        {...props}
      />
      {(error || hint) && (
        <p id={`${id}-note`} className={error ? 'note bad' : 'note'}>{error || hint}</p>
      )}
    </div>
  )
}

export function ErrorNote({ error, retry }) {
  if (!error) return null
  return (
    <div className="alert" role="alert">
      <p>{error.message}</p>
      {retry && <button className="button quiet" onClick={retry}>Try again</button>}
    </div>
  )
}

export function Quantity({ value, max, onChange, name }) {
  return (
    <div className="quantity" role="group" aria-label={`Quantity of ${name}`}>
      <button type="button" aria-label="One fewer" disabled={value <= 1} onClick={() => onChange(value - 1)}>−</button>
      <span aria-live="polite">{value}</span>
      <button type="button" aria-label="One more" disabled={value >= Math.min(max, MAX_QUANTITY)} onClick={() => onChange(value + 1)}>+</button>
    </div>
  )
}

/** A product's photo, or its first letter when it has none. */
export function Photo({ product }) {
  if (product.imageUrl) return <img src={product.imageUrl} alt="" loading="lazy" />
  return <span className="no-photo" aria-hidden="true">{product.name[0]}</span>
}

/** How many are left, or "Out of stock". */
export function Stock({ count }) {
  if (count === 0) return <span className="stock out">Out of stock</span>
  return <span className={count <= 5 ? 'stock few' : 'stock'}>{count <= 5 ? `Only ${count} left` : `${count} in stock`}</span>
}

const STATUS = {
  PLACED: 'Order placed',
  SHIPPED: 'Shipped',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
}

export const statusLabel = (status) => STATUS[status]

export function Status({ value }) {
  return <span className={`status ${value.toLowerCase()}`}>{STATUS[value]}</span>
}

export function Totals({ subtotal, discount, couponCode, deliveryFee, total }) {
  const { money } = useShop()
  return (
    <dl className="totals">
      <div><dt>Items</dt><dd>{money(subtotal)}</dd></div>
      {discount > 0 && <div><dt>Coupon{couponCode && ` ${couponCode}`}</dt><dd>−{money(discount)}</dd></div>}
      <div><dt>Delivery</dt><dd>{deliveryFee ? money(deliveryFee) : 'Free'}</dd></div>
      <div className="grand"><dt>Total</dt><dd>{money(total)}</dd></div>
    </dl>
  )
}

export const formatDay = (day) =>
  new Date(`${day}T00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

export const formatDate = (iso) =>
  new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })
