import '@fontsource/rakkas/latin-400.css'
import { VisuallyHidden } from '@mantine/core'
import { useShop } from './shop.jsx'
import { t } from './i18n.js'
import { glideTo } from './smoothScroll.js'
import Waves from './vendor/Waves.jsx'
import './ShopSign.css'

import { COUNTER_PHOTO, SHOP_ADDRESS, SHOP_HOURS, SHOP_PHONE, SHOP_PHONES, SHOPFRONT_PHOTO, telLink } from './shopDetails.js'

/** The top of the front page: the shop's shutter, with what it sells. */
export default function ShopSign() {
  const { config, money, session } = useShop()
  const isOwner = session?.role === 'ADMIN'
  return (
    <section className="sign">
      {/* The name is already in the header; this keeps it as the page's main heading for screen readers and search. */}
      <VisuallyHidden component="h1">{config.name}</VisuallyHidden>
      <div className="shutter">
        {/* The page's one moving thing. It pauses off screen and holds still for "reduce motion". */}
        <Waves rotation={90} spacing={24} lineWidth={5} lineColor="#b8cffd" amplitude={5} scale={0.5} twist={0.3} speed={1.2} mouseRadius={200} mouseStrength={0.35} bounce={0.2} clickRipple={false} intro={false} dpr={1.5} />
        <div className={SHOPFRONT_PHOTO || isOwner ? 'shutter-content' : 'shutter-content no-photo'}>
          <div>
            <p className="shutter-words">{t('Everything you need,')} <span>{t('all in one shop')}</span></p>
            <a
              className="shutter-button"
              href="#products"
              onClick={(e) => {
                e.preventDefault()
                glideTo(document.getElementById('products'))
              }}
            >
              {t("See what's in stock")}
            </a>
            <p className="shutter-note">{t(config.onlinePayment ? 'Pay by UPI, card or cash.' : 'Pay in cash when it arrives.')} {t('Free delivery from {amount}.', { amount: money(config.freeDeliveryAbove) })}</p>
          </div>
          {SHOPFRONT_PHOTO
            ? <img className="shutter-photo" src={SHOPFRONT_PHOTO} alt={t('The front of {name}', { name: config.name })} />
            : isOwner && <OwnerNote className="shutter-photo">Photo to add: your shopfront</OwnerNote>}
        </div>
      </div>
    </section>
  )
}

/** The steps of ordering, painted on the shop's wall. Every line is how the shop really works. */
export function HowToOrder() {
  const { config, money } = useShop()
  const steps = [
    [t('Pick what you need'), t('Add it to your cart from the shelves above, or search for it at the top of the page.')],
    [t('Sign in'), t(config.otpLogin
      ? 'Create an account with your mobile number or email, so you can follow your order and see it later.'
      : 'Create an account with your email, so you can follow your order and see it later.')],
    [t('Tell us where'), t('Give your address. Delivery is {fee}, and free on orders of {free} or more.', { fee: money(config.deliveryFee), free: money(config.freeDeliveryAbove) })],
    config.onlinePayment
      ? [t('Pay your way'), t('Pay now by UPI or card, or in cash at your door. Changed your mind? You can cancel until the order is shipped, and online payments are refunded.')]
      : [t('Pay when it arrives'), t('Pay in cash at your door. Changed your mind? You can cancel until the order is shipped.')],
  ]
  return (
    <section className="sign wall" aria-labelledby="how-to-order">
      <div className="wall-inner">
        <div className="wall-head">
          <h2 id="how-to-order" className="wall-title">{t('How to')} <span>{t('order')}</span></h2>
          <a
            className="shutter-button"
            href="#products"
            onClick={(e) => {
              e.preventDefault()
              glideTo(document.getElementById('products'))
            }}
          >
            {t('Back to the shelves')}
          </a>
        </div>
        <ol className="wall-steps">
          {steps.map(([title, text]) => (
            <li key={title}>
              <h3>{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

/** Where the shop is. Its details come from shopDetails.js. */
export function FindTheShop() {
  const { config, session } = useShop()
  const isOwner = session?.role === 'ADMIN'
  const hasAny = SHOP_ADDRESS || SHOP_PHONE || SHOP_HOURS || COUNTER_PHOTO
  if (!hasAny && !isOwner) return null
  const detail = (label, value, what) =>
    (value || isOwner) && (
      <div className="find-detail">
        <dt>{label}</dt>
        <dd>{value || <span className="to-add">To add: {what}</span>}</dd>
      </div>
    )
  return (
    <section className="sign find" aria-labelledby="find-the-shop">
      <div className="find-inner">
        <div>
          <h2 id="find-the-shop" className="find-title">{t('Find the shop')}</h2>
          <dl>
            {detail(t('Address'), SHOP_ADDRESS, 'your address')}
            {detail(t('Phone'), SHOP_PHONE && <span className="find-phones">{SHOP_PHONES.map((n) => <a key={n} href={telLink(n)}>{n}</a>)}</span>, 'your phone number')}
            {detail(t('Open'), SHOP_HOURS, 'your opening hours')}
          </dl>
        </div>
        {COUNTER_PHOTO
          ? <img className="find-photo" src={COUNTER_PHOTO} alt={t('Inside {name}', { name: config.name })} />
          : isOwner && <OwnerNote className="find-photo">Photo to add: your counter or shelves</OwnerNote>}
      </div>
    </section>
  )
}

/** A box only the shop owner sees, saying what to fill in. Customers see nothing until it is filled. */
function OwnerNote({ className, children }) {
  return (
    <div className={`${className} empty`}>
      <p>
        {children}
        <small>Only you see this. Add it in frontend/src/shopDetails.js</small>
      </p>
    </div>
  )
}
