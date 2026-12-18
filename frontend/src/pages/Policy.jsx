import { Link, useParams } from 'react-router-dom'
import { Alert, Anchor, List, Paper, Stack, Text, Title } from '@mantine/core'
import { IconInfoCircle } from '@tabler/icons-react'
import { useShop } from '../shop.jsx'
import { t } from '../i18n.js'
import { Empty, useTitle } from '../ui.jsx'
import {
  COURT_CITY, DELIVERY_TIMES, LEGAL_NAME, REFUND_TIME, RETURN_RULES, SHOP_ADDRESS, SHOP_EMAIL, SHOP_HOURS, SHOP_PHONE, SHOP_PHONES, TERMS, telLink, WHATSAPP_NUMBER,
} from '../shopDetails.js'

/**
 * The policy pages. What the shop's software does is stated as fact; everything that is the owner's own promise
 * (delivery times, returns, terms) comes from shopDetails.js. A page shows to customers only once those are filled in.
 */
export const POLICIES = [
  { slug: 'contact', title: 'Contact us', ready: () => Boolean(SHOP_PHONE || SHOP_EMAIL || WHATSAPP_NUMBER) },
  { slug: 'shipping', title: 'Shipping and delivery', ready: () => DELIVERY_TIMES.length > 0 },
  { slug: 'refunds', title: 'Cancellations, returns and refunds', ready: () => RETURN_RULES.length > 0 && Boolean(REFUND_TIME) },
  { slug: 'privacy', title: 'Privacy policy', ready: () => Boolean(SHOP_EMAIL || SHOP_PHONE) },
  { slug: 'terms', title: 'Terms of use', ready: () => TERMS.length > 0 && Boolean(COURT_CITY) },
]

/** The policy pages a visitor can open: the ready ones, or all of them for the owner. */
export function usePolicies() {
  const { session } = useShop()
  const isOwner = session?.role === 'ADMIN'
  return POLICIES.filter((p) => isOwner || p.ready())
}

const whatsappLink = (n) => `https://wa.me/${n}`
const shown = (n) => (n.startsWith('91') && n.length === 12 ? `+91 ${n.slice(2, 7)} ${n.slice(7)}` : `+${n}`)

export default function Policy() {
  const { slug } = useParams()
  const { session } = useShop()
  const isOwner = session?.role === 'ADMIN'
  const policy = POLICIES.find((p) => p.slug === slug)
  useTitle(policy ? t(policy.title) : t('Page not found'))
  if (!policy || (!policy.ready() && !isOwner)) {
    return <Empty icon={IconInfoCircle} title={t('Page not found')} titleOrder={1} />
  }
  const Body = BODIES[slug]
  return (
    <Stack maw={760} gap="lg" className="policy">
      <Title order={1}>{t(policy.title)}</Title>
      {!policy.ready() && (
        <Alert color="label" icon={<IconInfoCircle aria-hidden />} title="Only you see this page for now">
          Customers see it once you fill in the parts marked "To add", in frontend/src/shopDetails.js.
        </Alert>
      )}
      <Body />
      {slug !== 'contact' && <Text size="sm" c="gray.7">{t('Questions?')} <Anchor component={Link} to="/policies/contact" inherit>{t('Contact us')}</Anchor></Text>}
    </Stack>
  )
}

/** A box only the owner sees, naming what to fill in. */
function ToAdd({ children }) {
  const { session } = useShop()
  if (session?.role !== 'ADMIN') return null
  return <Paper p="sm" bg="label.0" withBorder className="to-add-box"><Text size="sm"><strong>To add:</strong> {children}</Text></Paper>
}

function Section({ title, children }) {
  return (
    <section>
      <Title order={2} size="h4" mb="xs">{title}</Title>
      <Stack gap="xs">{children}</Stack>
    </section>
  )
}

function Lines({ lines }) {
  return <List spacing={6}>{lines.map((l) => <List.Item key={l}>{l}</List.Item>)}</List>
}

