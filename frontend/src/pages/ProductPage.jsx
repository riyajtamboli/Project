import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { Anchor, Breadcrumbs, Button, Chip, Divider, Group, Paper, Stack, Text, Title } from '@mantine/core'
import { IconBell, IconBellCheck, IconCash, IconMoodEmpty, IconShoppingCartPlus, IconTruckDelivery } from '@tabler/icons-react'
import { api, useApi } from '../api.js'
import Gallery from '../Gallery.jsx'
import Reviews, { Stars } from '../Reviews.jsx'
import { rememberViewed } from '../recent.js'
import PincodeCheck from '../PincodeCheck.jsx'
import { CartStepper, HeartButton, sayAdded } from '../ProductCard.jsx'
import { MAX_QUANTITY, cartKey, useShop } from '../shop.jsx'
import { Empty, ErrorNote, Loading, Quantity, Stock, useSubmit, useTitle } from '../ui.jsx'
import { t } from '../i18n.js'
import { AskButton } from '../WhatsApp.jsx'

export default function ProductPage() {
  const { id } = useParams()
  const { cart, setQuantity, money, config } = useShop()
  const { data: product, error, reload } = useApi(`/products/${id}`)
  const [count, setCount] = useState(1)
  const [choiceId, setChoiceId] = useState(null)
  useTitle(product?.name)
  useEffect(() => {
    if (product) rememberViewed(product.id)
  }, [product])

  if (error) {
    return <Empty icon={IconMoodEmpty} title={error.message} titleOrder={1} action={<Button component={Link} to="/">{t('See all products')}</Button>} />
  }
  if (!product) return <Loading what="product" rows={1} height={420} />

  // A product with choices (sizes, packs) is bought one choice at a time. Start on the first one in stock.
  const choices = product.variants ?? []
  const variant = choices.find((v) => String(v.id) === choiceId) ?? choices.find((v) => v.stock > 0) ?? choices[0]
  const price = variant ? variant.price : product.price
  const stock = variant ? variant.stock : product.stock
  const key = cartKey(product, variant)
  const named = variant ? { ...product, name: `${product.name} (${variant.label})` } : product
  const inCart = cart[key] ?? 0
  const left = Math.min(stock, MAX_QUANTITY) - inCart

  return (
    <>
      <Breadcrumbs mb="lg">
        <Anchor component={Link} to="/">{t('All products')}</Anchor>
        <Anchor component={Link} to={`/?category=${encodeURIComponent(product.category)}`}>{product.category}</Anchor>
      </Breadcrumbs>
      <article className="two-columns">
        <Gallery key={product.id} product={product}><HeartButton product={product} /></Gallery>
        <Stack>
          <Title order={1}>{product.name}</Title>
          {product.reviewCount > 0 && (
            <Anchor href="#reviews" underline="hover" c="inherit" w="fit-content"><Stars value={product.rating} count={product.reviewCount} /></Anchor>
          )}
          <Group gap="md" align="baseline">
            <Text fz={32} fw={750} lh={1.2} className="number">{money(price)}</Text>
            <Stock count={stock} />
          </Group>
          {choices.length > 0 && (
            <div role="group" aria-labelledby="choice-label">
              <Text id="choice-label" fw={600} mb={6}>{t('Choose')}{variant ? <Text span c="gray.7" fw={400}>: {variant.label}</Text> : ''}</Text>
              <Chip.Group value={variant ? String(variant.id) : null} onChange={(v) => { setChoiceId(v); setCount(1) }}>
                <Group gap="xs">
                  {choices.map((v) => (
                    <Chip key={v.id} value={String(v.id)} variant="outline" radius="sm" className={v.stock === 0 ? 'choice-out' : undefined}>
                      {v.label} · <span className="number">{money(v.price)}</span>{v.stock === 0 ? ` · ${t('out of stock')}` : ''}
                    </Chip>
                  ))}
                </Group>
              </Chip.Group>
            </div>
          )}
          {product.description && <Text className="description" maw="60ch" lh={1.6}>{product.description}</Text>}

          {inCart > 0 && (
            <Group>
              <CartStepper product={product} variant={variant} w={220} />
              <Anchor component={Link} to="/cart" fw={600}>{t('Go to cart')}</Anchor>
            </Group>
          )}
          {inCart === 0 && left > 0 && (
            <Group>
              <Quantity value={Math.min(count, left)} max={left} onChange={setCount} name={named.name} />
              <Button
                leftSection={<IconShoppingCartPlus size={20} aria-hidden />}
                onClick={() => {
                  setQuantity(key, inCart + Math.min(count, left))
                  setCount(1)
                  sayAdded(named)
                }}
              >
                {t('Add to cart')}
              </Button>
            </Group>
          )}

          {product.stock === 0 && <NotifyMe product={product} />}
          {product.stock > 0 && stock === 0 && <Text c="red.8" fw={600}>{t('This choice is out of stock. Choose another.')}</Text>}

          <Divider my="xs" />
          {config.pincodeCheck && <PincodeCheck />}
          <Group wrap="nowrap" align="start">
            <IconTruckDelivery size={22} aria-hidden style={{ flex: 'none' }} />
            <Text>{t('Delivery is {fee}, free on orders of {free} or more', { fee: money(config.deliveryFee), free: money(config.freeDeliveryAbove) })}</Text>
          </Group>
          <Group wrap="nowrap" align="start">
            <IconCash size={22} aria-hidden style={{ flex: 'none' }} />
            <Text>{t(config.onlinePayment ? 'Pay by UPI or card, or in cash when it arrives' : 'Pay in cash when it arrives')}</Text>
          </Group>
          <AskButton text={t('Hello, I have a question about {name}.', { name: named.name })}>{t('Ask on WhatsApp')}</AskButton>
        </Stack>
      </article>
      <Divider my={48} />
      <Reviews product={product} onChange={reload} />
    </>
  )
}

/** "Tell me when it's back" for a product that is out of stock. Needs signing in, so we know whom to tell. */
function NotifyMe({ product }) {
  const { session } = useShop()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { data: asked, setData } = useApi(session ? '/me/stock-alerts' : null)
  const on = asked?.includes(product.id)
  const toggle = useSubmit(async () => {
    await api(`/me/stock-alerts/${product.id}`, { method: on ? 'DELETE' : 'PUT' })
    setData((ids) => (on ? ids.filter((x) => x !== product.id) : [...ids, product.id]))
  })

  return (
    <Paper withBorder p="md" bg={on ? 'brand.0' : undefined}>
      <Text fw={650}>{t(on ? "We'll tell you when it's back" : 'Out of stock for now')}</Text>
      <Text size="sm" c="gray.7" mt={2}>
        {t(on ? 'You get a notification in your account as soon as we restock it.' : 'Get a notification in your account when we restock it.')}
      </Text>
      <Button
        mt="sm"
        variant={on ? 'default' : 'filled'}
        leftSection={on ? <IconBellCheck size={18} aria-hidden /> : <IconBell size={18} aria-hidden />}
        loading={toggle.busy}
        onClick={() => (session ? toggle.submit() : navigate('/sign-in', { state: { from: pathname } }))}
      >
        {t(on ? "Don't notify me" : 'Notify me when it’s back')}
      </Button>
      <ErrorNote error={toggle.error} />
    </Paper>
  )
}
