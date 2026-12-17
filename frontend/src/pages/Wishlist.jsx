import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import ProductCard from '../ProductCard.jsx'
import { useShop } from '../shop.jsx'
import { ErrorNote, useTitle } from '../ui.jsx'

export default function Wishlist() {
  const { wishlist, wishlistReady, wishlistError, reloadWishlist } = useShop()
  useTitle('Wishlist')
  useEffect(reloadWishlist, [reloadWishlist]) // show current prices and stock

  return (
    <>
      <h1>Wishlist</h1>
      <ErrorNote error={wishlistError} retry={reloadWishlist} />
      {!wishlistReady && !wishlistError && <p>Loading wishlist…</p>}
      {wishlistReady && wishlist.length === 0 && (
        <div className="empty">
          <p>Your wishlist is empty. Tap the heart on a product to keep it here.</p>
          <Link className="button" to="/">See all products</Link>
        </div>
      )}
      <ul className="cards">{wishlist.map((p) => <ProductCard key={p.id} product={p} />)}</ul>
    </>
  )
}
