import { useEffect, useState } from 'react'
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import AccountMenu from './AccountMenu.jsx'
import { useShop } from './shop.jsx'
import { useTitle } from './ui.jsx'
import Catalog from './pages/Catalog.jsx'
import ProductPage from './pages/ProductPage.jsx'
import Cart from './pages/Cart.jsx'
import Checkout from './pages/Checkout.jsx'
import SignIn from './pages/SignIn.jsx'
import { OrderPage, Orders } from './pages/Orders.jsx'
import Account from './pages/Account.jsx'
import Addresses from './pages/Addresses.jsx'
import Coupons from './pages/Coupons.jsx'
import Notifications from './pages/Notifications.jsx'
import NotYet from './pages/NotYet.jsx'
import Wishlist from './pages/Wishlist.jsx'
import AdminCoupons from './pages/AdminCoupons.jsx'
import AdminOrders from './pages/AdminOrders.jsx'
import AdminProducts from './pages/AdminProducts.jsx'
import AdminProductForm from './pages/AdminProductForm.jsx'

export default function App() {
  const { pathname } = useLocation()
  useEffect(() => {
    // Braces matter: newer browsers return a promise here, which React would mistake for a cleanup function.
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <Header />
      <main id="main" className="page">
        <Routes>
          <Route path="/" element={<Catalog />} />
          <Route path="/product/:id" element={<ProductPage />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/sign-in" element={<SignIn key="in" />} />
          <Route path="/register" element={<SignIn key="new" register />} />
          <Route path="/checkout" element={<SignedIn><Checkout /></SignedIn>} />
          <Route path="/orders" element={<SignedIn><Orders /></SignedIn>} />
          <Route path="/orders/:id" element={<SignedIn><OrderPage /></SignedIn>} />
          <Route path="/account" element={<SignedIn><Account /></SignedIn>} />
          <Route path="/addresses" element={<SignedIn><Addresses /></SignedIn>} />
          <Route path="/coupons" element={<SignedIn><Coupons /></SignedIn>} />
          <Route path="/notifications" element={<SignedIn><Notifications /></SignedIn>} />
          <Route path="/wishlist" element={<SignedIn><Wishlist /></SignedIn>} />
          <Route
            path="/saved-cards"
            element={<SignedIn><NotYet title="Saved Cards & Wallet">We don't take online payments yet, so there are no cards to save. Every order is paid in cash on delivery.</NotYet></SignedIn>}
          />
          <Route
            path="/gift-cards"
            element={<SignedIn><NotYet title="Gift Cards">Gift cards aren't available yet. Every order is paid in cash on delivery.</NotYet></SignedIn>}
          />
          <Route path="/admin/coupons" element={<SignedIn admin><AdminCoupons /></SignedIn>} />
          <Route path="/admin" element={<SignedIn admin><AdminOrders /></SignedIn>} />
          <Route path="/admin/products" element={<SignedIn admin><AdminProducts /></SignedIn>} />
          <Route path="/admin/products/:id" element={<SignedIn admin><AdminProductForm /></SignedIn>} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </>
  )
}

/** Sends visitors to sign in first, then back to the page they wanted. */
function SignedIn({ admin, children }) {
  const { session, loggedOut } = useShop()
  const location = useLocation()
  if (!session) {
    // After Logout, the next person to sign in shouldn't land on the previous person's page.
    const from = loggedOut.current ? undefined : location.pathname
    return <Navigate to="/sign-in" replace state={{ from }} />
  }
  if (admin && session.role !== 'ADMIN') return <NotFound />
  return (
    <>
      {admin && (
        <nav className="tabs" aria-label="Manage shop">
          <NavLink to="/admin" end>Orders</NavLink>
          <NavLink to="/admin/products">Products</NavLink>
          <NavLink to="/admin/coupons">Coupons</NavLink>
        </nav>
      )}
      {children}
    </>
  )
}

function Header() {
  const { config, session, cartCount } = useShop()
  return (
    <header className="header">
      <div className="header-inner">
        <Link className="brand" to="/">{config.name}</Link>
        <Search />
        <nav aria-label="Account and cart">
          {session ? <AccountMenu /> : <Link to="/sign-in">Sign in</Link>}
          <Link className="cart-link" to="/cart">
            Cart <span aria-label={`${cartCount} items`}>{cartCount}</span>
          </Link>
        </nav>
      </div>
    </header>
  )
}

function Search() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const current = params.get('q') ?? ''
  const [text, setText] = useState(current)
  useEffect(() => setText(current), [current])

  return (
    <form
      className="search"
      role="search"
      onSubmit={(e) => {
        e.preventDefault()
        navigate(text.trim() ? `/?q=${encodeURIComponent(text.trim())}` : '/')
      }}
    >
      <input type="search" aria-label="Search products" placeholder="Search products" value={text} onChange={(e) => setText(e.target.value)} />
      <button>Search</button>
    </form>
  )
}

function NotFound() {
  useTitle('Page not found')
  return (
    <section className="narrow">
      <h1>Page not found</h1>
      <p>This address doesn't lead anywhere in the shop.</p>
      <Link className="button" to="/">See all products</Link>
    </section>
  )
}
