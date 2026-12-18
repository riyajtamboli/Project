import { useEffect, useState } from 'react'
import { Button, Group, Paper, Switch, Text, Title } from '@mantine/core'
import { IconBellRinging } from '@tabler/icons-react'
import { useShop } from './shop.jsx'
import { needsInstallFirst, pushState, turnOffPush, turnOnPush } from './push.js'
import { t } from './i18n.js'

function usePush() {
  const [state, setState] = useState(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let live = true
    pushState().then((s) => live && setState(s), () => live && setState('unsupported'))
    return () => { live = false }
  }, [])
  const change = (on, key) => {
    setBusy(true)
    setFailed(false)
    ;(on ? turnOnPush(key) : turnOffPush())
      .then(setState, () => setFailed(true))
      .finally(() => setBusy(false))
  }
  return { state, busy, failed, change }
}

function Hint({ state }) {
  if (state === 'blocked') {
    return <Text size="sm" c="gray.7">{t('Notifications are blocked for this site. Allow them in your browser\'s site settings (the icon next to the address), then come back.')}</Text>
  }
  if (state === 'unsupported') {
    return <Text size="sm" c="gray.7">{t(needsInstallFirst()
      ? 'On iPhone, first add the shop to your Home Screen: tap Share, then Add to Home Screen. Then open it from there.'
      : 'This browser can\'t show notifications. Try Chrome, Edge or Firefox.')}</Text>
  }
  return null
}

/** For the Account and Notifications pages: a switch for this phone or computer. */
export function PushSwitch() {
  const { config } = useShop()
  const { state, busy, failed, change } = usePush()
  if (!config.pushKey || state === null) return null
  return (
    <Paper withBorder p="lg" component="section">
      <Switch
        label={t('Show notifications on this device')}
        description={t('Order updates, points and back-in-stock alerts pop up even when the shop is closed.')}
        checked={state === 'on'}
        disabled={busy || state === 'blocked' || state === 'unsupported'}
        onChange={(e) => change(e.currentTarget.checked, config.pushKey)}
      />
      <Hint state={state} />
      {failed && <Text size="sm" c="red.8" mt="xs" role="alert">{t('That didn\'t work. Check your connection and try again.')}</Text>}
    </Paper>
  )
}

/** After an order is placed: offer updates on this phone, once, only if the customer hasn't decided yet. */
export function PushOffer() {
  const { config } = useShop()
  const { state, busy, failed, change } = usePush()
  const [hidden, setHidden] = useState(() => localStorage.getItem('shop.pushOffer') === 'no')
  if (!config.pushKey || state !== 'off' || hidden) return null
  const notNow = () => {
    localStorage.setItem('shop.pushOffer', 'no')
    setHidden(true)
  }
  return (
    <Paper withBorder p="lg" component="section" className="push-offer">
      <Group gap="sm" wrap="nowrap" align="flex-start">
        <IconBellRinging size={26} aria-hidden style={{ flexShrink: 0 }} />
        <div>
          <Title order={2} size="h4">{t('Get updates on this phone')}</Title>
          <Text size="sm" mt={4}>{t('We\'ll tell you when your order ships and when it arrives.')}</Text>
          {failed && <Text size="sm" c="red.8" mt="xs" role="alert">{t('That didn\'t work. Check your connection and try again.')}</Text>}
          <Group gap="sm" mt="md">
            <Button size="sm" loading={busy} onClick={() => change(true, config.pushKey)}>{t('Turn on')}</Button>
            <Button size="sm" variant="subtle" onClick={notNow}>{t('Not now')}</Button>
          </Group>
        </div>
      </Group>
    </Paper>
  )
}
