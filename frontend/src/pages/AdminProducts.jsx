import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ActionIcon, Anchor, Badge, Button, Group, NumberInput, Paper, Table, Text, Tooltip } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { IconCheck, IconPencil, IconPlus, IconTag, IconUpload, IconX } from '@tabler/icons-react'
import { api, useApi } from '../api.js'
import { useShop } from '../shop.jsx'
import { Empty, ErrorNote, Loading, PageTitle, Photo, useTitle } from '../ui.jsx'

export default function AdminProducts() {
  const { money } = useShop()
  const { data: products, error, reload, setData } = useApi('/admin/products')
  useTitle('Manage products')
  const replace = (saved) => setData((list) => list.map((p) => (p.id === saved.id ? saved : p)))

  return (
    <>
      <PageTitle
        action={
          <Group gap="xs">
            <Button component={Link} to="/admin/products/upload" variant="default" leftSection={<IconUpload size={18} aria-hidden />}>Upload from Excel</Button>
            <Button component={Link} to="/admin/products/new" leftSection={<IconPlus size={18} aria-hidden />}>Add product</Button>
          </Group>
        }
      >
        Products
      </PageTitle>
      <ErrorNote error={error} retry={reload} />
      {!products && !error && <Loading what="products" rows={6} height={56} />}
      {products?.length === 0 && <Empty icon={IconTag} title="No products yet">Add your first one.</Empty>}
      {products?.length > 0 && (
        <Paper withBorder className="stack-table">
          <Table.ScrollContainer minWidth={700}>
            <Table verticalSpacing="sm" horizontalSpacing="lg" highlightOnHover>
              <Table.Thead>
                <Table.Tr><Table.Th>Product</Table.Th><Table.Th>Category</Table.Th><Table.Th ta="right">Price</Table.Th><Table.Th ta="right" w={190}>Stock</Table.Th><Table.Th>In shop</Table.Th></Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {products.map((p) => (
                  <Table.Tr key={p.id}>
                    <Table.Td className="stack-full">
                      <Anchor component={Link} to={`/admin/products/${p.id}`} c="black" fw={600}>
                        <Group gap="sm" wrap="nowrap"><span className="thumb small"><Photo product={p} /></span>{p.name}</Group>
                      </Anchor>
                    </Table.Td>
                    <Table.Td data-label="Category">{p.category}</Table.Td>
                    <Table.Td data-label="Price" ta="right" className="number">{money(p.price)}</Table.Td>
                    <Table.Td data-label="Stock" ta="right"><StockCell product={p} onSaved={replace} onStale={reload} /></Table.Td>
                    <Table.Td data-label="In shop">{p.active ? <Badge bg="brand.1" c="brand.8">Visible</Badge> : <Badge bg="gray.2" c="gray.8">Hidden</Badge>}</Table.Td>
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

/** The stock number with a pencil: change it right here. Products with choices change theirs on their own page. */
function StockCell({ product: p, onSaved, onStale }) {
  const [value, setValue] = useState(null) // null: not editing
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState(null)
  const low = p.stock <= 5
  const shown = <Text span className="number" c={low ? 'red.8' : undefined} fw={low ? 700 : undefined}>{p.stock === 0 ? 'Out' : p.stock}</Text>

  if (p.variants?.length > 0) {
    return (
      <Group gap={6} justify="flex-end" wrap="nowrap">
        {shown}
        <Tooltip label="Change the stock of each choice">
          <Anchor component={Link} to={`/admin/products/${p.id}`} size="sm">Choices</Anchor>
        </Tooltip>
      </Group>
    )
  }

  if (value === null) {
    return (
      <Group gap={6} justify="flex-end" wrap="nowrap">
        {shown}
        <Tooltip label="Change stock">
          <ActionIcon variant="subtle" color="gray" aria-label={`Change stock of ${p.name}`} onClick={() => { setProblem(null); setValue(p.stock) }}>
            <IconPencil size={18} aria-hidden />
          </ActionIcon>
        </Tooltip>
      </Group>
    )
  }

  const valid = Number.isInteger(value) && value >= 0 && value <= 100000
  async function save(e) {
    e.preventDefault()
    if (!valid || busy) return
    if (value === p.stock) { setValue(null); return }
    setBusy(true)
    setProblem(null)
    try {
      const saved = await api(`/admin/products/${p.id}/stock`, { method: 'PUT', body: { seen: p.stock, stock: value } })
      onSaved(saved)
      setValue(null)
      notifications.show({ color: 'brand', message: `${p.name}: stock is now ${saved.stock}.` })
    } catch (err) {
      setProblem(err.message)
      if (err.status === 409) onStale() // show the new number from the sale
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={save} onKeyDown={(e) => e.key === 'Escape' && setValue(null)}>
      <Group gap={4} justify="flex-end" wrap="nowrap">
        <NumberInput
          aria-label={`New stock for ${p.name}`}
          value={value}
          onChange={(v) => setValue(v === '' ? '' : Number(v))}
          min={0}
          max={100000}
          allowDecimal={false}
          allowNegative={false}
          w={86}
          size="xs"
          autoFocus
          error={!valid}
        />
        <ActionIcon type="submit" color="brand" loading={busy} disabled={!valid} aria-label="Save stock"><IconCheck size={18} aria-hidden /></ActionIcon>
        <ActionIcon variant="subtle" color="gray" onClick={() => setValue(null)} aria-label="Cancel"><IconX size={18} aria-hidden /></ActionIcon>
      </Group>
      {problem && <Text size="xs" c="red.8" ta="right" mt={4} maw={260} ml="auto" role="alert">{problem}</Text>}
    </form>
  )
}
