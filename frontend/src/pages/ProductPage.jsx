import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useApi } from '../api.js'
import { MAX_QUANTITY, useShop } from '../shop.jsx'
import { ErrorNote, Photo, Quantity, useTitle } from '../ui.jsx'

export default function ProductPage() {
  const { id } = useParams()
  const { cart, setQuantity, money, config } = useShop()
  const { data: product, error } = useApi(`/products/${id}`)
  const [count, setCount] = useState(1)
  useTitle(product?.name)

  if (error) {
    return (
      <section className="narrow">
        <ErrorNote error={error} />
        <Link className="button" to="/">See all products</Link>
      </section>
    )
  }
  if (!product) return <p>Loading…</p>

  const inCart = cart[product.id] ?? 0
  const left = Math.min(product.stock, MAX_QUANTITY) - inCart

  return (
    <article className="product">
      <div className="stand"><Photo product={product} /></div>
      <div className="product-info">
        <Link to={`/?category=${encodeURIComponent(product.category)}`}>{product.category}</Link>
        <h1>{product.name}</h1>
        <p className="price">{money(product.price)}</p>
        <p className="description">{product.description}</p>

        {product.stock === 0 && <p><strong>Out of stock</strong></p>}
        {product.stock > 0 && product.stock <= 5 && <p><strong>Only {product.stock} left</strong></p>}

        {left > 0 && (
          <div className="buy">
            <Quantity value={Math.min(count, left)} max={left} onChange={setCount} name={product.name} />
            <button
              className="button"
              onClick={() => {
                setQuantity(product.id, inCart + Math.min(count, left))
                setCount(1)
              }}
            >
              Add to cart
            </button>
          </div>
        )}
        {inCart > 0 && <p role="status">{inCart} in your cart. <Link to="/cart">Go to cart</Link></p>}

        <p className="muted">
          Pay in cash when it arrives. Delivery is {money(config.deliveryFee)}, free
          from {money(config.freeDeliveryAbove)}.
        </p>
      </div>
    </article>
  )
}
