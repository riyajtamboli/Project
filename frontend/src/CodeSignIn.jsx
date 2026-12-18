import { useEffect, useState } from 'react'
import { Anchor, Button, PinInput, Stack, Text, TextInput } from '@mantine/core'
import { api, writeSession } from './api.js'
import { ErrorNote, useSubmit } from './ui.jsx'
import { t } from './i18n.js'

const RESEND_AFTER = 30

/**
 * Signing up or in with a 6-digit code sent by text message. One code does both: a number with no account
 * gets one, after the person gives their name.
 */
export default function CodeSignIn({ signUp }) {
  const [phone, setPhone] = useState('')
  const [name, setName] = useState('')
  const [needName, setNeedName] = useState(signUp)
  const [sentTo, setSentTo] = useState(null)
  const [code, setCode] = useState('')
  const [wait, setWait] = useState(0)

  useEffect(() => {
    if (wait <= 0) return
    const tick = setTimeout(() => setWait(wait - 1), 1000)
    return () => clearTimeout(tick)
  }, [wait])

  const sending = useSubmit(async (to) => {
    const number = typeof to === 'string' ? to : phone
    await api('/auth/code/send', { method: 'POST', body: { phone: number } })
    setSentTo(number)
    setCode('')
    setWait(RESEND_AFTER)
  })
  const checking = useSubmit(async (value) => {
    const body = { phone: sentTo, code: typeof value === 'string' ? value : code, ...(needName && { name }) }
    try {
      writeSession(await api('/auth/code/check', { method: 'POST', body }))
    } catch (e) {
      if (e.status === 404) setNeedName(true) // a new number: ask for a name, then send the same code again
      throw e
    }
  })

  const nameField = (
    <TextInput label={t('Your name')} autoComplete="name" maxLength={100} required withAsterisk={false} size="md"
      value={name} onChange={(e) => setName(e.target.value)} data-autofocus={!signUp || undefined} />
  )

  if (!sentTo) {
    return (
      <Stack component="form" onSubmit={sending.submit}>
        {signUp && nameField}
        <TextInput
          label={t('Mobile number')}
          description={signUp ? t("We'll text you a code to confirm it") : undefined}
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          placeholder="10 digits, without +91"
          pattern="[6-9][0-9]{9}"
          title="10-digit mobile number"
          required
          withAsterisk={false}
          size="md"
          value={phone}
          onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
          error={sending.error?.fields?.phone}
        />
        <ErrorNote error={sending.error} />
        <Button type="submit" loading={sending.busy} fullWidth>{t('Text me a code')}</Button>
      </Stack>
    )
  }

  return (
    <Stack component="form" onSubmit={checking.submit}>
      <div>
        <Text fw={600}>{t('Enter the code')}</Text>
        <Text size="sm" c="gray.7">We sent a 6-digit code to {sentTo}. It works for 5 minutes.</Text>
      </div>
      <PinInput
        length={6}
        type="number"
        oneTimeCode
        size="md"
        value={code}
        onChange={setCode}
        onComplete={(value) => (!needName || name.trim()) && checking.submit(value)}
        ariaLabel={t('Code, digit')}
        autoFocus
        error={checking.error && checking.error.status !== 404}
      />
      {needName && !signUp && nameField}
      <ErrorNote error={checking.error ?? sending.error} />
      <Button type="submit" loading={checking.busy} disabled={code.length < 6 || (needName && !name.trim())} fullWidth>
        {t(needName ? 'Create account' : 'Sign in')}
      </Button>
      <Text size="sm" ta="center">
        {wait > 0
          ? t('You can ask for a new code in {n} s', { n: wait })
          : <Anchor component="button" type="button" onClick={() => sending.submit(sentTo)}>{t('Send a new code')}</Anchor>}
        {' · '}
        <Anchor component="button" type="button" onClick={() => setSentTo(null)}>{t('Use another number')}</Anchor>
      </Text>
    </Stack>
  )
}
