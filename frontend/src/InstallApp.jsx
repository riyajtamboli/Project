import { useEffect, useState } from 'react'
import { Button, Text } from '@mantine/core'
import { IconDeviceMobileDown } from '@tabler/icons-react'
import { t } from './i18n.js'

// Chrome on Android (and desktop) offers installing once the page has loaded; we keep the offer for our button.
let offer = null
const listeners = new Set()
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    offer = e
    listeners.forEach((l) => l())
  })
  window.addEventListener('appinstalled', () => {
    offer = null
    listeners.forEach((l) => l())
  })
}

const installed = () => window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true
const iPhone = () => /iphone|ipad|ipod/i.test(navigator.userAgent) && !installed()

/** "Install app" where the browser can do it; on iPhone, the two taps that do it. Nothing once installed. */
export default function InstallApp() {
  const [, redraw] = useState(0)
  useEffect(() => {
    const l = () => redraw((n) => n + 1)
    listeners.add(l)
    return () => listeners.delete(l)
  }, [])

  if (installed()) return null
  if (offer) {
    return (
      <Button
        variant="default"
        size="sm"
        leftSection={<IconDeviceMobileDown size={18} aria-hidden />}
        onClick={async () => {
          const shown = offer
          offer = null
          await shown.prompt()
          redraw((n) => n + 1)
        }}
      >
        {t('Install the app')}
      </Button>
    )
  }
  if (iPhone()) {
    return <Text size="sm" c="gray.7">{t('Get the app: tap Share, then “Add to Home Screen”.')}</Text>
  }
  return null
}
