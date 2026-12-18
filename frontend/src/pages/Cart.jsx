import { Link } from 'react-router-dom'
import { Anchor, Button, Group, Paper, Progress, Stack, Text } from '@mantine/core'
import { IconShoppingCart } from '@tabler/icons-react'
import { useCartDetails, useShop } from '../shop.jsx'
import { CartStepper } from '../ProductCard.jsx'
import { Empty, ErrorNote, Loading, PageTitle, Photo, Totals, useTitle } from '../ui.jsx'

export default function Cart() {
  const { config, money, setQuantity } = useShop()
  const cart = useCartDetails()
  useTitle('Cart')

  if (cart.empty) {
    return (
      <Empty icon={IconShoppingCart} title="Your cart is empty" titleOrder={1} action={<Button component={Link} to="/">See all products</Button>} />
    )
  }

  const untilFree = config.freeDeliveryAbove - cart.subtotal
  return (
    <>
      <PageTitle>Cart</PageTitle>
      <ErrorNote error={cart.error} retry={cart.reload} />
      {!cart.ready && !cart.error && <Loading what="your cart" height={120} />}
      {cart.ready && (
        <div className="split">
          <Paper withBorder component="ul" className="plain rows">
            {cart.lines.map((line) => <CartLine key={line.product.id} {...line} />)}
            {cart.unavailable.length > 0 && (
              <Stack component="li" p="lg" align="start">
                <Text>{cart.unavailable.length === 1 ? 'One item is' : `${cart.unavailable.length} items are`} no longer sold.</Text>
                {cart.unavailable.map((id) => (
                  <Button key={id} size="sm" variant="default" onClick={() => setQuantity(id, 0)}>Remove item</Button>
                ))}
              </Stack>
            )}
          </Paper>
          <Paper withBorder p="lg" component="aside" className="sticky">
            <Stack>
              {cart.lines.length > 0 && (
                <div>
                  <Text size="sm" fw={600} mb={6}>
                    {untilFree > 0 ? `Add ${money(untilFree)} more for free delivery` : 'You get free delivery'}
                  </Text>
                  <Progress value={untilFree > 0 ? (cart.subtotal / config.freeDeliveryAbove) * 100 : 100} aria-label="Progress to free delivery" />
                </div>
              )}
              <Totals {...cart} />
              {cart.canCheckOut
                ? <Button component={Link} to="/checkout" fullWidth>Check out</Button>
                : <Button fullWidth disabled>Check out</Button>}
            </Stack>
          </Paper>
        </div>
      )}
    </>
  )
}

function CartLine({ product, quantity }) {
  const { money, setQuantity } = useShop()
  const { id, name, price, stock } = product
  return (
    <Group component="li" p="lg" wrap="nowrap" align="start">
      <Link className="thumb" to={`/product/${id}`} aria-label={name}><Photo product={product} /></Link>
      <div style={{ flex: 1, minWidth: 0 }}>
        <Group justify="space-between" align="start" wrap="nowrap">
          <div>
            <Anchor component={Link} to={`/product/${id}`} c="black" fw={600}>{name}</Anchor>
            <Text size="sm" c="gray.7" className="number">{money(price)} each</Text>
          </div>
          <Text fw={700} className="number">{money(price * quantity)}</Text>
        </Group>
        {quantity > stock && (
          <Group gap="xs" mt="xs">
            <Text size="sm" c="red.8" fw={600}>{stock === 0 ? 'Out of stock. Remove it to continue.' : `Only ${stock} left.`}</Text>
            {stock > 0 && <Button size="compact-sm" variant="light" onClick={() => setQuantity(id, stock)}>Change to {stock}</Button>}
          </Group>
        )}
        <Group mt="sm" gap="sm">
          <CartStepper product={product} words={false} w={150} />
          <Button size="sm" variant="subtle" color="gray" c="gray.7" aria-label={`Remove ${name}`} onClick={() => setQuantity(id, 0)}>Remove</Button>
        </Group>
      </div>
    </Group>
  )
}