function Contact() {
  const { config } = useShop()
  return (
    <>
      <Section title={LEGAL_NAME || config.name}>
        {SHOP_ADDRESS ? <Text>{SHOP_ADDRESS}</Text> : <ToAdd>SHOP_ADDRESS, your shop's address</ToAdd>}
        {SHOP_HOURS && <Text>{t('Open')}: {SHOP_HOURS}</Text>}
      </Section>
      <Section title={t('Reach us')}>
        {SHOP_PHONE ? <Text>{t('Phone')}: {SHOP_PHONES.map((n, i) => <span key={n}>{i > 0 && ', '}<Anchor href={telLink(n)}>{n}</Anchor></span>)}</Text> : <ToAdd>SHOP_PHONE</ToAdd>}
        {SHOP_EMAIL ? <Text>{t('Email')}: <Anchor href={`mailto:${SHOP_EMAIL}`}>{SHOP_EMAIL}</Anchor></Text> : <ToAdd>SHOP_EMAIL</ToAdd>}
        {WHATSAPP_NUMBER
          ? <Text>WhatsApp: <Anchor href={whatsappLink(WHATSAPP_NUMBER)} target="_blank" rel="noopener noreferrer">{shown(WHATSAPP_NUMBER)}</Anchor></Text>
          : <ToAdd>WHATSAPP_NUMBER, if you want customers to message you on WhatsApp</ToAdd>}
        <Text>{t('For a question about an order, please mention its order number.')}</Text>
      </Section>
    </>
  )
}

function Shipping() {
  const { config, money } = useShop()
  return (
    <>
      <Section title={t('Delivery charge')}>
        <Text>{t('Delivery costs {fee}. It is free on orders of {free} or more.', { fee: money(config.deliveryFee), free: money(config.freeDeliveryAbove) })}</Text>
      </Section>
      <Section title={t('Where we deliver')}>
        {config.pincodeCheck
          ? <Text>{t('We deliver to the PIN codes we serve. Check yours on any product page; checkout also tells you if we can deliver to your address.')}</Text>
          : <ToAdd>the PIN codes you deliver to, under Manage shop → Delivery areas. Without them, any PIN code can order.</ToAdd>}
      </Section>
      <Section title={t('How soon it arrives')}>
        {DELIVERY_TIMES.length ? <Lines lines={DELIVERY_TIMES} /> : <ToAdd>DELIVERY_TIMES, how soon orders arrive in each area</ToAdd>}
      </Section>
      <Section title={t('Following your order')}>
        <Text>{t('Your order page shows each step: placed, shipped and delivered. When it ships, we add the courier and tracking number there, and we send you a notification.')}</Text>
      </Section>
    </>
  )
}

function Refunds() {
  const { config } = useShop()
  return (
    <>
      <Section title={t('Cancelling an order')}>
        <Text>{t('You can cancel an order from its page in Your orders until it is shipped. After that, it cannot be cancelled.')}</Text>
        {config.onlinePayment && (
          <Text>{t('If you paid online, the full amount goes back to how you paid, through our payment provider Razorpay. Banks usually take 5 to 7 working days to show it.')}</Text>
        )}
        <Text>{t('Loyalty points used on a cancelled order are given back to you.')}</Text>
      </Section>
      <Section title={t('Returns')}>
        {RETURN_RULES.length ? <Lines lines={RETURN_RULES} /> : <ToAdd>RETURN_RULES: which items can be returned, within how many days, and in what condition</ToAdd>}
      </Section>
      <Section title={t('Refunds for returns')}>
        {REFUND_TIME ? <Text>{REFUND_TIME}</Text> : <ToAdd>REFUND_TIME: how and when you refund a returned item</ToAdd>}
      </Section>
    </>
  )
}

function Privacy() {
  const { config } = useShop()
  const ways = [t('email and password'), config.otpLogin && t('a code sent to your mobile'), config.googleClientId && 'Google', config.facebookLogin && 'Facebook'].filter(Boolean)
  return (
    <>
      <Section title={t('What we keep')}>
        <Lines lines={[
          t('Your name, and the email address or mobile number you sign in with.'),
          t('The delivery addresses you give us, and the ones you choose to save.'),
          t('Your orders, wishlist, reviews, loyalty points and notifications.'),
        ]} />
        <Text>{t('We use these only to take, deliver and support your orders, and to show you your account. We do not sell them.')}</Text>
      </Section>
      <Section title={t('Signing in')}>
        <Text>{t('You can sign in with: {ways}.', { ways: ways.join(', ') })}</Text>
        {(config.googleClientId || config.facebookLogin) && (
          <Text>{t('With Google or Facebook, we keep only your name and email address from them.')}</Text>
        )}
      </Section>
      {config.onlinePayment && (
        <Section title={t('Payments')}>
          <Text>{t('Online payments are handled by Razorpay. Your card and UPI details go to Razorpay and never reach this shop.')}</Text>
        </Section>
      )}
      {config.smsUpdates && (
        <Section title={t('Text messages')}>
          <Text>{t('If you turn on order updates by SMS in your profile, we send texts about your orders through MSG91. You can turn them off at any time.')}</Text>
        </Section>
      )}
      <Section title={t('On your device')}>
        <Text>{t('Your browser keeps your cart, your sign-in, your language and the products you viewed recently, so the shop remembers them. This shop adds no advertising or tracking cookies.')}</Text>
      </Section>
      <Section title={t('Deleting your account')}>
        <Text>{t('You can delete your account from My Profile. We then remove your name, email, mobile number, saved addresses, wishlist and points, and your reviews no longer show your name. Past orders stay in our sales records with the delivery address on them.')}</Text>
      </Section>
    </>
  )
}

function Terms() {
  const { config } = useShop()
  return (
    <>
      <Section title={t('Who runs this shop')}>
        <Text>{LEGAL_NAME || config.name}{SHOP_ADDRESS ? `, ${SHOP_ADDRESS}` : ''}</Text>
        {!SHOP_ADDRESS && <ToAdd>SHOP_ADDRESS</ToAdd>}
      </Section>
      <Section title={t('Prices and orders')}>
        <Text>{t('Prices are in Indian rupees. The price you pay is the one shown at checkout when you place the order.')}</Text>
        <Text>{t('An order is confirmed when it appears in Your orders.')}</Text>
      </Section>
      <Section title={t('Our terms')}>
        {TERMS.length ? <Lines lines={TERMS} /> : <ToAdd>TERMS: your own rules for buying from the shop</ToAdd>}
      </Section>
      <Section title={t('Disputes')}>
        {COURT_CITY ? <Text>{t('These terms follow the laws of India. Disputes are settled by the courts of {city}.', { city: COURT_CITY })}</Text> : <ToAdd>COURT_CITY</ToAdd>}
      </Section>
    </>
  )
}

const BODIES = { contact: Contact, shipping: Shipping, refunds: Refunds, privacy: Privacy, terms: Terms }
