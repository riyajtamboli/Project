import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import AddressFields, { BLANK_ADDRESS, sameAddress } from '../AddressFields.jsx'
import { api, useApi } from '../api.js'
import { useCartDetails, useShop } from '../shop.jsx'
import { ErrorNote, Field, Totals, useSubmit, useTitle } from '../ui.jsx'

export default function Checkout() {
  const { session, clearCart, money } = useShop()
  const cart = useCartDetails()
  const { data: saved } = useApi('/me/addresses')
  const { data: coupons, reload: reloadCoupons } = useApi('/coupons')
  const [placedId, setPlacedId] = useState(null)
  const [typed, setTyped] = useState(null) // null until the customer changes something
  const [remember, setRemember] = useState(false)
  const [code, setCode] = useState('')
  useTitle('Checkout')

  const address = typed ?? saved?.[0]?.address ?? { ...BLANK_ADDRESS, fullName: session.name }
  const savedMatch = saved?.find((s) => sameAddress(s.address, address))

  const coupon = coupons?.find((c) => c.code === code && cart.subtotal >= c.minimumOrder)
  // Whole rupees, rounded down, exactly as the server does it (Coupon.java).
  const discount = coupon ? Math.floor((Math.round(cart.subtotal * 100) * coupon.percentOff) / 10000) : 0
  const total = Math.round((cart.total - discount) * 100) / 100

  const { busy, error, submit } = useSubmit(async () => {
    try {
      const order = await api('/orders', {
        method: 'POST',
        body: {
          address,
          items: cart.lines.map((l) => ({ productId: l.product.id, quantity: l.quantity })),
          expectedTotal: total,
          couponCode: coupon?.code,
        },
      })
      // The order is already placed, so a problem saving the address must not look like a failed order.
      if (remember && !savedMatch) await api('/me/addresses', { method: 'POST', body: address }).catch(() => {})
      setPlacedId(order.id)
      clearCart()
    } catch (e) {
      if (e.status === 409) {
        // A price, the stock or a coupon changed: show the current ones.
        cart.reload()
        reloadCoupons()
      }
      throw e
    }
  })

  if (placedId) return <Navigate to={`/orders/${placedId}`} replace state={{ justPlaced: true }} />
  if (cart.empty) return <Navigate to="/cart" replace />

  const addressErrors = Object.fromEntries(
    Object.entries(error?.fields ?? {}).map(([name, message]) => [name.replace('address.', ''), message]),
  )

  return (
    <>
      <h1>Checkout</h1>
      <ErrorNote error={cart.error} retry={cart.reload} />
      <form className="split" onSubmit={submit}>
        <section>
          <h2>Delivery address</h2>
          {saved?.length > 0 && (
            <div className="stack">
              <Field
                as="select"
                label="Use a saved address"
                value={savedMatch?.id ?? ''}
                onChange={(e) => setTyped(saved.find((s) => String(s.id) === e.target.value)?.address ?? { ...BLANK_ADDRESS, fullName: session.name })}
              >
                {saved.map((s) => <option key={s.id} value={s.id}>{s.address.fullName}, {s.address.line}, {s.address.city}</option>)}
                <option value="">A different address</option>
              </Field>
            </div>
          )}
          <AddressFields value={address} onChange={setTyped} errors={addressErrors} />
          {!savedMatch && (
            <label className="check">
              <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
              Save this address for next time
            </label>
          )}
          <h2>Payment</h2>
          <p>Cash on delivery. Pay when your order arrives.</p>
        </section>
        <aside className="summary">
          <ul className="brief">
            {cart.lines.map(({ product, quantity }) => (
              <li key={product.id}><span>{quantity} × {product.name}</span><span>{money(product.price * quantity)}</span></li>
            ))}
          </ul>
          {coupons?.length > 0 && (
            <Field as="select" label="Coupon" value={coupon ? code : ''} onChange={(e) => setCode(e.target.value)}>
              <option value="">No coupon</option>
              {coupons.map((c) => (
                <option key={c.id} value={c.code} disabled={cart.subtotal < c.minimumOrder}>
                  {c.code}: {c.percentOff}% off{cart.subtotal < c.minimumOrder ? `, from ${money(c.minimumOrder)}` : ''}
                </option>
              ))}
            </Field>
          )}
          <Totals {...cart} discount={discount} total={total} />
          <ErrorNote error={error} />
          {cart.ready && !cart.canCheckOut && !busy && <p>Something in your cart needs attention. <Link to="/cart">Go to cart</Link></p>}
          <button className="button" disabled={busy || !cart.canCheckOut}>{busy ? 'Placing order…' : 'Place order'}</button>
        </aside>
      </form>
    </>
  )
}
