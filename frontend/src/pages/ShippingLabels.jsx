import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Anchor, Button, Group, SegmentedControl, Stack, Text } from '@mantine/core'
import { IconPrinter } from '@tabler/icons-react'
import { useApi } from '../api.js'
import { useShop } from '../shop.jsx'
import { ErrorNote, Loading, useTitle } from '../ui.jsx'

const SIZES = [
  { value: 'label', label: '4 × 6 inch label' },
  { value: 'a4', label: 'A4 paper, 4 per sheet' },
]

/** Shipping labels for one or more orders, to print on a label printer or plain A4 paper. */
export default function ShippingLabels() {
  const [params] = useSearchParams()
  const ids = params.get('ids') ?? ''
  const [size, setSize] = useState(() => localStorage.getItem('shop.labelSize') ?? 'label')
  const { data, error, reload } = useApi(ids ? `/admin/orders/labels?ids=${encodeURIComponent(ids)}` : null)
  useTitle('Shipping labels')

  const choose = (value) => {
    setSize(value)
    localStorage.setItem('shop.labelSize', value)
  }

  return (
    <Stack>
      <Group justify="space-between" className="no-print">
        <Anchor component={Link} to="/admin">Back to orders</Anchor>
        <Group gap="sm">
          <SegmentedControl aria-label="Paper" data={SIZES} value={size} onChange={choose} />
          <Button leftSection={<IconPrinter size={18} aria-hidden />} disabled={!data?.orders.length} onClick={() => window.print()}>
            Print {data?.orders.length > 1 ? `${data.orders.length} labels` : 'label'}
          </Button>
        </Group>
      </Group>
      {!ids && <Text>Choose orders to print labels for on the orders page.</Text>}
      <ErrorNote error={error} retry={reload} />
      {ids && !data && !error && <Loading what="labels" height={400} />}
      {data && (
        <>
          <style>{size === 'label'
            ? '@media print { @page { size: 100mm 150mm; margin: 0; } }'
            : '@media print { @page { size: A4; margin: 6mm; } }'}
          </style>
          <div className={`labels labels-${size}`}>
            {data.orders.map((o) => <Label key={o.id} order={o} from={data.from} />)}
          </div>
        </>
      )}
    </Stack>
  )
}

function Label({ order, from }) {
  const { money } = useShop()
  const a = order.address
  const count = order.items.reduce((n, i) => n + i.quantity, 0)
  const collect = !order.paid && order.paymentMethod !== 'ONLINE'
  return (
    <article className="label" aria-label={`Shipping label for order ${order.id}`}>
      <div className="label-top">
        <span className="label-kicker">Ship to</span>
        <span className="label-order">Order {order.id}</span>
      </div>
      <div className="label-to">
        <strong className="label-name">{a.fullName}</strong>
        <span>{a.line}</span>
        <span>{a.city}, {a.state}</span>
        <span className="label-pin">PIN {a.pincode}</span>
        <span className="label-phone">Phone {a.phone}</span>
      </div>
      <div className={collect ? 'label-pay label-cod' : 'label-pay'}>
        {collect ? (
          <><span>Cash on delivery</span><strong>Collect {money(order.total)}</strong></>
        ) : (
          <><span>Prepaid</span><strong>Do not collect money</strong></>
        )}
      </div>
      <div className="label-items">
        <span className="label-kicker">{count} {count === 1 ? 'item' : 'items'} · {new Date(order.placedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
        <ul>
          {order.items.slice(0, 6).map((i) => <li key={i.productId}>{i.quantity} × {i.productName}</li>)}
          {order.items.length > 6 && <li>and {order.items.length - 6} more</li>}
        </ul>
      </div>
      <div className="label-from">
        <span className="label-kicker">From</span>
        <strong>{from.name}</strong>
        {from.address && <span style={{ whiteSpace: 'pre-line' }}>{from.address}</span>}
      </div>
    </article>
  )
}
