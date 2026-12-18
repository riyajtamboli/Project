import { Button } from '@mantine/core'
import { IconBrandFacebookFilled } from '@tabler/icons-react'
import { t } from './i18n.js'

/** Goes to Facebook, which sends the person back signed in. `to` is the page to show afterwards. */
export default function FacebookButton({ register, to }) {
  const href = `/api/auth/facebook/start${to ? `?to=${encodeURIComponent(to)}` : ''}`
  return (
    <Button
      component="a"
      href={href}
      fullWidth
      radius="xl"
      h={40}
      color="#1877F2"
      leftSection={<IconBrandFacebookFilled size={20} aria-hidden />}
    >
      {t(register ? 'Sign up with Facebook' : 'Continue with Facebook')}
    </Button>
  )
}

/** What went wrong, from the address Facebook sign-in returned to. */
export const FACEBOOK_PROBLEMS = {
  cancelled: 'Facebook sign-in was cancelled. You can try again, or use another way below.',
  'no-email': "Facebook didn't share an email address, and we need one to send your orders. Allow email when Facebook asks, or sign up with your email below.",
  owner: "The shop owner's account signs in with its password.",
  taken: 'An account already uses the email on your Facebook. Sign in with its password or mobile number instead.',
  off: 'Signing in with Facebook is switched off.',
  failed: "Facebook couldn't confirm who you are. Try again.",
}
