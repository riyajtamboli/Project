import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Button, Container, Text, Title } from '@mantine/core'
import { api, readSession, useApi, writeSession } from './api.js'

const CART_KEY = 'shop.cart'
export const MAX_QUANTITY = 99

const ShopContext = createContext(null)
export const useShop = () => useContext(ShopContext)

function readCart() {
  try {
    return JSON.parse(localStorage.getItem(CART_KEY)) ?? {}
  } catch {
    return {}
  }
}

/** Shared by every page: shop settings, who is signed in, and the cart ({productId: quantity}). */
export function ShopProvider({ children }) {
  const { data: config, error, reload } = useApi('/config')
  const [session, setSession] = useState(readSession)
  const [cart, setCart] = useState(readCart)
  const loggedOut = useRef(false) // true from pressing Logout until the sign-in page opens
  const wishlist = useApi(session ? '/me/wishlist' : null)
  const { reload: reloadWishlist, setData: setWishlist } = wishlist
  const { data: unread, reload: reloadUnread } = useApi(session ? '/me/notifications/unread' : null)

  useEffect(() => {
    // "storage" fires when another browser tab changes the cart or signs out.
    const sync = () => setSession(readSession())
    const syncAll = () => {
      sync()
      setCart(readCart())
    }
    window.addEventListener('session', sync)
    window.addEventListener('storage', syncAll)
    return () => {
      window.removeEventListener('session', sync)
      window.removeEventListener('storage', syncAll)
    }
  }, [])

  const value = useMemo(() => {
    const updateCart = (next) => {
      localStorage.setItem(CART_KEY, JSON.stringify(next))
      setCart(next)
    }
    const money = new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: config?.currency ?? 'INR',
      trailingZeroDisplay: 'stripIfInteger',
    })
    return {
      config,
      session,
      cart,
      cartCount: Object.values(cart).reduce((sum, n) => sum + n, 0),
      money: (amount) => money.format(amount),
      setQuantity(id, quantity) {
        const next = { ...cart }
        if (quantity > 0) next[id] = Math.min(quantity, MAX_QUANTITY)
        else delete next[id]
        updateCart(next)
      },
      clearCart: () => updateCart({}),
      /** Adds several products at once: {productId: quantity}. */
      addToCart(additions) {
        const next = { ...cart }
        for (const [id, n] of Object.entries(additions)) next[id] = Math.min((next[id] ?? 0) + n, MAX_QUANTITY)
        updateCart(next)
      },
      loggedOut,
      signOut() {
        loggedOut.current = true
        writeSession(null)
      },
      wishlist: (session && wishlist.data) || [],
      wishlistReady: Boolean(wishlist.data),
      wishlistError: wishlist.error,
      reloadWishlist,
      setWished: (id, wished) =>
        api(`/me/wishlist/${id}`, { method: wished ? 'PUT' : 'DELETE' }).then((list) => setWishlist(() => list), reloadWishlist),
      unread: unread ?? 0,
      reloadUnread,
    }
  }, [config, session, cart, wishlist.data, wishlist.error, reloadWishlist, setWishlist, unread, reloadUnread])

  if (error) {
    return (
      <Container component="main" size="xs" py={80}>
        <Title order={1} size="h2" mb="sm">The shop isn't responding</Title>
        <Text mb="lg">{error.message}</Text>
        <Button onClick={reload}>Try again</Button>
      </Container>
    )
  }
  if (!config) return null
  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>
}

/** Matches the cart with current prices and stock from the server. */
export function useCartDetails() {
  const { cart, config } = useShop()
  const ids = Object.keys(cart)
  const { data, error, loading, reload } = useApi(ids.length ? `/products/by-ids?ids=${ids.join(',')}` : null)

  const products = new Map((data ?? []).map((p) => [String(p.id), p]))
  const lines = ids.filter((id) => products.has(id)).map((id) => ({ product: products.get(id), quantity: cart[id] }))
  // Only trust "missing" once the answer for exactly these items has arrived.
  const unavailable = loading || error ? [] : ids.filter((id) => !products.has(id))
  const subtotal = round(lines.reduce((sum, l) => sum + l.product.price * l.quantity, 0))
  const deliveryFee = subtotal >= config.freeDeliveryAbove ? 0 : config.deliveryFee

  return {
    empty: ids.length === 0,
    ready: Boolean(data) || ids.length === 0,
    error,
    reload,
    lines,
    unavailable,
    subtotal,
    deliveryFee,
    total: round(subtotal + deliveryFee),
    canCheckOut:
      !loading && lines.length > 0 && unavailable.length === 0 && lines.every((l) => l.quantity <= l.product.stock),
  }
}

const round = (n) => Math.round(n * 100) / 100
