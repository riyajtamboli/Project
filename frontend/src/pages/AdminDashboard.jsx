import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Anchor, Badge, Button, Group, Paper, SegmentedControl, SimpleGrid, Stack, Table, Text, Title } from '@mantine/core'
import { useElementSize } from '@mantine/hooks'
import { IconAlertTriangle, IconArrowDownRight, IconDownload, IconArrowUpRight, IconCreditCard, IconNotebook, IconPackage, IconRefresh, IconTruckDelivery } from '@tabler/icons-react'
import { useApi } from '../api.js'
import { useShop } from '../shop.jsx'
import { ErrorNote, Loading, PageTitle, useSubmit, useTitle } from '../ui.jsx'
import { downloadDashboard } from '../pdf.js'

const RANGES = [
  { value: '7', label: '7 days' },
  { value: '30', label: '30 days' },
  { value: '90', label: '90 days' },
]
const BAR = '#0f8a5f' // passes the chart colour checks on white

const dayLabel = (iso, options) => new Date(`${iso}T00:00`).toLocaleDateString('en-IN', options)

/** The owner's overview: what needs doing, how sales are going, what sells, what is running out. */
export default function AdminDashboard() {
  const [days, setDays] = useState('7')
  const { data, error, loading, reload } = useApi(`/admin/dashboard?days=${days}`)
  const udhari = useApi('/admin/udhari')
  useTitle('Dashboard')
  const { config } = useShop()
  const download = useSubmit(() => downloadDashboard(data, config.name))

  return (
    <>
      <PageTitle action={
        <Group gap="xs">
          <Button variant="default" size="sm" leftSection={<IconRefresh size={18} aria-hidden />} loading={loading} onClick={reload}>Refresh</Button>
          <Button size="sm" leftSection={<IconDownload size={18} aria-hidden />} loading={download.busy} disabled={!data || loading} onClick={() => download.submit()}>
            Download PDF
          </Button>
        </Group>
      }>
        Dashboard
      </PageTitle>
      <ErrorNote error={error} retry={reload} />
      <ErrorNote error={download.error} />
      {!data && !error && <Loading what="dashboard" height={300} />}
      {data && (
        <Stack gap="lg">
          <ToDo toDo={data.toDo} udhari={udhari.data} />
          <Group justify="space-between" align="end">
            <Title order={2} size="h4">Sales, last {data.days} days</Title>
            <SegmentedControl aria-label="Time range" data={RANGES} value={days} onChange={setDays} />
          </Group>
          <Figures data={data} />
          <SalesChart daily={data.daily} />
          <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">
            <BestSellers sellers={data.bestSellers} days={data.days} />
            <LowStock products={data.lowStock} />
          </SimpleGrid>
        </Stack>
      )}
    </>
  )
}

function ToDo({ toDo, udhari }) {
  const { config, money } = useShop()
  const owing = (udhari ?? []).filter((p) => Number(p.balance) > 0)
  const due = owing.reduce((s, p) => s + Number(p.balance), 0)
  const items = [
    [toDo.toShip, 'to ship', 'PLACED', IconPackage],
    [toDo.toDeliver, 'out for delivery', 'SHIPPED', IconTruckDelivery],
    ...(config.onlinePayment || toDo.awaitingPayment ? [[toDo.awaitingPayment, 'waiting for payment', 'AWAITING_PAYMENT', IconCreditCard]] : []),
  ]
  return (
    <SimpleGrid cols={{ base: 1, xs: items.length + 1 }} spacing="sm">
      {items.map(([count, label, status, Icon]) => (
        <Paper key={status} withBorder p="md" component={Link} to={`/admin?status=${status}`} className="tile-link">
          <Group gap="sm" wrap="nowrap">
            <Icon size={22} color="var(--mantine-color-brand-8)" aria-hidden />
            <div>
              <Text fz={26} fw={700} lh={1.1} className="number">{count}</Text>
              <Text size="sm" c="gray.7">{count === 1 ? 'order' : 'orders'} {label}</Text>
            </div>
          </Group>
        </Paper>
      ))}
      <Paper withBorder p="md" component={Link} to="/admin/udhari" className="tile-link">
        <Group gap="sm" wrap="nowrap">
          <IconNotebook size={22} color="var(--mantine-color-brand-8)" aria-hidden />
          <div>
            <Text fz={26} fw={700} lh={1.1} className="number">{udhari ? money(due) : '…'}</Text>
            <Text size="sm" c="gray.7">udhari to collect{udhari ? ` from ${owing.length} ${owing.length === 1 ? 'person' : 'people'}` : ''}</Text>
          </div>
        </Group>
      </Paper>
    </SimpleGrid>
  )
}

