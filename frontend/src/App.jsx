import { useEffect, useState } from 'react'
import { Link, Navigate, Outlet, Route, Routes, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { ActionIcon, Anchor, Badge, Button, Container, Group, Menu, NavLink, Paper, Text, TextInput } from '@mantine/core'
import { IconCategory, IconChartBar, IconChevronDown, IconCoins, IconGift, IconHome, IconMapPin, IconMapSearch, IconNotebook, IconPackage, IconSearch, IconShoppingCart, IconSpeakerphone, IconTag, IconTicket, IconUser, IconUsers, IconWallet } from '@tabler/icons-react'
import AccountMenu, { ACCOUNT_LINKS, UnreadBadge } from './AccountMenu.jsx'
import { useShop } from './shop.jsx'
import SearchBox from './SearchBox.jsx'
import InstallApp from './InstallApp.jsx'
import SaleBanner from './SaleBanner.jsx'
import ShopSign, { FindTheShop, HowToOrder } from './ShopSign.jsx'
import { jumpToTop, startSmoothScroll } from './smoothScroll.js'
import { Empty, useTitle } from './ui.jsx'
import Catalog from './pages/Catalog.jsx'
import ProductPage from './pages/ProductPage.jsx'
import Categories from './pages/Categories.jsx'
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
import AdminBanner from './pages/AdminBanner.jsx'
import Points from './pages/Points.jsx'
import Policy, { usePolicies } from './pages/Policy.jsx'
import LanguageSwitch from './LanguageSwitch.jsx'
import { ChatButton } from './WhatsApp.jsx'
import { t } from './i18n.js'
import AdminBulkUpload from './pages/AdminBulkUpload.jsx'
import AdminCustomers, { AdminCustomer } from './pages/AdminCustomers.jsx'
import AdminPoints from './pages/AdminPoints.jsx'
import AdminUdhari, { AdminUdhariPerson } from './pages/AdminUdhari.jsx'

const ADMIN_LINKS = [
  ['/admin/dashboard', IconChartBar, 'Dashboard'],
  ['/admin', IconPackage, 'Orders'],
  ['/admin/products', IconTag, 'Products'],
  ['/admin/coupons', IconTicket, 'Coupons'],
  ['/admin/customers', IconUsers, 'Customers'],
  ['/admin/udhari', IconNotebook, 'Udhari book'],
  ['/admin/delivery', IconMapPin, 'Delivery areas'],
  ['/admin/banner', IconSpeakerphone, 'Home page banner'],
  ['/admin/points', IconCoins, 'Loyalty points'],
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
      <a className="skip" href="#main">{t('Skip to content')}</a>
      <Header />
      <main id="main">
        {isFront && <SaleBanner />}
        {isFront && <ShopSign />}
        <Container size="xl" py={{ base: 'lg', sm: 'xl' }}>
          <Routes>
            <Route path="/" element={<Catalog />} />
            <Route path="/product/:id" element={<ProductPage />} />
            <Route path="/categories" element={<Categories />} />
            <Route path="/cart" element={<Cart />} />
            <Route path="/sign-in" element={<SignIn key="in" />} />
            <Route path="/register" element={<SignIn key="new" register />} />
            <Route path="/signed-in" element={<FacebookReturn />} />
            <Route path="/policies/:slug" element={<Policy />} />

            <Route element={<SignedIn />}>
              <Route path="/checkout" element={<Checkout />} />
              <Route path="/orders/:id/invoice" element={<Invoice />} />
              <Route element={<Sidebar label={t('Your account')} links={ACCOUNT_LINKS} className="account-sidebar" />}>
                <Route path="/orders" element={<Orders />} />
                <Route path="/orders/:id" element={<OrderPage />} />
                <Route path="/account" element={<Account />} />
                <Route path="/addresses" element={<Addresses />} />
                <Route path="/coupons" element={<Coupons />} />
                <Route path="/points" element={<Points />} />
                <Route path="/notifications" element={<Notifications />} />
                <Route path="/wishlist" element={<Wishlist />} />
                <Route
                  path="/saved-cards"
                  element={<SavedCards />}
                />
                <Route
                  path="/gift-cards"
                  element={<NotYet title={t('Gift Cards')} icon={IconGift}>{t("Gift cards aren't available yet.")}</NotYet>}
                />
              </Route>
            </Route>

            <Route element={<SignedIn admin />}>
              <Route path="/admin/labels" element={<ShippingLabels />} />
              <Route element={<Sidebar label="Manage shop" links={ADMIN_LINKS} menuOnSmallScreens />}>
                <Route path="/admin" element={<AdminOrders />} />
                <Route path="/admin/dashboard" element={<AdminDashboard />} />
                <Route path="/admin/products" element={<AdminProducts />} />
                <Route path="/admin/products/:id" element={<AdminProductForm />} />
                <Route path="/admin/coupons" element={<AdminCoupons />} />
                <Route path="/admin/delivery" element={<AdminDelivery />} />
                <Route path="/admin/products/upload" element={<AdminBulkUpload />} />
                <Route path="/admin/customers" element={<AdminCustomers />} />
                <Route path="/admin/customers/:id" element={<AdminCustomer />} />
                <Route path="/admin/banner" element={<AdminBanner />} />
                <Route path="/admin/points" element={<AdminPoints />} />
                <Route path="/admin/udhari" element={<AdminUdhari />} />
                <Route path="/admin/udhari/:id" element={<AdminUdhariPerson />} />
              </Route>
            </Route>
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Container>
        {isFront && <HowToOrder />}
        {isFront && <FindTheShop />}
      </main>
      <Footer />
      {!pathname.startsWith('/admin') && <ChatButton />}
      {!pathname.startsWith('/admin') && <BottomNav />}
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
function Sidebar({ label, links, className = '', menuOnSmallScreens = false }) {
  const { pathname } = useLocation()
  const isCurrent = (to) => pathname === to || (to !== '/admin' && pathname.startsWith(`${to}/`))
  const current = links.find(([to]) => isCurrent(to)) ?? links[0]
  const CurrentIcon = current[1]
  return (
    <div className="with-sidebar">
      {menuOnSmallScreens && (
        // Phones and tablets: one button that opens the whole list, instead of a strip that scrolls sideways.
        <Menu width="target" position="bottom-start" offset={6} shadow="md" radius="md">
          <Menu.Target>
            <Button className="section-menu" variant="default" size="md" radius="md" fullWidth justify="space-between"
              leftSection={<CurrentIcon size={20} stroke={1.8} aria-hidden />} rightSection={<IconChevronDown size={18} aria-hidden />}
              aria-label={`${label}: ${t(current[2])}. Open the menu`}>
              <Text span size="xs" c="gray.7" fw={600} mr={8} tt="uppercase">{label}</Text>{t(current[2])}
            </Button>
          </Menu.Target>
          <Menu.Dropdown>
            {links.map(([to, Icon, text]) => (
              <Menu.Item key={to} component={Link} to={to} leftSection={<Icon size={20} stroke={1.8} aria-hidden />}
                fw={isCurrent(to) ? 700 : 500} bg={isCurrent(to) ? 'brand.0' : undefined} py={10}>
                {t(text)}
              </Menu.Item>
            ))}
          </Menu.Dropdown>
        </Menu>
      )}
      <Paper withBorder p="xs" component="nav" aria-label={label} className={`sidebar sticky ${menuOnSmallScreens ? 'has-menu' : ''} ${className}`}>
        {links.map(([to, Icon, text]) => (
          <NavLink
            key={to}
            component={Link}
            to={to}
            label={t(text)}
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

function Header() {
  const { config, session, cartCount } = useShop()
  return (
    <header className="header">
      <Container size="xl" className="header-inner">
        <Link className="brand" to="/"><img src="/icon.svg" alt="" />{config.name}</Link>
        <SearchBox />
        <nav className="header-actions" aria-label={t('Account and cart')}>
          <Button component={Link} to="/categories" className="header-button" variant="subtle" visibleFrom="sm" leftSection={<IconCategory size={22} aria-hidden />}>
            {t('Categories')}
          </Button>
          <LanguageSwitch />
          {session
            ? <AccountMenu />
            : <Button component={Link} to="/sign-in" className="header-button header-sign-in" variant="subtle" leftSection={<IconUser size={22} aria-hidden />}>{t('Sign in')}</Button>}
          <Button
            component={Link}
            to="/cart"
            className="header-button"
            variant="subtle"
            aria-label={t(cartCount === 1 ? 'Cart, {n} item' : 'Cart, {n} items', { n: cartCount })}
            leftSection={<IconShoppingCart size={22} aria-hidden />}
            rightSection={cartCount > 0 && <Badge color="red.7" c="white" size="md" px={7} className="number">{cartCount}</Badge>}
          >
            <Text component="span" inherit visibleFrom="xs">{t('Cart')}</Text>
          </Button>
        </nav>
      </Container>
    </header>
  )
}

/** Phones: Home, Categories, Account and Cart along the bottom of the screen, in thumb's reach. */
function BottomNav() {
  const { session, cartCount } = useShop()
  const { pathname } = useLocation()
  const items = [
    ['/', IconHome, t('Home')],
    ['/categories', IconCategory, t('Categories')],
    session ? ['/account', IconUser, t('Account')] : ['/sign-in', IconUser, t('Sign in')],
    ['/cart', IconShoppingCart, t('Cart')],
  ]
  return (
    <nav className="bottom-nav" aria-label={t('Main')}>
      {items.map(([to, Icon, label]) => {
        const here = to === '/' ? pathname === '/' : pathname.startsWith(to)
        const isCart = to === '/cart'
        return (
          <Link
            key={to}
            to={to}
            className="bottom-nav-item"
            aria-current={here ? 'page' : undefined}
            aria-label={isCart ? t(cartCount === 1 ? 'Cart, {n} item' : 'Cart, {n} items', { n: cartCount }) : undefined}
          >
            <span className="bottom-nav-icon">
              <Icon size={24} stroke={here ? 2.2 : 1.6} aria-hidden />
              {isCart && cartCount > 0 && <span className="bottom-nav-badge number" aria-hidden>{cartCount}</span>}
            </span>
            {label}
          </Link>
        )
      })}
    </nav>
  )
}

function SavedCards() {
  const { config } = useShop()
  return (
    <NotYet title={t('Saved Cards & Wallet')} icon={IconWallet}>
      {config.onlinePayment
        ? t('Card and UPI details are kept by Razorpay, our payment provider, never by this shop. When you pay by card, Razorpay can remember it for you.')
        : t("We don't take online payments yet, so there are no cards to save. Every order is paid in cash on delivery.")}
    </NotYet>
  )
}

function Footer() {
  const { config, money } = useShop()
  const policies = usePolicies()
  return (
    <footer className="footer">
      <Container size="xl" py="xl">
        <Group justify="space-between" gap="xs">
          <Group gap="md">
            <Text fw={700}>{config.name}</Text>
            <InstallApp />
          </Group>
          <Text size="sm" c="gray.7">
            {t(config.onlinePayment ? 'Pay by UPI, card or cash on delivery.' : 'Cash on delivery.')}{' '}
            {t('Free delivery on orders of {amount} or more.', { amount: money(config.freeDeliveryAbove) })}
          </Text>
        </Group>
        {policies.length > 0 && (
          <Group component="nav" aria-label={t('Shop policies')} gap="lg" mt="md" className="footer-links">
            {policies.map((p) => <Anchor key={p.slug} component={Link} to={`/policies/${p.slug}`} size="sm" c="gray.8">{t(p.title)}</Anchor>)}
          </Group>
        )}
      </Container>
    </footer>
  )
}

function NotFound() {
  useTitle(t('Page not found'))
  return (
    <Empty icon={IconMapSearch} title={t('Page not found')} titleOrder={1} action={<Button component={Link} to="/">{t('See all products')}</Button>}>
      {t("This address doesn't lead anywhere in the shop.")}
    </Empty>
  )
}
