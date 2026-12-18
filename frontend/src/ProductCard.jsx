import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ActionIcon, Button, Text, VisuallyHidden } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { IconArrowDown, IconCheck, IconHeart, IconHeartFilled, IconMinus, IconPlus, IconShoppingCartPlus, IconStarFilled, IconTrash } from '@tabler/icons-react'
import { MAX_QUANTITY, cartKey, useShop } from './shop.jsx'
import { Photo } from './ui.jsx'
import { t } from './i18n.js'

export const sayAdded = (product) =>
  notifications.show({ title: t('Added to cart'), message: product.name, icon: <IconCheck size={18} aria-hidden />, closeButtonProps: { 'aria-label': t('Close') } })

export default function ProductCard({ product }) {
  const { cart, config, setQuantity } = useShop()
  const inCart = cart[product.id] ?? 0
  const soldOut = product.stock === 0
  const choices = product.variants ?? []
  const prices = choices.map((v) => v.price)
  const from = choices.length > 0 && Math.min(...prices) !== Math.max(...prices)
  return (
    <li className={soldOut ? 'product-card sold-out' : 'product-card'}>
      <Link to={`/product/${product.id}`} className="product-card-link">
        <div className="card-photo"><Photo product={product} /></div>
        <Text className="product-name" size="sm" lh={1.35} lineClamp={2}>{product.name}</Text>
        {product.reviewCount > 0 && <RatingChip value={product.rating} count={product.reviewCount} />}
        <Price price={product.price} mrp={product.mrp} from={from} />
        {soldOut
          ? <Text size="xs" fw={600} c="red.8">{t('Out of stock')}</Text>
          : product.stock <= 5
            ? <Text size="xs" fw={600} c="red.8" className="number">{t('Only {n} left', { n: product.stock })}</Text>
            : product.price >= config.freeDeliveryAbove
              ? <Text size="xs" fw={600} c="gray.8">{t('Free delivery')}</Text>
              : choices.length > 0 && <Text size="xs" c="gray.7">{t('{n} choices', { n: choices.length })}</Text>}
      </Link>
      <div className="card-action">
        {choices.length > 0 ? (
          <Button component={Link} to={`/product/${product.id}`} size="sm" fullWidth variant="light" disabled={soldOut}
            aria-label={t('Choose {name}', { name: product.name })}>
            {t(soldOut ? 'Out of stock' : 'Choose')}
          </Button>
        ) : soldOut && inCart === 0 ? (
          <Button size="sm" fullWidth variant="default" disabled>{t('Out of stock')}</Button>
        ) : inCart > 0 ? (
          <CartStepper product={product} size={36} />
        ) : (
          <Button
            size="sm"
            px="xs"
            fullWidth
            variant="light"
            leftSection={<IconShoppingCartPlus size={17} aria-hidden />}
            aria-label={t('Add {name} to cart', { name: product.name })}
            onClick={() => {
              setQuantity(product.id, 1)
              sayAdded(product)
            }}
          >
            {t('Add to cart')}
          </Button>
        )}
      </div>
      <HeartButton product={product} />
    </li>
  )
}

/** The average rating on a small green tag, with how many people rated: 4.3 ★ | 95 */
export function RatingChip({ value, count, size = 'xs' }) {
  if (!count) return null
  return (
    <span className={`rating-chip ${size}`} role="img"
      aria-label={t(count === 1 ? 'Rated {value} out of 5, {n} review' : 'Rated {value} out of 5, {n} reviews', { value: value.toFixed(1), n: count })}>
      <span className="rating-chip-value number" aria-hidden>{value.toFixed(1)} <IconStarFilled size={size === 'xs' ? 11 : 14} /></span>
      <span className="rating-chip-count number" aria-hidden>{count}</span>
    </span>
  )
}

/** Our price, and when the owner gave the printed price (MRP) above it, the saving: ↓34% ₹735 ₹488 */
export function Price({ price, mrp, from, big }) {
  const { money } = useShop()
  const off = mrp && Number(mrp) > Number(price) ? Math.round((1 - Number(price) / Number(mrp)) * 100) : 0
  return (
    <div className={big ? 'price big' : 'price'}>
      {off > 0 && (
        <>
          <span className="price-off number"><IconArrowDown size={big ? 18 : 14} stroke={2.5} aria-hidden />{off}%<VisuallyHidden> {t('off')}</VisuallyHidden></span>
          <s className="price-mrp number"><VisuallyHidden>{t('MRP')} </VisuallyHidden>{money(mrp)}</s>
        </>
      )}
      <span className="price-now number">{from && <span className="price-from">{t('From')} </span>}{money(price)}</span>
    </div>
  )
}

/** − 2 in cart +: changes how many of a product (or of one choice of it) are in the cart. At 1 the minus removes it. */
export function CartStepper({ product: item, variant, size = 42, words = true, ...props }) {
  const { cart, setQuantity } = useShop()
  const key = cartKey(item, variant)
  const product = variant ? { ...item, name: `${item.name} (${variant.label})`, stock: variant.stock } : item
  const inCart = cart[key] ?? 0
  const max = Math.min(product.stock, MAX_QUANTITY)
  const step = (label, Icon, next, disabled) => (
    <ActionIcon variant="filled" color="brand.8" size={size} aria-label={label} disabled={disabled} onClick={() => setQuantity(key, next)}>
      <Icon size={18} aria-hidden />
    </ActionIcon>
  )
  return (
    <ActionIcon.Group className="cart-stepper" role="group" aria-label={t('{name} in your cart', { name: product.name })} w="100%" {...props}>
      {inCart === 1
        ? step(t('Remove {name} from cart', { name: product.name }), IconTrash, 0, false)
        : step(t('One fewer {name}', { name: product.name }), IconMinus, inCart - 1, false)}
      <ActionIcon.GroupSection variant="light" color="brand" h={size} px={4} fz="sm" fw={700} c="brand.9" style={{ flex: 1, minWidth: 0, whiteSpace: 'nowrap' }} aria-live="polite">
        <span className="number">{inCart}</span><span className={words ? 'cart-stepper-word' : 'visually-hidden'}>&nbsp;{t('in cart')}</span>
      </ActionIcon.GroupSection>
      {step(t('One more {name}', { name: product.name }), IconPlus, inCart + 1, inCart >= max)}
    </ActionIcon.Group>
  )
}

/** Adds to or removes from the wishlist. Visitors are asked to sign in first. */
export function HeartButton({ product }) {
  const { session, wishlist, setWished } = useShop()
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const wished = wishlist.some((p) => p.id === product.id)
  const Icon = wished ? IconHeartFilled : IconHeart
  return (
    <ActionIcon
      className="heart"
      variant="white"
      size={40}
      radius="xl"
      color={wished ? 'red.7' : 'gray.7'}
      aria-label={t('{name} in wishlist', { name: product.name })}
      aria-pressed={wished}
      title={t(wished ? 'Remove from wishlist' : 'Add to wishlist')}
      onClick={() => (session ? setWished(product.id, !wished) : navigate('/sign-in', { state: { from: pathname + search } }))}
    >
      <Icon size={20} aria-hidden />
    </ActionIcon>
  )
}