function Figures({ data }) {
  const { money } = useShop()
  const { today, period, previous, days } = data
  return (
    <SimpleGrid cols={{ base: 1, xs: 2, md: 4 }} spacing="sm">
      <Tile label="Sales today" value={money(today.sales)} note={`${today.orders} ${today.orders === 1 ? 'order' : 'orders'}`} />
      <Tile
        label={`Sales, ${days} days`}
        value={money(period.sales)}
        change={<Change now={period.sales} before={previous.sales} days={days} />}
        note={period.sales > 0 ? `${money(period.online)} online · ${money(period.cash)} cash` : undefined}
      />
      <Tile label={`Orders, ${days} days`} value={period.orders} change={<Change now={period.orders} before={previous.orders} days={days} />} />
      <Tile label="Average order" value={period.orders ? money(period.averageOrder) : '–'} />
    </SimpleGrid>
  )
}

function Tile({ label, value, note, change }) {
  return (
    <Paper withBorder p="md">
      <Text size="sm" c="gray.7" fw={600}>{label}</Text>
      <Text fz={28} fw={700} lh={1.2} mt={4} className="number">{value}</Text>
      {change}
      {note && <Text size="sm" c="gray.7" mt={2}>{note}</Text>}
    </Paper>
  )
}

/** Up or down against the period before, in words and an arrow, never colour alone. */
function Change({ now, before, days }) {
  const a = Number(now)
  const b = Number(before)
  if (!b) return <Text size="sm" c="gray.7" mt={2}>{a ? `None in the ${days} days before` : 'No change'}</Text>
  const percent = Math.round(((a - b) / b) * 100)
  const Arrow = percent >= 0 ? IconArrowUpRight : IconArrowDownRight
  return (
    <Group gap={4} mt={2} wrap="nowrap">
      <Arrow size={16} aria-hidden color={percent >= 0 ? 'var(--mantine-color-brand-8)' : 'var(--mantine-color-red-8)'} />
      <Text size="sm" c="gray.8">{percent === 0 ? 'Same as' : `${percent > 0 ? 'Up' : 'Down'} ${Math.abs(percent)}% on`} the {days} days before</Text>
    </Group>
  )
}

