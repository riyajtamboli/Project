import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import Icon from './Icon.jsx'
import { useShop } from './shop.jsx'

const LINKS = [
  ['/account', 'person', 'My Profile'],
  ['/orders', 'box', 'Orders'],
  ['/coupons', 'coupon', 'Coupons'],
  ['/saved-cards', 'wallet', 'Saved Cards & Wallet'],
  ['/addresses', 'pin', 'Saved Addresses'],
  ['/wishlist', 'heart', 'Wishlist'],
  ['/gift-cards', 'gift', 'Gift Cards'],
  ['/notifications', 'bell', 'Notifications'],
]

/** The signed-in person's name in the header, which opens a list of their pages. */
export default function AccountMenu() {
  const { session, signOut, unread, reloadUnread } = useShop()
  const { key } = useLocation()
  const [open, setOpen] = useState(false)
  const menu = useRef(null)
  const button = useRef(null)

  useEffect(() => {
    setOpen(false)
    reloadUnread()
  }, [key, reloadUnread])

  useEffect(() => {
    if (!open) return
    const closeOutside = (e) => {
      if (!menu.current.contains(e.target)) setOpen(false)
    }
    const closeOnEscape = (e) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      button.current.focus()
    }
    document.addEventListener('pointerdown', closeOutside)
    document.addEventListener('focusin', closeOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOutside)
      document.removeEventListener('focusin', closeOutside)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [open])

  return (
    <div className="account" ref={menu}>
      <button ref={button} className="account-button" aria-expanded={open} aria-controls="account-menu" onClick={() => setOpen(!open)}>
        <Icon name="person" />
        <span className="account-name">{session.name.trim().split(/\s+/)[0]}</span>
        <Icon name="arrow" />
      </button>
      {open && (
        <div className="account-menu" id="account-menu">
          <p>Your Account</p>
          <ul>
            {LINKS.map(([to, icon, label]) => (
              <li key={to}>
                <Link to={to}>
                  <Icon name={icon} />{label}
                  {to === '/notifications' && unread > 0 && <span className="count" aria-label={`${unread} new`}>{unread}</span>}
                </Link>
              </li>
            ))}
            {session.role === 'ADMIN' && <li><Link to="/admin"><Icon name="shop" />Manage shop</Link></li>}
            <li><button onClick={signOut}><Icon name="logout" />Logout</button></li>
          </ul>
        </div>
      )}
    </div>
  )
}
