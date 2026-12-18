import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ActionIcon, Button, Card, Text } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { IconCheck, IconHeart, IconHeartFilled, IconMinus, IconPlus, IconShoppingCartPlus, IconTrash } from '@tabler/icons-react'
import { MAX_QUANTITY, useShop } from './shop.jsx'
import { Photo, Stock } from './ui.jsx'

export const sayAdded = (product) =>
  notifications.show({ title: 'Added to cart', message: product.name, icon: <IconCheck size={18} aria-hidden />, closeButtonProps: { 'aria-label': 'Close' } })

export default function ProductCard({ product }) {
  const { cart, config, setQuantity, money } = useShop()
  const inCart = cart[product.id] ?? 0
  const soldOut = product.stock === 0
  return (
    <Card component="li" withBorder padding="md" className={soldOut ? 'product-card sold-out' : 'product-card'}>
      <Link to={`/product/${product.id}`}>
        <div className="card-photo"><Photo product={product} /></div>
        <Text size="sm" c="gray.7" mt="md">{product.category}</Text>
        <Text className="product-name" fw={600} lh={1.35} lineClamp={2}>{product.name}</Text>
        <Text fz="xl" fw={750} mt={4} className="number">{money(product.price)}</Text>
        {!soldOut && <Stock count={product.stock} />}
        {!soldOut && product.price >= config.freeDeliveryAbove && <Text size="sm" fw={600} c="brand.8">Free delivery</Text>}
      </Link>
      {soldOut && inCart === 0 ? (
        <Button mt="md" fullWidth variant="default" disabled>Out of stock</Button>
      ) : inCart > 0 ? (
        <CartStepper product={product} size={40} mt="md" />
      ) : (
        <Button
          mt="md"
          px="xs"
          fullWidth
          variant="outline"
          leftSection={<IconShoppingCartPlus size={18} aria-hidden />}
          aria-label={`Add ${product.name} to cart`}
          onClick={() => {
            setQuantity(product.id, 1)
            sayAdded(product)
          }}
        >
          Add to cart
        </Button>
      )}
      <HeartButton product={product} />
    </Card>
  )
}

/** − 2 in cart +: changes how many of a product are in the cart. At 1 the minus removes it. */
export function CartStepper({ product, size = 42, words = true, ...props }) {
  const { cart, setQuantity } = useShop()
  const inCart = cart[product.id] ?? 0
  const max = Math.min(product.stock, MAX_QUANTITY)
  const step = (label, Icon, next, disabled) => (
    <ActionIcon variant="filled" color="brand.8" size={size} aria-label={label} disabled={disabled} onClick={() => setQuantity(product.id, next)}>
      <Icon size={18} aria-hidden />
    </ActionIcon>
  )
  return (
    <ActionIcon.Group className="cart-stepper" role="group" aria-label={`${product.name} in your cart`} w="100%" {...props}>
      {inCart === 1
        ? step(`Remove ${product.name} from cart`, IconTrash, 0, false)
        : step(`One fewer ${product.name}`, IconMinus, inCart - 1, false)}
      <ActionIcon.GroupSection variant="light" color="brand" h={size} px={4} fz="sm" fw={700} c="brand.9" style={{ flex: 1, minWidth: 0, whiteSpace: 'nowrap' }} aria-live="polite">
        <span className="number">{inCart}</span><span className={words ? 'cart-stepper-word' : 'visually-hidden'}>&nbsp;in cart</span>
      </ActionIcon.GroupSection>
      {step(`One more ${product.name}`, IconPlus, inCart + 1, inCart >= max)}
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
      aria-label={`${product.name} in wishlist`}
      aria-pressed={wished}
      title={wished ? 'Remove from wishlist' : 'Add to wishlist'}
      onClick={() => (session ? setWished(product.id, !wished) : navigate('/sign-in', { state: { from: pathname + search } }))}
    >
      <Icon size={22} aria-hidden />
    </ActionIcon>
  )
}
