import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ActionIcon, Button, Card, Text } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { IconCheck, IconHeart, IconHeartFilled, IconMinus, IconPlus, IconShoppingCartPlus, IconTrash } from '@tabler/icons-react'
import { MAX_QUANTITY, cartKey, useShop } from './shop.jsx'
import { Stars } from './Reviews.jsx'
import { Photo, Stock } from './ui.jsx'
import { t } from './i18n.js'

export const sayAdded = (product) =>
  notifications.show({ title: t('Added to cart'), message: product.name, icon: <IconCheck size={18} aria-hidden />, closeButtonProps: { 'aria-label': t('Close') } })

export default function ProductCard({ product }) {
  const { cart, config, setQuantity, money } = useShop()
  const inCart = cart[product.id] ?? 0
  const soldOut = product.stock === 0
  const choices = product.variants ?? []
  const prices = choices.map((v) => v.price)
  const from = choices.length > 0 && Math.min(...prices) !== Math.max(...prices)
  return (
    <Card component="li" withBorder padding="md" className={soldOut ? 'product-card sold-out' : 'product-card'}>
      <Link to={`/product/${product.id}`}>
        <div className="card-photo"><Photo product={product} /></div>
        <Text size="sm" c="gray.7" mt="md">{product.category}</Text>
        <Text className="product-name" fw={600} lh={1.35} lineClamp={2}>{product.name}</Text>
        {product.reviewCount > 0 && <Stars value={product.rating} count={product.reviewCount} size="xs" />}
        <Text fz="xl" fw={750} mt={4} className="number">{from && <Text span fz="sm" fw={600} c="gray.7">{t('From')} </Text>}{money(product.price)}</Text>
        {choices.length > 0 && <Text size="sm" c="gray.7">{t('{n} choices', { n: choices.length })}</Text>}
        {!soldOut && <Stock count={product.stock} />}
        {!soldOut && product.price >= config.freeDeliveryAbove && <Text size="sm" fw={600} c="brand.8">{t('Free delivery')}</Text>}
      </Link>
      {choices.length > 0 ? (
        <Button component={Link} to={`/product/${product.id}`} mt="md" fullWidth variant="outline" disabled={soldOut}
          aria-label={t('Choose {name}', { name: product.name })}>
          {t(soldOut ? 'Out of stock' : 'Choose')}
        </Button>
      ) : soldOut && inCart === 0 ? (
        <Button mt="md" fullWidth variant="default" disabled>{t('Out of stock')}</Button>
      ) : inCart > 0 ? (
        <CartStepper product={product} size={40} mt="md" />
      ) : (
        <Button
          mt="md"
          px="xs"
          fullWidth
          variant="outline"
          leftSection={<IconShoppingCartPlus size={18} aria-hidden />}
          aria-label={t('Add {name} to cart', { name: product.name })}
          onClick={() => {
            setQuantity(product.id, 1)
            sayAdded(product)
          }}
        >
          {t('Add to cart')}
        </Button>
      )}
      <HeartButton product={product} />
    </Card>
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
      size={44}
      radius="xl"
      color={wished ? 'red.7' : 'gray.7'}
      aria-label={t('{name} in wishlist', { name: product.name })}
      aria-pressed={wished}
      title={t(wished ? 'Remove from wishlist' : 'Add to wishlist')}
      onClick={() => (session ? setWished(product.id, !wished) : navigate('/sign-in', { state: { from: pathname + search } }))}
    >
      <Icon size={22} aria-hidden />
    </ActionIcon>
  )
}
