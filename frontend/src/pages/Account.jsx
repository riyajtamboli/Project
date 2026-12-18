import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Alert, Avatar, Button, Group, Modal, Paper, PasswordInput, Stack, Switch, Text, TextInput, Title } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { api, useApi, writeSession } from '../api.js'
import { useShop } from '../shop.jsx'
import { ErrorNote, Loading, PageTitle, useSubmit, useTitle } from '../ui.jsx'
import { t } from '../i18n.js'
import { PushSwitch } from '../PushSwitch.jsx'

const done = (message) => notifications.show({ message, closeButtonProps: { 'aria-label': t('Close') } })

export default function Account() {
  const { session } = useShop()
  const { data: profile, error, reload } = useApi('/me/profile')
  useTitle('My Profile')

  return (
    <>
      <PageTitle>{t('My Profile')}</PageTitle>
      <Stack>
        <ErrorNote error={error} retry={reload} />
        {!profile && !error && <Loading what="profile" rows={1} height={220} />}
        {profile && <ProfileForm profile={profile} />}
        {profile && <PushSwitch />}
        {profile && <PasswordForm hasPassword={profile.hasPassword} signedUpWith={profile.google ? 'Google' : profile.facebook ? 'Facebook' : t('a code by text')} onSet={reload} />}
        {profile && session.role !== 'ADMIN' && <DeleteAccount profile={profile} />}
      </Stack>
    </>
  )
}

