import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { api } from '../api.js'
import { useCartDetails, useShop } from '../shop.jsx'
import { ErrorNote, Field, Totals, useSubmit, useTitle } from '../ui.jsx'

export default function Checkout() {
  const { session, clearCart, money } = useShop()
  const cart = useCartDetails()
  const [placedId, setPlacedId] = useState(null)
  const [address, setAddress] = useState({ fullName: session.name, phone: '', line: '', city: '', state: '', pincode: '' })
  useTitle('Checkout')

  const { busy, error, submit } = useSubmit(async () => {
    try {
      const order = await api('/orders', {
        method: 'POST',
        body: {
          address,
          items: cart.lines.map((l) => ({ productId: l.product.id, quantity: l.quantity })),
          expectedTotal: cart.total,
        },
      })
      setPlacedId(order.id)
      clearCart()
    } catch (e) {
      if (e.status === 409) cart.reload() // a price or the stock changed: show the current ones
      throw e
    }
  })

  if (placedId) return <Navigate to={`/orders/${placedId}`} replace state={{ justPlaced: true }} />
  if (cart.empty) return <Navigate to="/cart" replace />

  const field = (name, label, props) => (
    <Field
      label={label}
      value={address[name]}
      onChange={(e) => setAddress({ ...address, [name]: e.target.value })}
      error={error?.fields?.[`address.${name}`]}
      required
      {...props}
    />
  )

  return (
    <>
      <h1>Checkout</h1>
      <ErrorNote error={cart.error} retry={cart.reload} />
      <form className="split" onSubmit={submit}>
        <section>
          <h2>Delivery address</h2>
          <div className="fields">
            {field('fullName', 'Full name', { autoComplete: 'name', maxLength: 100 })}
            {field('phone', 'Mobile number', { type: 'tel', inputMode: 'numeric', autoComplete: 'tel-national', pattern: '[6-9][0-9]{9}', title: '10-digit mobile number', hint: '10 digits, without +91' })}
            {field('line', 'House number and street', { autoComplete: 'street-address', maxLength: 300, wide: true })}
            {field('city', 'City', { autoComplete: 'address-level2', maxLength: 100 })}
            {field('state', 'State', { autoComplete: 'address-level1', maxLength: 100 })}
            {field('pincode', 'PIN code', { inputMode: 'numeric', autoComplete: 'postal-code', pattern: '[1-9][0-9]{5}', title: '6-digit PIN code' })}
          </div>
          <h2>Payment</h2>
          <p>Cash on delivery. Pay when your order arrives.</p>
        </section>
        <aside className="summary">
          <ul className="brief">
            {cart.lines.map(({ product, quantity }) => (
              <li key={product.id}><span>{quantity} × {product.name}</span><span>{money(product.price * quantity)}</span></li>
            ))}
          </ul>
          <Totals {...cart} />
          <ErrorNote error={error} />
          {cart.ready && !cart.canCheckOut && !busy && <p>Something in your cart needs attention. <Link to="/cart">Go to cart</Link></p>}
          <button className="button" disabled={busy || !cart.canCheckOut}>{busy ? 'Placing order…' : 'Place order'}</button>
        </aside>
      </form>
    </>
  )
}
