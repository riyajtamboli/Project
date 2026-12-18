import { useEffect, useState } from 'react'
import { Link, Navigate, Outlet, Route, Routes, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { ActionIcon, Badge, Button, Container, Group, NavLink, Paper, Text, TextInput, VisuallyHidden } from '@mantine/core'
import { IconChartBar, IconGift, IconMapPin, IconMapSearch, IconPackage, IconSearch, IconShoppingCart, IconTag, IconTicket, IconUser, IconWallet } from '@tabler/icons-react'
import AccountMenu, { ACCOUNT_LINKS, UnreadBadge } from './AccountMenu.jsx'
import { useShop } from './shop.jsx'
import ShopSign, { FindTheShop, HowToOrder } from './ShopSign.jsx'
import { jumpToTop, startSmoothScroll } from './smoothScroll.js'
import { Empty, useTitle } from './ui.jsx'
import Catalog from './pages/Catalog.jsx'
import ProductPage from './pages/ProductPage.jsx'
import Cart from './pages/Cart.jsx'
import Checkout from './pages/Checkout.jsx'
import SignIn from './pages/SignIn.jsx'
import Invoice from './pages/Invoice.jsx'
import FacebookReturn from './pages/FacebookReturn.jsx'
import { OrderPage, Orders } from './pages/Orders.jsx'
import Account from './pages/Account.jsx'
import Addresses from './pages/Addresses.jsx'
import Coupons from './pages/Coupons.jsx'
import Notifications from './pages/Notifications.jsx'
import NotYet from './pages/NotYet.jsx'
import Wishlist from './pages/Wishlist.jsx'
import AdminCoupons from './pages/AdminCoupons.jsx'
import AdminDashboard from './pages/AdminDashboard.jsx'
import AdminDelivery from './pages/AdminDelivery.jsx'
import ShippingLabels from './pages/ShippingLabels.jsx'
import AdminOrders from './pages/AdminOrders.jsx'
import AdminProducts from './pages/AdminProducts.jsx'
import AdminProductForm from './pages/AdminProductForm.jsx'

const ADMIN_LINKS = [
  ['/admin/dashboard', IconChartBar, 'Dashboard'],
  ['/admin', IconPackage, 'Orders'],
  ['/admin/products', IconTag, 'Products'],
  ['/admin/coupons', IconTicket, 'Coupons'],
  ['/admin/delivery', IconMapPin, 'Delivery areas'],
]

export default function App() {
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  // Searching, filtering and paging show only the products.
  const isFront = pathname === '/' && !params.get('q') && !params.get('category') && !Number(params.get('page'))
  useEffect(startSmoothScroll, [])
  useEffect(() => jumpToTop(), [pathname])

  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <Header nameHidden={isFront} />
      <main id="main">
        {isFront && <ShopSign />}
        <Container size="xl" py={{ base: 'lg', sm: 'xl' }}>
          <Routes>
            <Route path="/" element={<Catalog />} />
            <Route path="/product/:id" element={<ProductPage />} />
            <Route path="/cart" element={<Cart />} />
            <Route path="/sign-in" element={<SignIn key="in" />} />
            <Route path="/register" element={<SignIn key="new" register />} />
            <Route path="/signed-in" element={<FacebookReturn />} />

            <Route element={<SignedIn />}>
              <Route path="/checkout" element={<Checkout />} />
              <Route path="/orders/:id/invoice" element={<Invoice />} />
              <Route element={<Sidebar label="Your account" links={ACCOUNT_LINKS} className="account-sidebar" />}>
                <Route path="/orders" element={<Orders />} />
                <Route path="/orders/:id" element={<OrderPage />} />
                <Route path="/account" element={<Account />} />
                <Route path="/addresses" element={<Addresses />} />
                <Route path="/coupons" element={<Coupons />} />
                <Route path="/notifications" element={<Notifications />} />
                <Route path="/wishlist" element={<Wishlist />} />
                <Route
                  path="/saved-cards"
                  element={<SavedCards />}
                />
                <Route
                  path="/gift-cards"
                  element={<NotYet title="Gift Cards" icon={IconGift}>Gift cards aren't available yet.</NotYet>}
                />
              </Route>
            </Route>

            <Route element={<SignedIn admin />}>
              <Route path="/admin/labels" element={<ShippingLabels />} />
              <Route element={<Sidebar label="Manage shop" links={ADMIN_LINKS} />}>
                <Route path="/admin" element={<AdminOrders />} />
                <Route path="/admin/dashboard" element={<AdminDashboard />} />
                <Route path="/admin/products" element={<AdminProducts />} />
                <Route path="/admin/products/:id" element={<AdminProductForm />} />
                <Route path="/admin/coupons" element={<AdminCoupons />} />
                <Route path="/admin/delivery" element={<AdminDelivery />} />
              </Route>
            </Route>
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Container>
        {isFront && <HowToOrder />}
        {isFront && <FindTheShop />}
      </main>
      {!isFront && <Footer />}
    </>
  )
}

/** Sends visitors to sign in first, then back to the page they wanted. */
function SignedIn({ admin }) {
  const { session, loggedOut } = useShop()
  const location = useLocation()
  if (!session) {
    // After Logout, the next person to sign in shouldn't land on the previous person's page.
    const from = loggedOut.current ? undefined : location.pathname
    return <Navigate to="/sign-in" replace state={{ from }} />
  }
  if (admin && session.role !== 'ADMIN') return <NotFound />
  return <Outlet />
}

/** Pages that belong together, with links between them at the side (on top on small screens). */
function Sidebar({ label, links, className = '' }) {
  const { pathname } = useLocation()
  const isCurrent = (to) => pathname === to || (to !== '/admin' && pathname.startsWith(`${to}/`))
  return (
    <div className="with-sidebar">
      <Paper withBorder p="xs" component="nav" aria-label={label} className={`sidebar sticky ${className}`}>
        {links.map(([to, Icon, text]) => (
          <NavLink
            key={to}
            component={Link}
            to={to}
            label={text}
            leftSection={<Icon size={18} stroke={1.8} aria-hidden />}
            rightSection={to === '/notifications' && <UnreadBadge />}
            active={isCurrent(to)}
            aria-current={isCurrent(to) ? 'page' : undefined}
            bdrs="md"
            fw={isCurrent(to) ? 650 : 500}
          />
        ))}
      </Paper>
      <div><Outlet /></div>
    </div>
  )
}

function Header({ nameHidden }) {
  const { config, session, cartCount } = useShop()
  return (
    <header className="header">
      <Container size="xl" className="header-inner">
        <Link className="brand" to="/"><img src="/icon.svg" alt="" />{nameHidden ? <VisuallyHidden>{config.name}</VisuallyHidden> : config.name}</Link>
        <Search />
        <nav className="header-actions" aria-label="Account and cart">
          {session
            ? <AccountMenu />
            : <Button component={Link} to="/sign-in" className="header-button" variant="subtle" leftSection={<IconUser size={22} aria-hidden />}>Sign in</Button>}
          <Button
            component={Link}
            to="/cart"
            className="header-button"
            variant="subtle"
            aria-label={`Cart, ${cartCount} ${cartCount === 1 ? 'item' : 'items'}`}
            leftSection={<IconShoppingCart size={22} aria-hidden />}
            rightSection={cartCount > 0 && <Badge color="label.6" c="black" size="md" px={7} className="number">{cartCount}</Badge>}
          >
            <Text component="span" inherit visibleFrom="xs">Cart</Text>
          </Button>
        </nav>
      </Container>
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
      <TextInput
        type="search"
        size="md"
        aria-label="Search products"
        placeholder="Search products"
        value={text}
        onChange={(e) => setText(e.target.value)}
        rightSection={<ActionIcon type="submit" size={34} aria-label="Search"><IconSearch size={18} aria-hidden /></ActionIcon>}
      />
    </form>
  )
}

function SavedCards() {
  const { config } = useShop()
  return (
    <NotYet title="Saved Cards & Wallet" icon={IconWallet}>
      {config.onlinePayment
        ? 'Card and UPI details are kept by Razorpay, our payment provider, never by this shop. When you pay by card, Razorpay can remember it for you.'
        : "We don't take online payments yet, so there are no cards to save. Every order is paid in cash on delivery."}
    </NotYet>
  )
}

function Footer() {
  const { config, money } = useShop()
  return (
    <footer className="footer">
      <Container size="xl" py="xl">
        <Group justify="space-between" gap="xs">
          <Text fw={700}>{config.name}</Text>
          <Text size="sm" c="gray.7">{config.onlinePayment ? 'Pay by UPI, card or cash on delivery' : 'Cash on delivery'}. Free delivery on orders of {money(config.freeDeliveryAbove)} or more.</Text>
        </Group>
      </Container>
    </footer>
  )
}

function NotFound() {
  useTitle('Page not found')
  return (
    <Empty icon={IconMapSearch} title="Page not found" titleOrder={1} action={<Button component={Link} to="/">See all products</Button>}>
      This address doesn't lead anywhere in the shop.
    </Empty>
  )
}
