import { Link, useLocation, useNavigate } from 'react-router-dom'
import Icon from './Icon.jsx'
import { MAX_QUANTITY, useShop } from './shop.jsx'
import { Photo, Stock } from './ui.jsx'

export default function ProductCard({ product }) {
  const { cart, config, setQuantity, money } = useShop()
  const inCart = cart[product.id] ?? 0
  const soldOut = product.stock === 0
  return (
    <li className={soldOut ? 'card sold-out' : 'card'}>
      <Link to={`/product/${product.id}`}>
        <span className="card-photo"><Photo product={product} /></span>
        <span className="card-category">{product.category}</span>
        <span className="card-name">{product.name}</span>
        <span className="card-price">{money(product.price)}</span>
        {!soldOut && product.price >= config.freeDeliveryAbove && <span className="card-delivery">Free delivery</span>}
        <span className="card-stock"><Stock count={product.stock} /></span>
      </Link>
      {!soldOut && (
        <button
          className="button"
          aria-label={`Add ${product.name} to cart`}
          disabled={inCart >= Math.min(product.stock, MAX_QUANTITY)}
          onClick={() => setQuantity(product.id, inCart + 1)}
        >
          Add to cart
        </button>
      )}
      {inCart > 0 && <span className="in-cart" role="status">{inCart} in cart</span>}
      <HeartButton product={product} />
    </li>
  )
}

/** Adds to or removes from the wishlist. Visitors are asked to sign in first. */
export function HeartButton({ product }) {
  const { session, wishlist, setWished } = useShop()
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const wished = wishlist.some((p) => p.id === product.id)
  return (
    <button
      className="heart-button"
      aria-label={`${product.name} in wishlist`}
      aria-pressed={wished}
      title={wished ? 'Remove from wishlist' : 'Add to wishlist'}
      onClick={() => (session ? setWished(product.id, !wished) : navigate('/sign-in', { state: { from: pathname + search } }))}
    >
      <Icon name="heart" />
    </button>
  )
}
