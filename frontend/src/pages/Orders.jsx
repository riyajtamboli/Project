import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { Anchor, Button, CopyButton, Group, Paper, Stack, Text, Timeline, Title } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { IconCheck, IconCircleCheck, IconCreditCard, IconDownload, IconFileInvoice, IconPackage, IconRepeat, IconTruckDelivery } from '@tabler/icons-react'
import { payOnline } from '../razorpay.js'
import { downloadReceipt, isReceipt } from '../pdf.js'
import { AddressText } from '../AddressFields.jsx'
import { api, useApi } from '../api.js'
import { MAX_QUANTITY, useShop } from '../shop.jsx'
import { confirmFirst, Empty, ErrorNote, formatDate, Loading, PageTitle, Status, statusLabel, Totals, useSubmit, useTitle } from '../ui.jsx'

export function Orders() {
  const { money } = useShop()
  const { data: orders, error, reload } = useApi('/orders')
  useTitle('Your orders')

  return (
    <>
      <PageTitle>Your orders</PageTitle>
      <ErrorNote error={error} retry={reload} />
      {!orders && !error && <Loading what="orders" />}
      {orders?.length === 0 && (
        <Empty icon={IconPackage} title="You haven't ordered anything yet" action={<Button component={Link} to="/">See all products</Button>} />
      )}
      {orders?.length > 0 && (
        <Paper withBorder component="ul" className="plain rows" style={{ overflow: 'hidden' }}>
          {orders.map((o) => (
            <li key={o.id}>
              <Link className="row-link" to={`/orders/${o.id}`}>
                <div>
                  <Text fw={650}>Order {o.id}</Text>
                  <Text size="sm" c="gray.7">{formatDate(o.placedAt)}</Text>
                </div>
                <Text truncate>{o.items.map((i) => i.productName).join(', ')}</Text>
                <Status value={o.status} />
                <Text fw={650} ta="right" className="number">{money(o.total)}</Text>
              </Link>
            </li>
          ))}
        </Paper>
      )}
    </>
  )
}

const STEPS = [['PLACED', IconPackage], ['SHIPPED', IconTruckDelivery], ['DELIVERED', IconCheck]]

export function OrderPage() {
  const { id } = useParams()
  const { state } = useLocation()
  const { money } = useShop()
  const { data: order, error, setData } = useApi(`/orders/${id}`)
  useTitle(`Order ${id}`)

  const cancel = useSubmit(async () => {
    const updated = await api(`/orders/${id}/cancel`, { method: 'POST' })
    setData(() => updated)
  })

  if (error) return <ErrorNote error={error} />
  if (!order) return <Loading what="order" />

  return (
    <>
      <Title order={1} size="h2">
        {state?.justPlaced && order.status === 'PLACED' ? (order.paid ? 'Payment received, your order is placed' : 'Thank you, your order is placed') : `Order ${order.id}`}
      </Title>
      <Group gap="sm" mt="xs" mb="lg">
        <Status value={order.status} />
        <Text c="gray.7">Order {order.id}, {formatDate(order.placedAt)}</Text>
      </Group>
      <div className="split">
        <Stack>
          {order.status === 'AWAITING_PAYMENT' && <PayNow order={order} onPaid={(updated) => setData(() => updated)} />}
          {order.status !== 'CANCELLED' && order.status !== 'AWAITING_PAYMENT' && (
            <Paper withBorder p="lg" component="section">
              <Title order={2} size="h4" mb="md">Progress</Title>
              <Timeline styles={{ itemTitle: { lineHeight: '30px' } }} active={STEPS.findIndex(([s]) => s === order.status)} bulletSize={30}>
                {STEPS.map(([s, Icon]) => <Timeline.Item key={s} title={statusLabel(s)} bullet={<Icon size={16} aria-hidden />} />)}
              </Timeline>
            </Paper>
          )}
          <Paper withBorder p="lg" component="section">
            <Title order={2} size="h4" mb="md">Items</Title>
            <Stack component="ul" className="plain" gap="xs">
              {order.items.map((i) => (
                <Group component="li" key={i.productId} justify="space-between" wrap="nowrap">
                  <Text>{i.quantity} × {i.productName}</Text>
                  <Text className="number">{money(i.unitPrice * i.quantity)}</Text>
                </Group>
              ))}
            </Stack>
          </Paper>
          <Paper withBorder p="lg" component="section">
            <Title order={2} size="h4" mb="md">Delivery address</Title>
            <AddressText address={order.address} />
          </Paper>
        </Stack>
        <Paper withBorder p="lg" component="aside" className="sticky">
          <Stack>
            <Totals {...order} />
            <PaymentNote order={order} />
            {order.status !== 'AWAITING_PAYMENT' && <ReceiptButton order={order} />}
            <BuyAgain order={order} />
            {order.invoiceNo && (
              <Button component={Link} to={`/orders/${order.id}/invoice`} variant="default" leftSection={<IconFileInvoice size={18} aria-hidden />}>
                GST invoice
              </Button>
            )}
            <ErrorNote error={cancel.error} />
            {(order.status === 'PLACED' || order.status === 'AWAITING_PAYMENT') && (
              <Button
                variant="default"
                loading={cancel.busy}
                onClick={() => confirmFirst({ title: 'Cancel this order?', text: order.paid ? "You can't undo this. Your payment is refunded to how you paid, usually within 5 to 7 working days." : "You can't undo this.", yes: 'Cancel order', onConfirm: cancel.submit })}
              >
                Cancel order
              </Button>
            )}
            <Anchor component={Link} to="/orders" ta="center">See all your orders</Anchor>
          </Stack>
        </Paper>
      </div>
    </>
  )
}

