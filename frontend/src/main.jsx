import { Fragment, StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { ModalsProvider } from '@mantine/modals'
import { Notifications } from '@mantine/notifications'
import { useMediaQuery } from '@mantine/hooks'
import '@fontsource/mukta/400.css'
import '@fontsource/mukta/600.css'
import '@fontsource/mukta/700.css'
import '@mantine/core/styles.css'
import '@mantine/notifications/styles.css'
import './styles.css'
import App from './App.jsx'
import { ShopProvider } from './shop.jsx'
import { theme } from './theme.js'
import { currentLang } from './i18n.js'

// On phones toasts sit at the top, so they never cover the cart buttons a shopper taps next.
function Toasts() {
  const phone = useMediaQuery('(max-width: 48em)', false, { getInitialValueInEffect: false })
  return <Notifications position={phone ? 'top-center' : 'bottom-right'} autoClose={3000} limit={3} />
}

// Draws the shop again, in the new language, when the visitor changes it. The cart and sign-in are kept.
function LanguageRoot({ children }) {
  const [lang, setLang] = useState(currentLang)
  useEffect(() => {
    const changed = () => setLang(currentLang())
    window.addEventListener('language', changed)
    return () => window.removeEventListener('language', changed)
  }, [])
  return <Fragment key={lang}>{children}</Fragment>
}

// The offline helper that makes the shop installable. Only in the built site: in development it would keep old files.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}))
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <MantineProvider theme={theme} forceColorScheme="light">
      <Toasts />
      <BrowserRouter>
        <ShopProvider>
          <ModalsProvider>
            <LanguageRoot>
              <App />
            </LanguageRoot>
          </ModalsProvider>
        </ShopProvider>
      </BrowserRouter>
    </MantineProvider>
  </StrictMode>,
)
