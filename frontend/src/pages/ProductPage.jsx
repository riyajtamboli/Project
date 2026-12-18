import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Anchor, Breadcrumbs, Button, Divider, Group, Paper, Stack, Text, Title } from '@mantine/core'
import { IconCash, IconMoodEmpty, IconShoppingCartPlus, IconTruckDelivery } from '@tabler/icons-react'
import { useApi } from '../api.js'
import PincodeCheck from '../PincodeCheck.jsx'
import { CartStepper, HeartButton, sayAdded } from '../ProductCard.jsx'
import { MAX_QUANTITY, useShop } from '../shop.jsx'
import { Empty, Loading, Photo, Quantity, Stock, useTitle } from '../ui.jsx'

export default function ProductPage() {
  const { id } = useParams()
  const { cart, setQuantity, money, config } = useShop()
  const { data: product, error } = useApi(`/products/${id}`)
  const [count, setCount] = useState(1)
  useTitle(product?.name)

  if (error) {
    return <Empty icon={IconMoodEmpty} title={error.message} titleOrder={1} action={<Button component={Link} to="/">See all products</Button>} />
  }
  if (!product) return <Loading what="product" rows={1} height={420} />

  const inCart = cart[product.id] ?? 0
  const left = Math.min(product.stock, MAX_QUANTITY) - inCart

  return (
    <>
      <Breadcrumbs mb="lg">
        <Anchor component={Link} to="/">All products</Anchor>
        <Anchor component={Link} to={`/?category=${encodeURIComponent(product.category)}`}>{product.category}</Anchor>
      </Breadcrumbs>
      <article className="two-columns">
        <Paper className="product-photo"><Photo product={product} /><HeartButton product={product} /></Paper>
        <Stack>
          <Title order={1}>{product.name}</Title>
          <Group gap="md" align="baseline">
            <Text fz={32} fw={750} lh={1.2} className="number">{money(product.price)}</Text>
            <Stock count={product.stock} />
          </Group>
          {product.description && <Text className="description" maw="60ch" lh={1.6}>{product.description}</Text>}

          {inCart > 0 && (
            <Group>
              <CartStepper product={product} w={220} />
              <Anchor component={Link} to="/cart" fw={600}>Go to cart</Anchor>
            </Group>
          )}
          {inCart === 0 && left > 0 && (
            <Group>
              <Quantity value={Math.min(count, left)} max={left} onChange={setCount} name={product.name} />
              <Button
                leftSection={<IconShoppingCartPlus size={20} aria-hidden />}
                onClick={() => {
                  setQuantity(product.id, inCart + Math.min(count, left))
                  setCount(1)
                  sayAdded(product)
                }}
              >
                Add to cart
              </Button>
            </Group>
          )}

          <Divider my="xs" />
          {config.pincodeCheck && <PincodeCheck />}
          <Group wrap="nowrap" align="start">
            <IconTruckDelivery size={22} aria-hidden style={{ flex: 'none' }} />
            <Text>Delivery is {money(config.deliveryFee)}, free on orders of {money(config.freeDeliveryAbove)} or more</Text>
          </Group>
          <Group wrap="nowrap" align="start">
            <IconCash size={22} aria-hidden style={{ flex: 'none' }} />
            <Text>{config.onlinePayment ? 'Pay by UPI or card, or in cash when it arrives' : 'Pay in cash when it arrives'}</Text>
          </Group>
        </Stack>
      </article>
    </>
  )
}