/** Sales per day as columns, with a tooltip on hover and a table view for screen readers and exact numbers. */
function SalesChart({ daily }) {
  const { money } = useShop()
  const [table, setTable] = useState(false)
  const [hover, setHover] = useState(null)
  const { ref, width } = useElementSize()
  const total = daily.reduce((s, d) => s + Number(d.sales), 0)

  const height = 220
  const pad = { top: 12, right: 8, bottom: 26, left: 64 }
  const plotW = Math.max(width - pad.left - pad.right, 0)
  const plotH = height - pad.top - pad.bottom
  const step = niceStep(Math.max(...daily.map((d) => Number(d.sales)), 0) / 4)
  const steps = Math.max(Math.ceil(Math.max(...daily.map((d) => Number(d.sales)), 0) / step), 1)
  const top = step * steps
  const ticks = Array.from({ length: steps + 1 }, (_, n) => n * step)
  const slot = daily.length ? plotW / daily.length : 0
  const barW = Math.max(Math.min(24, slot * 0.62), 2)
  const y = (v) => pad.top + plotH - (Number(v) / top) * plotH
  const every = daily.length <= 7 ? 1 : daily.length <= 30 ? 5 : 15
  const short = (n) => (n >= 100000 ? `₹${(n / 100000).toFixed(n % 100000 ? 1 : 0)}L` : n >= 1000 ? `₹${(n / 1000).toFixed(n % 1000 ? 1 : 0)}k` : `₹${n}`)
  const shown = hover != null ? daily[hover] : null

  return (
    <Paper withBorder p="md">
      <Group justify="space-between" mb="xs">
        <Title order={3} size="h5">Sales per day</Title>
        <Anchor component="button" type="button" size="sm" onClick={() => setTable(!table)}>{table ? 'Show chart' : 'Show as table'}</Anchor>
      </Group>
      {table ? (
        <Table.ScrollContainer minWidth={320} mah={320}>
          <Table striped fz="sm">
            <Table.Thead><Table.Tr><Table.Th>Day</Table.Th><Table.Th ta="right">Orders</Table.Th><Table.Th ta="right">Sales</Table.Th></Table.Tr></Table.Thead>
            <Table.Tbody>
              {[...daily].reverse().map((d) => (
                <Table.Tr key={d.day}>
                  <Table.Td>{dayLabel(d.day, { weekday: 'short', day: 'numeric', month: 'short' })}</Table.Td>
                  <Table.Td ta="right" className="number">{d.orders}</Table.Td>
                  <Table.Td ta="right" className="number">{money(d.sales)}</Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      ) : (
        <div ref={ref} style={{ position: 'relative' }}>
          {total === 0 && <Text c="gray.7" size="sm" style={{ position: 'absolute', inset: '40% 0 auto', textAlign: 'center' }}>No sales in these days yet.</Text>}
          {width > 0 && (
            <svg width={width} height={height} role="img" aria-label={`Sales per day, ${daily.length} days, ${money(total)} in all. Use "Show as table" for each day.`} onMouseLeave={() => setHover(null)}>
              {ticks.map((t) => (
                <g key={t}>
                  <line x1={pad.left} x2={width - pad.right} y1={y(t)} y2={y(t)} stroke="var(--mantine-color-gray-3)" strokeWidth={1} />
                  <text x={pad.left - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize={11} fill="var(--mantine-color-gray-7)">{short(t)}</text>
                </g>
              ))}
              {daily.map((d, i) => {
                const x = pad.left + i * slot + slot / 2
                const h = (Number(d.sales) / top) * plotH
                const label = (daily.length - 1 - i) % every === 0
                return (
                  <g key={d.day}>
                    {h > 0 && <path d={column(x - barW / 2, pad.top + plotH, barW, h)} fill={BAR} opacity={hover == null || hover === i ? 1 : 0.55} />}
                    {label && (
                      <text x={x} y={height - 8} textAnchor="middle" fontSize={11} fill="var(--mantine-color-gray-7)">
                        {dayLabel(d.day, daily.length <= 7 ? { weekday: 'short' } : { day: 'numeric', month: 'short' })}
                      </text>
                    )}
                    <rect x={pad.left + i * slot} y={pad.top} width={slot} height={plotH} fill="transparent" onMouseEnter={() => setHover(i)} />
                  </g>
                )
              })}
            </svg>
          )}
          {shown && (
            <Paper
              shadow="sm"
              withBorder
              p={8}
              style={{ position: 'absolute', top: 0, pointerEvents: 'none', left: Math.min(Math.max(pad.left + hover * slot + slot / 2 - 80, 0), Math.max(width - 160, 0)), width: 160 }}
            >
              <Text size="xs" c="gray.7">{dayLabel(shown.day, { weekday: 'short', day: 'numeric', month: 'short' })}</Text>
              <Text size="sm" fw={700} className="number">{money(shown.sales)}</Text>
              <Text size="xs" c="gray.8">{shown.orders} {shown.orders === 1 ? 'order' : 'orders'}</Text>
            </Paper>
          )}
        </div>
      )}
    </Paper>
  )
}

/** A column with a 4px rounded top and a square foot on the baseline. */
function column(x, base, w, h) {
  const r = Math.min(4, w / 2, h)
  return `M${x},${base} V${base - h + r} Q${x},${base - h} ${x + r},${base - h} H${x + w - r} Q${x + w},${base - h} ${x + w},${base - h + r} V${base} Z`
}

/** A round gap between axis lines: 1, 2, 2.5 or 5 times a power of ten, at least ₹100. */
function niceStep(rough) {
  if (rough <= 100) return 100
  const power = 10 ** Math.floor(Math.log10(rough))
  return [1, 2, 2.5, 5, 10].map((m) => m * power).find((v) => v >= rough)
}

function BestSellers({ sellers, days }) {
  const { money } = useShop()
  return (
    <Paper withBorder p="md">
      <Title order={3} size="h5" mb="sm">Best sellers, {days} days</Title>
      {sellers.length === 0 ? (
        <Text c="gray.7" size="sm">Nothing sold in these days yet.</Text>
      ) : (
        <Table fz="sm" verticalSpacing={6}>
          <Table.Thead><Table.Tr><Table.Th>Product</Table.Th><Table.Th ta="right">Sold</Table.Th><Table.Th ta="right">Sales</Table.Th></Table.Tr></Table.Thead>
          <Table.Tbody>
            {sellers.map((s) => (
              <Table.Tr key={s.productId}>
                <Table.Td><Anchor component={Link} to={`/admin/products/${s.productId}`} size="sm">{s.name}</Anchor></Table.Td>
                <Table.Td ta="right" className="number">{s.quantity}</Table.Td>
                <Table.Td ta="right" className="number">{money(s.sales)}</Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      )}
    </Paper>
  )
}

function LowStock({ products }) {
  return (
    <Paper withBorder p="md">
      <Group gap={6} mb="sm">
        {products.length > 0 && <IconAlertTriangle size={18} color="var(--mantine-color-orange-8)" aria-hidden />}
        <Title order={3} size="h5">Running low</Title>
      </Group>
      {products.length === 0 ? (
        <Text c="gray.7" size="sm">Every product has more than 5 in stock.</Text>
      ) : (
        <Stack component="ul" className="plain" gap={6}>
          {products.map((p) => (
            <Group component="li" key={p.id} justify="space-between" wrap="nowrap">
              <Anchor component={Link} to={`/admin/products/${p.id}`} size="sm">{p.name}</Anchor>
              <Badge variant="light" color={p.stock === 0 ? 'red' : 'orange'} c={p.stock === 0 ? 'red.9' : 'orange.9'}>
                {p.stock === 0 ? 'Out of stock' : `${p.stock} left`}
              </Badge>
            </Group>
          ))}
        </Stack>
      )}
    </Paper>
  )
}
