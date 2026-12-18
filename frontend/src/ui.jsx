import { useEffect, useState } from 'react'
import { ActionIcon, Alert, Badge, Button, Divider, Group, Pagination, Paper, Skeleton, Stack, Text, ThemeIcon, Title, VisuallyHidden } from '@mantine/core'
import { modals } from '@mantine/modals'
import { IconAlertCircle, IconMinus, IconPlus } from '@tabler/icons-react'
import { MAX_QUANTITY, useShop } from './shop.jsx'

export function useTitle(title) {
  const { config } = useShop()
  useEffect(() => {
    document.title = title ? `${title} · ${config.name}` : config.name
  }, [title, config.name])
}

/** Runs a form's save action and keeps track of "busy" and any error. */
export function useSubmit(action) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  /** Takes a form's submit event, or any value the action needs. */
  async function submit(input) {
    input?.preventDefault?.()
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await action(input)
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, submit }
}

/** Asks before doing something that can't be undone. */
export const confirmFirst = ({ title, text, yes, onConfirm }) =>
  modals.openConfirmModal({
    title: <Text component="span" fw={700} size="lg">{title}</Text>,
    children: text && <Text>{text}</Text>,
    labels: { confirm: yes, cancel: 'Go back' },
    confirmProps: { color: 'red.8' },
    centered: true,
    closeButtonProps: { 'aria-label': 'Close' },
    onConfirm,
  })

export function ErrorNote({ error, retry }) {
  if (!error) return null
  return (
    <Alert color="red" icon={<IconAlertCircle aria-hidden />} role="alert">
      <Text size="sm" c="red.9">{error.message}</Text>
      {retry && <Button mt="sm" size="xs" variant="outline" color="red.8" onClick={retry}>Try again</Button>}
    </Alert>
  )
}

export function PageTitle({ children, action }) {
  return (
    <Group justify="space-between" mb="lg">
      <Title order={1} size="h2">{children}</Title>
      {action}
    </Group>
  )
}

/** Grey placeholder rows while a page's data arrives. */
export function Loading({ what, rows = 3, height = 76 }) {
  return (
    <Stack role="status">
      <VisuallyHidden>Loading {what}…</VisuallyHidden>
      {Array.from({ length: rows }, (_, i) => <Skeleton key={i} height={height} radius="lg" />)}
    </Stack>
  )
}

export function Empty({ icon: Icon, title, titleOrder = 2, children, action }) {
  return (
    <Paper withBorder p="xl">
      <Stack align="center" gap="sm" py="xl" ta="center">
        <ThemeIcon variant="light" size={64} radius="xl"><Icon size={32} stroke={1.6} aria-hidden /></ThemeIcon>
        <Title order={titleOrder} size="h3">{title}</Title>
        {children && <Text c="gray.7" maw="26rem">{children}</Text>}
        {action}
      </Stack>
    </Paper>
  )
}

/** Page buttons under a long list. Pages count from 0, as they do on the server. */
export function Pager({ page, totalPages, onChange }) {
  if (!(totalPages > 1)) return null
  const names = { previous: 'Previous page', next: 'Next page' }
  return (
    <Group justify="center" mt="xl" component="nav" aria-label="Pages">
      <Pagination
        total={totalPages}
        value={page + 1}
        onChange={(n) => onChange(n - 1)}
        getItemProps={(n) => ({ 'aria-label': `Page ${n}` })}
        getControlProps={(control) => ({ 'aria-label': names[control] })}
      />
    </Group>
  )
}

export function Quantity({ value, max, onChange, name }) {
  const step = (label, Icon, next, disabled) => (
    <ActionIcon variant="default" size={42} aria-label={label} disabled={disabled} onClick={() => onChange(next)}>
      <Icon size={18} aria-hidden />
    </ActionIcon>
  )
  return (
    <ActionIcon.Group role="group" aria-label={`Quantity of ${name}`}>
      {step('One fewer', IconMinus, value - 1, value <= 1)}
      <ActionIcon.GroupSection variant="default" h={42} w={48} px={0} fz="md" fw={650} className="number" aria-live="polite">{value}</ActionIcon.GroupSection>
      {step('One more', IconPlus, value + 1, value >= Math.min(max, MAX_QUANTITY))}
    </ActionIcon.Group>
  )
}

/** A product's photo, or its first letter when it has none. Fills the box it is in. */
export function Photo({ product }) {
  return (
    <span className="photo">
      {product.imageUrl ? <img src={product.imageUrl} alt="" loading="lazy" /> : <span aria-hidden="true">{product.name[0]}</span>}
    </span>
  )
}

/** How many are left, or "Out of stock". */
export function Stock({ count }) {
  const low = count <= 5
  const text = count === 0 ? 'Out of stock' : low ? `Only ${count} left` : `${count} in stock`
  return <Text component="span" display="block" size="sm" c={low ? 'red.8' : 'gray.7'} fw={low ? 600 : 400} className="number">{text}</Text>
}

const STATUS = {
  AWAITING_PAYMENT: ['Waiting for payment', 'orange.1', 'orange.9'],
  PLACED: ['Order placed', 'label.1', 'label.9'],
  SHIPPED: ['Shipped', 'blue.1', 'blue.9'],
  DELIVERED: ['Delivered', 'brand.1', 'brand.8'],
  CANCELLED: ['Cancelled', 'gray.2', 'gray.8'],
}

export const statusLabel = (status) => STATUS[status][0]

export function Status({ value }) {
  const [text, background, color] = STATUS[value]
  return <Badge bg={background} c={color}>{text}</Badge>
}

export function Totals({ subtotal, discount, couponCode, deliveryFee, total }) {
  const { money } = useShop()
  const row = (label, amount, props) => (
    <Group justify="space-between" wrap="nowrap" {...props}>
      <Text component="dt" inherit>{label}</Text>
      <Text component="dd" inherit m={0} className="number">{amount}</Text>
    </Group>
  )
  return (
    <Stack component="dl" gap="xs" m={0}>
      {row('Items', money(subtotal))}
      {discount > 0 && row(`Coupon${couponCode ? ` ${couponCode}` : ''}`, `−${money(discount)}`, { c: 'brand.8' })}
      {row('Delivery', deliveryFee ? money(deliveryFee) : 'Free')}
      <Divider my={4} />
      {row('Total', money(total), { fw: 700, fz: 'xl' })}
    </Stack>
  )
}

export const formatDay = (day) =>
  new Date(`${day}T00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

export const formatDate = (iso) =>
  new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })
