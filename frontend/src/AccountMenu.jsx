import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Badge, Button, Indicator, Menu, Text } from '@mantine/core'
import {
  IconBell, IconBuildingStore, IconChevronDown, IconCoins, IconGift, IconHeart, IconLogout, IconMapPin, IconPackage, IconTicket, IconUser, IconWallet,
} from '@tabler/icons-react'
import { useShop } from './shop.jsx'
import { t } from './i18n.js'

/** Also the sidebar on these pages. */
export const ACCOUNT_LINKS = [
  ['/account', IconUser, 'My Profile'],
  ['/orders', IconPackage, 'Orders'],
  ['/coupons', IconTicket, 'Coupons'],
  ['/points', IconCoins, 'My points'],
  ['/saved-cards', IconWallet, 'Saved Cards & Wallet'],
  ['/addresses', IconMapPin, 'Saved Addresses'],
  ['/wishlist', IconHeart, 'Wishlist'],
  ['/gift-cards', IconGift, 'Gift Cards'],
  ['/notifications', IconBell, 'Notifications'],
]

/** The signed-in person's name in the header, which opens a list of their pages. */
export default function AccountMenu() {
  const { session, signOut, unread, reloadUnread } = useShop()
  const { key } = useLocation()
  useEffect(reloadUnread, [key, reloadUnread])

  return (
    <Menu width={250} position="bottom-end" shadow="lg" radius="lg">
      <Menu.Target>
        <Button
          className="header-button"
          aria-label={t('Account, {name}', { name: session.name })}
          variant="subtle"
          leftSection={<Indicator color="label.6" disabled={!unread}><IconUser size={22} aria-hidden /></Indicator>}
          rightSection={<IconChevronDown size={16} aria-hidden />}
        >
          <Text component="span" className="account-name" inherit truncate maw="8rem">{session.name.trim().split(/\s+/)[0]}</Text>
        </Button>
      </Menu.Target>
      <Menu.Dropdown>
        {session.role === 'ADMIN' && (
          <>
            <Menu.Item component={Link} to="/admin" fw={600} leftSection={<IconBuildingStore size={18} aria-hidden />}>{t('Manage shop')}</Menu.Item>
            <Menu.Divider />
          </>
        )}
        {ACCOUNT_LINKS.map(([to, Icon, label]) => (
          <Menu.Item key={to} component={Link} to={to} leftSection={<Icon size={18} aria-hidden />} rightSection={to === '/notifications' && <UnreadBadge />}>
            {t(label)}
          </Menu.Item>
        ))}
        <Menu.Divider />
        <Menu.Item onClick={signOut} leftSection={<IconLogout size={18} aria-hidden />}>{t('Logout')}</Menu.Item>
      </Menu.Dropdown>
    </Menu>
  )
}

export function UnreadBadge() {
  const { unread } = useShop()
  return unread > 0 && <Badge size="sm" color="label.6" c="black" aria-label={t('{n} new', { n: unread })}>{unread}</Badge>
}
