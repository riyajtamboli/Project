import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Anchor, Button, Group, Modal, Paper, SegmentedControl, Select, Stack, Text, TextInput } from '@mantine/core'
import { IconPackage, IconPrinter, IconRefresh, IconTruckDelivery } from '@tabler/icons-react'
import { COURIERS, findCourier, trackingLink } from '../couriers.js'
import { api, useApi } from '../api.js'
import { useShop } from '../shop.jsx'
import { SendUpdateButton } from '../WhatsApp.jsx'
import { confirmFirst, Empty, ErrorNote, formatDate, Loading, PageTitle, Pager, Status, statusLabel, useSubmit, useTitle } from '../ui.jsx'

const FILTERS = [
  { value: 'PLACED', label: 'To ship' },
  ...['SHIPPED', 'DELIVERED', 'CANCELLED'].map((s) => ({ value: s, label: statusLabel(s) })),
  { value: '', label: 'All' },
]
// Online orders not paid yet: kept apart from "To ship" so nothing goes out unpaid.
const ONLINE_FILTERS = [...FILTERS.slice(0, 1), { value: 'AWAITING_PAYMENT', label: 'Not paid' }, ...FILTERS.slice(1)]

export default function AdminOrders() {
  const { config } = useShop()
  const [params] = useSearchParams()
  const [status, setStatus] = useState(params.get('status') ?? 'PLACED')
  const [page, setPage] = useState(0)
  const { data, error, loading, reload } = useApi(`/admin/orders?page=${page}${status && `&status=${status}`}`)
  useTitle('Manage orders')

  return (
    <>
      <PageTitle action={<Button variant="default" size="sm" leftSection={<IconRefresh size={18} aria-hidden />} onClick={reload}>Check for new orders</Button>}>Orders</PageTitle>
      <div className="chips">
        <SegmentedControl
          aria-label="Order status"
          data={config.onlinePayment ? ONLINE_FILTERS : FILTERS}
          value={status}
          onChange={(s) => {
            setStatus(s)
            setPage(0)
          }}
        />
      </div>
      <Stack mt="lg">
        <ErrorNote error={error} retry={reload} />
        {!data && loading && <Loading what="orders" height={150} />}
        {data?.items.length === 0 && (
          <Empty icon={IconPackage} title={status === 'PLACED' ? 'Nothing to ship' : 'No orders here'}>{status === 'PLACED' && 'New orders appear here.'}</Empty>
        )}
        {data?.items.length > 0 && ['PLACED', 'SHIPPED'].includes(status) && (
          <Group justify="end">
            <Button component={Link} to={`/admin/labels?ids=${data.items.map((o) => o.id).join(',')}`} variant="default" size="sm" leftSection={<IconPrinter size={18} aria-hidden />}>
              Print labels for these {data.items.length === 1 ? 'order' : `${data.items.length} orders`}
            </Button>
          </Group>
        )}
        {data?.items.length > 0 && (
          <Stack component="ul" className="plain" aria-busy={loading}>
            {data.items.map((o) => <AdminOrder key={o.id} order={o} onChange={reload} />)}
          </Stack>
        )}
      </Stack>
      <Pager page={page} totalPages={data?.totalPages} onChange={setPage} />
    </>
  )
}

