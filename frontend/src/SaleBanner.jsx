import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ActionIcon, Button } from '@mantine/core'
import { IconX } from '@tabler/icons-react'
import { useShop } from './shop.jsx'
import { t as tr } from './i18n.js'

export const THEMES = {
  festival: { label: 'Festival (Diwali, Holi, Eid)', bg: '#7a1f0f', title: '#ffc933', text: '#fff', button: '#ffc933', buttonText: '#3b1207' },
  school: { label: 'Back to school', bg: '#1d4e89', title: '#fff', text: '#fff', button: '#ffc933', buttonText: '#18211d' },
  sale: { label: 'Sale', bg: '#a8241a', title: '#fff', text: '#fff', button: '#fff', buttonText: '#a8241a' },
}

/** The banner as shoppers see it. Used on the home page, and as the preview while editing. */
export function BannerView({ banner, onClose }) {
  const t = THEMES[banner.theme] ?? THEMES.festival
  return (
    <aside className="sale-banner" style={{ background: t.bg, color: t.text }} aria-label={tr('Offer')}>
      <div className="sale-banner-words">
        <strong style={{ color: t.title }}>{banner.title}</strong>
        {banner.text && <span>{banner.text}</span>}
      </div>
      {banner.link && banner.linkLabel && (
        <Button component={Link} to={banner.link} size="sm" radius="xl" style={{ background: t.button, color: t.buttonText, flex: 'none' }}>
          {banner.linkLabel}
        </Button>
      )}
      {onClose && (
        <ActionIcon className="sale-banner-close" variant="transparent" aria-label={tr('Hide this offer')} onClick={onClose} style={{ color: t.text, flex: 'none' }}>
          <IconX size={18} aria-hidden />
        </ActionIcon>
      )}
    </aside>
  )
}

/** On the home page while the owner's banner is on. Hidden for the rest of the visit once closed. */
export default function SaleBanner() {
  const { config } = useShop()
  const key = config.banner ? `shop.bannerClosed:${config.banner.title}` : ''
  const [closed, setClosed] = useState(() => key && sessionStorage.getItem(key) === '1')
  if (!config.banner || closed) return null
  return (
    <BannerView
      banner={config.banner}
      onClose={() => {
        sessionStorage.setItem(key, '1')
        setClosed(true)
      }}
    />
  )
}