/** Saves a PDF receipt (or an order summary before payment) to the customer's device. */
function ReceiptButton({ order }) {
  const { config } = useShop()
  const { busy, error, submit } = useSubmit(async () => {
    try {
      await downloadReceipt(order, config.name)
    } catch {
      throw new Error("The PDF couldn't be made. Check your connection and try again.")
    }
  })
  return (
    <>
      <ErrorNote error={error} />
      <Button variant="default" leftSection={<IconDownload size={18} aria-hidden />} loading={busy} onClick={() => submit()}>
        {isReceipt(order) ? 'Download receipt (PDF)' : 'Download order summary (PDF)'}
      </Button>
    </>
  )
}

/** Puts an old order's products back in the cart, as many as are in stock now, at today's prices. */
/** How the order is paid: a receipt for online payments, and the refund if it was cancelled after paying. */
function PaymentNote({ order }) {
  const { money } = useShop()
  if (order.paid) {
    const row = (label, value) => (
      <Group justify="space-between" wrap="nowrap" align="start" gap="md">
        <Text component="dt" size="sm" c="gray.7">{label}</Text>
        <Text component="dd" size="sm" m={0} ta="right" style={{ overflowWrap: 'anywhere' }}>{value}</Text>
      </Group>
    )
    return (
      <Stack gap="xs">
        <Group gap={6}><IconCircleCheck size={18} color="var(--mantine-color-brand-8)" aria-hidden /><Text fw={600} size="sm">Paid {money(order.total)} online</Text></Group>
        <Stack component="dl" gap={4} m={0}>
          {order.paidWith && row('Paid with', order.paidWith)}
          {row('Paid on', formatDate(order.paidAt))}
          {row('Payment ID', (
            <CopyButton value={order.paymentId}>
              {({ copied, copy }) => (
                <Anchor component="button" type="button" size="sm" onClick={copy} ff="monospace" title="Copy">
                  {copied ? 'Copied' : order.paymentId}
                </Anchor>
              )}
            </CopyButton>
          ))}
        </Stack>
        <RefundNote order={order} />
      </Stack>
    )
  }
  return (
    <Stack gap={4}>
      <Text size="sm" c="gray.7">{order.paymentMethod === 'ONLINE' ? 'Paying by UPI or card, not paid yet' : 'Cash on delivery'}</Text>
    </Stack>
  )
}

function RefundNote({ order }) {
  const { money } = useShop()
  const refund = {
    pending: `Refund of ${money(order.total)} started. It usually reaches you in 5 to 7 working days.`,
    processed: `${money(order.total)} refunded to how you paid.`,
    failed: "The refund didn't go through. We'll contact you to sort it out.",
  }[order.refundStatus]
  return refund ? <Text size="sm" fw={600} c={order.refundStatus === 'failed' ? 'red.9' : 'brand.8'}>{refund}</Text> : null
}

/** An order that is placed but not paid: it holds its items until a set time. */
function PayNow({ order, onPaid }) {
  const { money } = useShop()
  const { busy, error, submit } = useSubmit(async () => {
    const paid = await payOnline(order.id)
    if (paid) onPaid(paid)
  })
  const until = new Date(order.payBy).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })
  return (
    <Paper withBorder p="lg" component="section" bg="orange.0">
      <Title order={2} size="h4" mb="xs">Waiting for payment</Title>
      <Text mb="md">Your items are kept for you until {until}. If the order isn't paid by then, it's cancelled.</Text>
      <ErrorNote error={error} />
      <Button onClick={() => submit()} loading={busy} leftSection={<IconCreditCard size={18} aria-hidden />}>Pay {money(order.total)} now</Button>
    </Paper>
  )
}

function BuyAgain({ order }) {
  const { cart, addToCart } = useShop()
  const navigate = useNavigate()
  const { busy, error, submit } = useSubmit(async () => {
    const ids = [...new Set(order.items.map((i) => i.productId))]
    const current = new Map((await api(`/products/by-ids?ids=${ids.join(',')}`)).map((p) => [p.id, p]))
    const additions = {}
    const missed = []
    for (const item of order.items) {
      const product = current.get(item.productId)
      const taken = (cart[item.productId] ?? 0) + (additions[item.productId] ?? 0)
      const room = product ? Math.min(product.stock, MAX_QUANTITY) - taken : 0
      if (room <= 0) {
        missed.push(item.productName)
        continue
      }
      if (room < item.quantity) missed.push(`${item.productName} (only ${room} more)`)
      additions[item.productId] = (additions[item.productId] ?? 0) + Math.min(item.quantity, room)
    }
    if (!Object.keys(additions).length) throw new Error('None of these products can be added: they are out of stock, no longer sold or already in your cart.')
    addToCart(additions)
    if (missed.length) {
      notifications.show({ color: 'label.7', title: 'Some items could not be added', message: `Out of stock or no longer sold: ${missed.join(', ')}`, autoClose: 8000, closeButtonProps: { 'aria-label': 'Close' } })
    }
    navigate('/cart')
  })
  return (
    <>
      <ErrorNote error={error} />
      <Button variant="light" leftSection={<IconRepeat size={18} aria-hidden />} loading={busy} onClick={() => submit()}>Buy again</Button>
    </>
  )
}
