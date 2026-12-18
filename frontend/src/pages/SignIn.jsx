import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom'
import { Alert, Anchor, Button, Container, Divider, Paper, PasswordInput, SegmentedControl, Stack, Text, TextInput, Title } from '@mantine/core'
import CodeSignIn from '../CodeSignIn.jsx'
import FacebookButton, { FACEBOOK_PROBLEMS } from '../FacebookButton.jsx'
import GoogleButton from '../GoogleButton.jsx'
import { api, writeSession } from '../api.js'
import { useShop } from '../shop.jsx'
import { ErrorNote, useSubmit, useTitle } from '../ui.jsx'
import { t } from '../i18n.js'

export default function SignIn({ register }) {
  const { session, loggedOut, config } = useShop()
  // Signing up starts with the mobile number when codes are on; signing in starts with the password.
  const [way, setWay] = useState(register ? 'code' : 'password')
  const facebookProblem = FACEBOOK_PROBLEMS[useSearchParams()[0].get('facebook')]
  const social = config.googleClientId || config.facebookLogin
  const byCode = config.otpLogin && way === 'code'
  const { state } = useLocation()
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const title = t(register ? 'Create account' : 'Sign in')
  useTitle(title)
  useEffect(() => {
    loggedOut.current = false
  }, [loggedOut])

  const { busy, error, submit } = useSubmit(async () => {
    writeSession(await api(register ? '/auth/register' : '/auth/login', { method: 'POST', body: form }))
  })

  if (session) return <Navigate to={state?.from ?? (session.role === 'ADMIN' ? '/admin' : '/')} replace />

  const field = (name) => ({
    value: form[name],
    onChange: (e) => setForm({ ...form, [name]: e.target.value }),
    error: error?.fields?.[name],
    required: true,
    withAsterisk: false,
    size: 'md',
  })

  return (
    <Container size={440} px={0} py={{ sm: 'xl' }}>
      <Paper withBorder p={{ base: 'lg', sm: 'xl' }}>
        <Title order={1} size="h2">{title}</Title>
        {state?.from === '/checkout' && <Text mt="xs" c="gray.7">{t('You need an account to order, so you can follow your delivery.')}</Text>}
        {facebookProblem && <Alert mt="md" color="red" variant="light"><Text size="sm" c="red.9">{t(facebookProblem)}</Text></Alert>}
        {social && (
          <>
            <Stack mt="lg" gap="sm">
              {config.googleClientId && <GoogleButton clientId={config.googleClientId} register={register} />}
              {config.facebookLogin && <FacebookButton register={register} to={state?.from} />}
            </Stack>
            <Divider my="lg" label={register && !config.otpLogin ? 'or with your email' : 'or'} />
          </>
        )}
        {config.otpLogin && (
          <SegmentedControl
            fullWidth
            mt={social ? 0 : 'lg'}
            value={way}
            onChange={setWay}
            data={register
              ? [{ value: 'code', label: t('Mobile number') }, { value: 'password', label: t('Email and password') }]
              : [{ value: 'password', label: t('Password') }, { value: 'code', label: t('Code by text') }]}
          />
        )}
        {byCode ? <Stack mt="lg"><CodeSignIn signUp={register} /></Stack> : (
        <Stack component="form" mt="lg" onSubmit={submit}>
          {register && <TextInput label={t('Name')} autoComplete="name" maxLength={100} {...field('name')} />}
          {register || !config.otpLogin
            ? <TextInput label={t('Email')} type="email" autoComplete="email" {...field('email')} />
            : <TextInput label={t('Email or mobile number')} autoComplete="username" {...field('email')} />}
          <PasswordInput
            label={t('Password')}
            {...field('password')}
            {...(register
              ? { autoComplete: 'new-password', minLength: 8, maxLength: 72, description: t('At least 8 characters') }
              : { autoComplete: 'current-password' })}
          />
          <ErrorNote error={error} />
          <Button type="submit" loading={busy} fullWidth>{title}</Button>
        </Stack>
        )}
        <Text mt="lg" ta="center">
          {t(register ? 'Already have an account?' : 'New here?')}{' '}
          <Anchor component={Link} to={register ? '/sign-in' : '/register'} state={state} fw={600}>{t(register ? 'Sign in' : 'Create account')}</Anchor>
        </Text>
      </Paper>
    </Container>
  )
}
