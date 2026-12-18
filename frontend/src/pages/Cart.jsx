import { Link } from 'react-router-dom'
import { Anchor, Button, Group, Paper, Progress, Stack, Text } from '@mantine/core'
import { IconShoppingCart } from '@tabler/icons-react'
import { useCartDetails, useShop } from '../shop.jsx'
import { CartStepper } from '../ProductCard.jsx'
import { Empty, ErrorNote, Loading, PageTitle, Photo, Totals, useTitle } from '../ui.jsx'
import { t } from '../i18n.js'

export default function Cart() {
  const { config, money, setQuantity } = useShop()
  const cart = useCartDetails()
  useTitle('Cart')

  if (cart.empty) {
    return (
      <Empty icon={IconShoppingCart} title={t('Your cart is empty')} titleOrder={1} action={<Button component={Link} to="/">{t('See all products')}</Button>} />
    )
  }

  const untilFree = config.freeDeliveryAbove - cart.subtotal
  return (
    <>
      <PageTitle>{t('Cart')}</PageTitle>
      <ErrorNote error={cart.error} retry={cart.reload} />
      {!cart.ready && !cart.error && <Loading what="cart" height={120} />}
      {cart.ready && (
        <div className="split">
          <Paper withBorder component="ul" className="plain rows">
            {cart.lines.map((line) => <CartLine key={line.key} line={line} />)}
            {cart.unavailable.length > 0 && (
              <Stack component="li" p="lg" align="start">
                <Text>{t(cart.unavailable.length === 1 ? 'One item is no longer sold.' : '{n} items are no longer sold.', { n: cart.unavailable.length })}</Text>
                {cart.unavailable.map((id) => (
                  <Button key={id} size="sm" variant="default" onClick={() => setQuantity(id, 0)}>{t('Remove item')}</Button>
                ))}
              </Stack>
            )}
          </Paper>
          <Paper withBorder p="lg" component="aside" className="sticky">
            <Stack>
              {cart.lines.length > 0 && (
                <div>
                  <Text size="sm" fw={600} mb={6}>
                    {untilFree > 0 ? t('Add {amount} more for free delivery', { amount: money(untilFree) }) : t('You get free delivery')}
                  </Text>
                  <Progress value={untilFree > 0 ? (cart.subtotal / config.freeDeliveryAbove) * 100 : 100} aria-label={t('Progress to free delivery')} />
                </div>
              )}
              <Totals {...cart} />
              {cart.canCheckOut
                ? <Button component={Link} to="/checkout" fullWidth>{t('Check out')}</Button>
                : <Button fullWidth disabled>{t('Check out')}</Button>}
            </Stack>
          </Paper>
        </div>
      )}
    </>
  )
}

function CartLine({ line }) {
  const { money, setQuantity } = useShop()
  const { key, product, variant, name, price, stock, quantity } = line
  const { id } = product
  return (
    <Group component="li" p="lg" wrap="nowrap" align="start">
      <Link className="thumb" to={`/product/${id}`} aria-label={name}><Photo product={product} /></Link>
      <div style={{ flex: 1, minWidth: 0 }}>
        <Group justify="space-between" align="start" wrap="nowrap">
          <div>
            <Anchor component={Link} to={`/product/${id}`} c="black" fw={600}>{name}</Anchor>
            <Text size="sm" c="gray.7" className="number">{t('{amount} each', { amount: money(price) })}</Text>
          </div>
          <Text fw={700} className="number">{money(price * quantity)}</Text>
        </Group>
        {quantity > stock && (
          <Group gap="xs" mt="xs">
            <Text size="sm" c="red.8" fw={600}>{stock === 0 ? t('Out of stock. Remove it to continue.') : t('Only {n} left.', { n: stock })}</Text>
            {stock > 0 && <Button size="compact-sm" variant="light" onClick={() => setQuantity(key, stock)}>{t('Change to {n}', { n: stock })}</Button>}
          </Group>
        )}
        <Group mt="sm" gap="sm">
          <CartStepper product={product} variant={variant} words={false} w={150} />
          <Button size="sm" variant="subtle" color="gray" c="gray.7" aria-label={t('Remove {name}', { name })} onClick={() => setQuantity(key, 0)}>{t('Remove')}</Button>
        </Group>
      </div>
    </Group>
  )
}
