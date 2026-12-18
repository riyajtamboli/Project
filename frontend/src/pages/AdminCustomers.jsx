import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Anchor, Badge, Button, Group, Paper, SimpleGrid, Table, Text, TextInput, Title } from '@mantine/core'
import { useDebouncedValue } from '@mantine/hooks'
import { IconArrowLeft, IconDownload, IconSearch, IconUsers } from '@tabler/icons-react'
import { api, useApi } from '../api.js'
import { downloadCustomers } from '../pdf.js'
import { useShop } from '../shop.jsx'
import { Empty, ErrorNote, Loading, PageTitle, Pager, Status, formatDate, useSubmit, useTitle } from '../ui.jsx'

/** Everyone with an account, biggest spenders first. Spent counts orders that weren't cancelled. */
export default function AdminCustomers() {
  const { money, config } = useShop()
  const [q, setQ] = useState('')
  const [page, setPage] = useState(0)
  const [words] = useDebouncedValue(q, 250)
  const { data, error, reload } = useApi(`/admin/customers?q=${encodeURIComponent(words)}&page=${page}`)
  useTitle('Customers')
  // Every page of the list, not just the one on screen.
  const download = useSubmit(async () => {
    const all = []
    for (let p = 0; ; p++) {
      const part = await api(`/admin/customers?q=${encodeURIComponent(words)}&page=${p}`)
      all.push(...part.items)
      if (p + 1 >= part.totalPages) break
    }
    await downloadCustomers(all, config.name, words.trim())
  })

  return (
    <>
      <PageTitle action={
        <Button leftSection={<IconDownload size={18} aria-hidden />} loading={download.busy} disabled={!data?.items.length} onClick={() => download.submit()}>
          Download PDF
        </Button>
      }>Customers</PageTitle>
      <ErrorNote error={download.error} />
      <TextInput
        mb="md" maw={420} label="Find a customer" placeholder="Name, email or phone"
        leftSection={<IconSearch size={18} aria-hidden />} value={q}
        onChange={(e) => { setQ(e.target.value); setPage(0) }}
      />
      <ErrorNote error={error} retry={reload} />
      {!data && !error && <Loading what="customers" rows={6} height={48} />}
      {data?.items.length === 0 && (
        <Empty icon={IconUsers} title={words ? 'Nobody matches' : 'No customers yet'}>
          {words ? 'Try part of the name, email or phone number.' : 'Customers appear here once they make an account.'}
        </Empty>
      )}
      {data?.items.length > 0 && (
        <>
          <Text size="sm" c="gray.7" mb="xs">{data.totalItems} {data.totalItems === 1 ? 'customer' : 'customers'}. Spent counts orders that weren't cancelled.</Text>
          <Paper withBorder className="stack-table stack-3">
            <Table.ScrollContainer minWidth={680}>
              <Table verticalSpacing="sm" horizontalSpacing="lg" highlightOnHover>
                <Table.Thead>
                  <Table.Tr><Table.Th>Customer</Table.Th><Table.Th ta="right">Orders</Table.Th><Table.Th ta="right">Spent</Table.Th><Table.Th>Last order</Table.Th></Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {data.items.map((c) => (
                    <Table.Tr key={c.id}>
                      <Table.Td className="stack-full">
                        <Anchor component={Link} to={`/admin/customers/${c.id}`} c="black" fw={600}>{c.name}</Anchor>
                        <Text size="sm" c="gray.7">{[c.email, c.phone].filter(Boolean).join(' · ')}</Text>
                      </Table.Td>
                      <Table.Td data-label="Orders" ta="right" className="number">{c.orders}</Table.Td>
                      <Table.Td data-label="Spent" ta="right" className="number" fw={600}>{money(c.spent ?? 0)}</Table.Td>
                      <Table.Td data-label="Last order">{c.lastOrder ? formatDate(c.lastOrder) : <Text span c="gray.7">No orders yet</Text>}</Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
          </Paper>
          <Pager page={data.page} totalPages={data.totalPages} onChange={setPage} />
        </>
      )}
    </>
  )
}

/** One customer: contact details, what they've spent and every order. */
export function AdminCustomer() {
  const { id } = useParams()
  const { money } = useShop()
  const { data: c, error, reload } = useApi(`/admin/customers/${id}`)
  useTitle(c ? c.name : 'Customer')
  const back = <Anchor component={Link} to="/admin/customers" size="sm"><Group gap={4}><IconArrowLeft size={16} aria-hidden />All customers</Group></Anchor>
  if (error) return <>{back}<ErrorNote error={error} retry={reload} /></>
  if (!c) return <Loading what="customer" />

  const sold = c.orders.filter((o) => o.status !== 'CANCELLED')
  const spent = sold.reduce((sum, o) => sum + Number(o.total), 0)
  const counts = {}
  for (const o of sold) for (const i of o.items) counts[i.productName] = (counts[i.productName] ?? 0) + i.quantity
  const favourites = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 5)

  return (
    <>
      {back}
      <PageTitle>{c.name}</PageTitle>
      <SimpleGrid cols={{ base: 1, sm: 3 }} mb="lg">
        <Paper withBorder p="md">
          <Text size="sm" c="gray.7">Contact</Text>
          {c.email && <Anchor href={`mailto:${c.email}`} display="block">{c.email}</Anchor>}
          {c.phone && <Anchor href={`tel:${c.phone}`} display="block">{c.phone}</Anchor>}
          {c.smsUpdates && <Badge mt={6} bg="brand.1" c="brand.8">Gets SMS updates</Badge>}
        </Paper>
        <Paper withBorder p="md">
          <Text size="sm" c="gray.7">Spent</Text>
          <Text fz={28} fw={700} className="number">{money(spent)}</Text>
          <Text size="sm" c="gray.7">{sold.length} {sold.length === 1 ? 'order' : 'orders'}{sold.length ? `, average ${money(Math.round(spent / sold.length))}` : ''}</Text>
        </Paper>
        <Paper withBorder p="md">
          <Text size="sm" c="gray.7">Buys most</Text>
          {favourites.length === 0 && <Text c="gray.7">Nothing yet</Text>}
          {favourites.map(([name, n]) => <Text key={name} size="sm" lineClamp={1}>{name} <Text span c="gray.7">× {n}</Text></Text>)}
        </Paper>
      </SimpleGrid>
      <Title order={2} size="h4" mb="sm">Orders</Title>
      {c.orders.length === 0 && <Text c="gray.7">No orders yet.</Text>}
      {c.orders.length > 0 && (
        <Paper withBorder>
          <Table.ScrollContainer minWidth={560}>
            <Table verticalSpacing="sm" horizontalSpacing="lg">
              <Table.Thead><Table.Tr><Table.Th>Order</Table.Th><Table.Th>Placed</Table.Th><Table.Th>Items</Table.Th><Table.Th ta="right">Total</Table.Th><Table.Th>Status</Table.Th></Table.Tr></Table.Thead>
              <Table.Tbody>
                {c.orders.map((o) => (
                  <Table.Tr key={o.id}>
                    <Table.Td><Anchor component={Link} to={`/admin?status=${o.status}`} fw={600}>#{o.id}</Anchor></Table.Td>
                    <Table.Td>{formatDate(o.placedAt)}</Table.Td>
                    <Table.Td><Text size="sm" lineClamp={2}>{o.items.map((i) => `${i.productName} × ${i.quantity}`).join(', ')}</Text></Table.Td>
                    <Table.Td ta="right" className="number">{money(o.total)}</Table.Td>
                    <Table.Td><Status value={o.status} /></Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        </Paper>
      )}
    </>
  )
}