function AdminOrder({ order, onChange }) {
  const { money, config } = useShop()
  const { address } = order

  const { busy, error, submit } = useSubmit(async (status) => {
    await api(`/admin/orders/${order.id}/status`, { method: 'PUT', body: { status } })
    onChange()
  })

  const [tracking, setTracking] = useState(null) // 'ship' or 'edit' while the form is open

  const cancel = () =>
    confirmFirst({ title: `Cancel order ${order.id}?`, text: `Its items go back into stock.${order.paid ? ' The customer is refunded in full.' : ''}`, yes: 'Cancel order', onConfirm: () => submit('CANCELLED') })

  return (
    <Paper component="li" withBorder p="lg">
      {tracking && (
        <TrackingForm
          order={order}
          shipping={tracking === 'ship'}
          onClose={() => setTracking(null)}
          onSaved={async () => {
            setTracking(null)
            if (tracking === 'ship') await submit('SHIPPED')
            else onChange()
          }}
        />
      )}
      <Group justify="space-between" mb="md">
        <Group gap="sm">
          <Text fw={700} size="lg">Order {order.id}</Text>
          <Status value={order.status} />
        </Group>
        <Text size="sm" c="gray.7">{formatDate(order.placedAt)}</Text>
      </Group>
      <div className="admin-order">
        <div>
          <ul className="plain">
            {order.items.map((i, n) => <li key={n}>{i.quantity} × {i.productName}</li>)}
          </ul>
          {order.courier && (
            <Text size="sm" mt={4}>
              {order.courier}{order.trackingNumber && <>: <span className="number">{order.trackingNumber}</span></>}
            </Text>
          )}
          <Text mt="xs">
            <strong>{money(order.total)}</strong>{' '}
            {order.paymentMethod === 'ONLINE' ? (order.paid ? `paid online${order.paidWith ? ` by ${order.paidWith}` : ''}` : 'by UPI or card, not paid yet') : 'cash on delivery'}
            {order.couponCode && `, coupon ${order.couponCode}`}
            {order.pointsUsed > 0 && `, ${order.pointsUsed} points used`}
          </Text>
          {order.paymentId && <Text size="xs" c="gray.7" ff="monospace">{order.paymentId}</Text>}
          {order.refundStatus && <Text size="sm" c={order.refundStatus === 'failed' ? 'red.9' : 'gray.7'}>Refund {order.refundStatus === 'processed' ? 'done' : order.refundStatus === 'failed' ? 'failed: refund it from the Razorpay dashboard' : 'in progress'}</Text>}
        </div>
        <address>
          {address.fullName}<br />{address.line}<br />{address.city}, {address.state} {address.pincode}<br />
          <Anchor href={`tel:${address.phone}`}>{address.phone}</Anchor><br />{order.customerEmail}
        </address>
        <Stack gap="xs">
          {order.status === 'PLACED' && <Button size="sm" px="xs" disabled={busy} onClick={() => setTracking('ship')}>Mark as shipped</Button>}
          {['SHIPPED', 'DELIVERED'].includes(order.status) && (
            <Button size="sm" px="xs" variant="default" leftSection={<IconTruckDelivery size={16} aria-hidden />} onClick={() => setTracking('edit')}>
              {order.courier ? 'Change tracking' : 'Add tracking'}
            </Button>
          )}
          {order.status === 'SHIPPED' && <Button size="sm" px="xs" disabled={busy} onClick={() => submit('DELIVERED')}>Mark as delivered</Button>}
          {['PLACED', 'SHIPPED'].includes(order.status) && (
            <Button size="sm" px="xs" variant="default" component={Link} to={`/admin/labels?ids=${order.id}`} leftSection={<IconPrinter size={16} aria-hidden />}>Shipping label</Button>
          )}
          {order.invoiceNo && <Button size="sm" px="xs" variant="default" component={Link} to={`/orders/${order.id}/invoice`}>Invoice {order.invoiceNo}</Button>}
          {config.invoices && order.status === 'DELIVERED' && !order.invoiceNo && (
            <Text size="xs" c="gray.7" maw="14rem">No invoice: delivered before GST details were added, or the address has no state from the list.</Text>
          )}
          <SendUpdateButton order={order} shopName={config.name} money={money} />
          {['AWAITING_PAYMENT', 'PLACED', 'SHIPPED'].includes(order.status) && <Button size="sm" variant="subtle" color="red" c="red.9" disabled={busy} onClick={cancel}>Cancel order</Button>}
          <ErrorNote error={error} />
        </Stack>
      </div>
    </Paper>
  )
}

/** Courier and tracking number, asked when an order ships and changeable later. */
function TrackingForm({ order, shipping, onClose, onSaved }) {
  const known = findCourier(order.courier)
  const [courier, setCourier] = useState(order.courier ? (known ? order.courier : 'Other courier') : localStorage.getItem('shop.courier') ?? 'Delhivery')
  const [otherName, setOtherName] = useState(order.courier && !known ? order.courier : '')
  const [number, setNumber] = useState(order.trackingNumber ?? '')
  const [link, setLink] = useState(order.courier && !known ? order.trackingUrl ?? '' : '')
  const own = findCourier(courier)?.own
  const other = courier === 'Other courier'

  const save = useSubmit(async () => {
    const name = other ? otherName.trim() : courier
    if (!name) throw new Error('Type the courier\'s name.')
    const n = own ? '' : number.trim().replace(/\s+/g, '')
    await api(`/admin/orders/${order.id}/tracking`, {
      method: 'PUT',
      body: { courier: name, trackingNumber: n, trackingUrl: own ? '' : trackingLink(courier, n, other ? link.trim() : '') ?? '' },
    })
    localStorage.setItem('shop.courier', courier)
    await onSaved()
  })

  return (
    <Modal opened onClose={onClose} title={shipping ? `Ship order ${order.id}` : `Tracking for order ${order.id}`} centered>
      <Stack component="form" onSubmit={save.submit}>
        <Select label="Courier" data={COURIERS.map((c) => c.name)} value={courier} onChange={(v) => v && setCourier(v)} allowDeselect={false} comboboxProps={{ withinPortal: false }} />
        {other && <TextInput label="Courier name" value={otherName} onChange={(e) => setOtherName(e.target.value)} required maxLength={60} />}
        {!own && (
          <TextInput
            label="Tracking number"
            description="Also called AWB or consignment number. You can add it later."
            value={number}
            onChange={(e) => setNumber(e.target.value)}
            maxLength={40}
            error={save.error?.fields?.trackingNumber}
          />
        )}
        {other && (
          <TextInput label="Tracking link (optional)" placeholder="https://" value={link} onChange={(e) => setLink(e.target.value)} maxLength={300} error={save.error?.fields?.trackingUrl} />
        )}
        {shipping && <Text size="sm" c="gray.7">The customer is told the order is on its way{own ? '' : ', with the courier and tracking number'}.</Text>}
        <ErrorNote error={save.error?.fields && Object.keys(save.error.fields).length ? null : save.error} />
        <Group justify="end">
          <Button variant="default" onClick={onClose}>Back</Button>
          <Button type="submit" loading={save.busy}>{shipping ? 'Mark as shipped' : 'Save'}</Button>
        </Group>
      </Stack>
    </Modal>
  )
}