function ProfileForm({ profile }) {
  const { session, config } = useShop()
  const [form, setForm] = useState({ name: profile.name, phone: profile.phone ?? '', email: profile.email ?? '', smsUpdates: profile.smsUpdates })
  const { busy, error, submit } = useSubmit(async () => {
    const saved = await api('/me/profile', { method: 'PUT', body: form })
    writeSession({ ...session, name: saved.name, email: saved.email })
    setForm({ name: saved.name, phone: saved.phone ?? '', email: saved.email ?? '', smsUpdates: saved.smsUpdates })
    done(t('Profile saved'))
  })
  const changed = form.name !== profile.name || form.phone !== (profile.phone ?? '') || form.email !== (profile.email ?? '')
    || form.smsUpdates !== profile.smsUpdates
  const validPhone = /^[6-9]\d{9}$/.test(form.phone)

  return (
    <Paper withBorder p="lg">
      <Group wrap="nowrap" mb="lg">
        <Avatar color="brand" size="lg" radius="xl" aria-hidden>{form.name.trim()[0]?.toUpperCase()}</Avatar>
        <div style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
          <Title order={2} size="h4">{profile.name}</Title>
          <Text c="gray.7">{profile.email ?? profile.phone}</Text>
        </div>
      </Group>
      <Stack component="form" maw={400} onSubmit={submit}>
        <TextInput label={t('Name')} required maxLength={100} autoComplete="name" value={form.name} error={error?.fields?.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <TextInput
          label={t('Email')}
          type="email"
          autoComplete="email"
          maxLength={190}
          description={t(profile.email ? 'You can sign in with this' : 'Optional. Add one to sign in with it too.')}
          value={form.email}
          error={error?.fields?.email}
          onChange={(e) => setForm({ ...form, email: e.target.value.trim() })}
        />
        <TextInput
          label={t('Mobile number')}
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          pattern="[6-9][0-9]{9}"
          title="10-digit mobile number"
          description={t(config.otpLogin ? '10 digits, without +91. Lets you sign in with a code by text.' : 'Optional. 10 digits, without +91')}
          value={form.phone}
          error={error?.fields?.phone}
          onChange={(e) => setForm({ ...form, phone: e.target.value.trim() })}
        />
        {config.smsUpdates && (
          <Switch
            label={t('Text me order updates')}
            description={t(validPhone ? 'When your order is placed, ships, arrives or is cancelled. You will still see them under Notifications.' : 'Add your mobile number first.')}
            disabled={!validPhone}
            checked={form.smsUpdates && validPhone}
            onChange={(e) => setForm({ ...form, smsUpdates: e.currentTarget.checked })}
          />
        )}
        <ErrorNote error={error?.fields && Object.keys(error.fields).length ? null : error} />
        <Button type="submit" loading={busy} disabled={!changed} style={{ alignSelf: 'start' }}>{t('Save profile')}</Button>
      </Stack>
    </Paper>
  )
}

const BLANK = { currentPassword: '', newPassword: '' }

/** Accounts made with Google or Facebook have no password until the person sets one here. */
function PasswordForm({ hasPassword, signedUpWith, onSet }) {
  const [form, setForm] = useState(BLANK)
  const { busy, error, submit } = useSubmit(async () => {
    await api('/auth/password', { method: 'PUT', body: hasPassword ? form : { newPassword: form.newPassword } })
    setForm(BLANK)
    done(t(hasPassword ? 'Password changed' : 'Password set'))
    if (!hasPassword) onSet()
  })
  const field = (name, label, props) => (
    <PasswordInput label={t(label)} value={form[name]} onChange={(e) => setForm({ ...form, [name]: e.target.value })} error={error?.fields?.[name]} required {...props} />
  )
  return (
    <Paper withBorder p="lg">
      <Title order={2} size="h4" mb={hasPassword ? 'md' : 'xs'}>{t(hasPassword ? 'Change password' : 'Set a password')}</Title>
      {!hasPassword && <Text c="gray.7" maw="38rem" mb="md">{t('You signed up with {way}. A password lets you sign in without it as well.', { way: signedUpWith })}</Text>}
      <Stack component="form" maw={400} onSubmit={submit}>
        {hasPassword && field('currentPassword', 'Current password', { autoComplete: 'current-password' })}
        {field('newPassword', 'New password', { autoComplete: 'new-password', minLength: 8, maxLength: 72, description: t('At least 8 characters') })}
        <ErrorNote error={error} />
        <Button type="submit" loading={busy} style={{ alignSelf: 'start' }}>{t(hasPassword ? 'Change password' : 'Set password')}</Button>
      </Stack>
    </Paper>
  )
}

/** Confirmed with the password, or by typing the email for accounts that have none. */
function DeleteAccount({ profile }) {
  const { signOut } = useShop()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [password, setPassword] = useState('')
  const deleted = useRef(false)
  const signOutLater = useRef(signOut)
  signOutLater.current = signOut
  // Sign out only once this page has closed. Signing out while it is open would send the person to Sign in.
  useEffect(() => () => {
    if (deleted.current) signOutLater.current()
  }, [])
  const { busy, error, submit } = useSubmit(async () => {
    await api('/me/delete', { method: 'POST', body: profile.hasPassword ? { password } : { confirm: password } })
    setOpen(false)
    deleted.current = true
    navigate('/', { replace: true })
    done(t('Your account is deleted'))
  })
  useEffect(() => {
    if (!open) setPassword('')
  }, [open])

  return (
    <Paper withBorder p="lg">
      <Title order={2} size="h4" mb="xs">{t('Delete account')}</Title>
      <Text c="gray.7" maw="38rem" mb="md">
        {t('This removes your name, email, mobile number, saved addresses, wishlist, points and notifications, and signs you out.')}{' '}
        {t('The shop keeps a record of your past orders, as it must for its accounts.')}
      </Text>
      <Button variant="outline" color="red.8" onClick={() => setOpen(true)}>{t('Delete my account')}</Button>
      <Modal opened={open} onClose={() => setOpen(false)} title={<Text component="span" fw={700} size="lg">{t('Delete your account?')}</Text>} centered closeButtonProps={{ 'aria-label': t('Close') }}>
        <Stack component="form" onSubmit={submit}>
          <Alert color="red" variant="light">
            <Text size="sm" c="red.9">
              {t("You can't undo this.")} {profile.hasPassword ? t('Enter your password to confirm.') : <>{t('Type this to confirm:')} <strong>{profile.email ?? profile.phone}</strong></>}
            </Text>
          </Alert>
          {profile.hasPassword
            ? <PasswordInput label={t('Password')} autoComplete="current-password" required data-autofocus value={password} onChange={(e) => setPassword(e.target.value)} />
            : <TextInput label={t(profile.email ? 'Email' : 'Mobile number')} autoComplete="off" required data-autofocus value={password} onChange={(e) => setPassword(e.target.value)} />}
          <ErrorNote error={error} />
          <Group justify="end">
            <Button variant="default" onClick={() => setOpen(false)}>{t('Go back')}</Button>
            <Button type="submit" color="red.8" loading={busy}>{t('Delete account')}</Button>
          </Group>
        </Stack>
      </Modal>
    </Paper>
  )
}
