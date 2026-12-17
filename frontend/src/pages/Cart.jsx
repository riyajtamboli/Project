import { Link } from 'react-router-dom'
import { useCartDetails, useShop } from '../shop.jsx'
import { ErrorNote, Photo, Quantity, Totals, useTitle } from '../ui.jsx'

export default function Cart() {
  const { config, money, setQuantity } = useShop()
  const cart = useCartDetails()
  useTitle('Cart')

  if (cart.empty) {
    return (
      <section className="empty">
        <h1>Your cart is empty</h1>
        <Link className="button" to="/">See all products</Link>
      </section>
    )
  }

  const untilFree = config.freeDeliveryAbove - cart.subtotal
  return (
    <>
      <h1>Cart</h1>
      <ErrorNote error={cart.error} retry={cart.reload} />
      {!cart.ready && !cart.error && <p>Loading your cart…</p>}
      {cart.ready && (
        <div className="split">
          <ul className="lines">
            {cart.lines.map(({ product, quantity }) => (
              <li key={product.id}>
                <Link className="thumb" to={`/product/${product.id}`} aria-label={product.name}><Photo product={product} /></Link>
                <div>
                  <Link to={`/product/${product.id}`}>{product.name}</Link>
                  <p className="muted">{money(product.price)} each</p>
                  {quantity > product.stock && (
                    <p className="note bad">
                      {product.stock === 0 ? 'Out of stock. Remove it to continue. ' : `Only ${product.stock} left. `}
                      {product.stock > 0 && (
                        <button className="link" onClick={() => setQuantity(product.id, product.stock)}>Change to {product.stock}</button>
                      )}
                    </p>
                  )}
                  <div className="line-actions">
                    <Quantity value={quantity} max={product.stock} name={product.name} onChange={(n) => setQuantity(product.id, n)} />
                    <button className="link" aria-label={`Remove ${product.name}`} onClick={() => setQuantity(product.id, 0)}>Remove</button>
                  </div>
                </div>
                <strong>{money(product.price * quantity)}</strong>
              </li>
            ))}
            {cart.unavailable.length > 0 && (
              <li className="gone">
                <p>{cart.unavailable.length === 1 ? 'One item is' : `${cart.unavailable.length} items are`} no longer sold.</p>
                {cart.unavailable.map((id) => (
                  <button key={id} className="button quiet" onClick={() => setQuantity(id, 0)}>Remove item</button>
                ))}
              </li>
            )}
          </ul>
          <aside className="summary">
            <Totals {...cart} />
            {untilFree > 0 && cart.lines.length > 0 && <p className="muted">Add {money(untilFree)} more for free delivery.</p>}
            {cart.canCheckOut
              ? <Link className="button" to="/checkout">Check out</Link>
              : <button className="button" disabled>Check out</button>}
          </aside>
        </div>
      )}
    </>
  )
}
