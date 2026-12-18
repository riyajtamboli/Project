import { Link } from 'react-router-dom'
import { Anchor, Badge, Button, Group, Paper, Table } from '@mantine/core'
import { IconPlus, IconTag } from '@tabler/icons-react'
import { useApi } from '../api.js'
import { useShop } from '../shop.jsx'
import { Empty, ErrorNote, Loading, PageTitle, Photo, useTitle } from '../ui.jsx'

export default function AdminProducts() {
  const { money } = useShop()
  const { data: products, error, reload } = useApi('/admin/products')
  useTitle('Manage products')

  return (
    <>
      <PageTitle action={<Button component={Link} to="/admin/products/new" leftSection={<IconPlus size={18} aria-hidden />}>Add product</Button>}>Products</PageTitle>
      <ErrorNote error={error} retry={reload} />
      {!products && !error && <Loading what="products" rows={6} height={56} />}
      {products?.length === 0 && <Empty icon={IconTag} title="No products yet">Add your first one.</Empty>}
      {products?.length > 0 && (
        <Paper withBorder>
          <Table.ScrollContainer minWidth={640}>
            <Table verticalSpacing="sm" horizontalSpacing="lg" highlightOnHover>
              <Table.Thead>
                <Table.Tr><Table.Th>Product</Table.Th><Table.Th>Category</Table.Th><Table.Th ta="right">Price</Table.Th><Table.Th ta="right">Stock</Table.Th><Table.Th>In shop</Table.Th></Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {products.map((p) => (
                  <Table.Tr key={p.id}>
                    <Table.Td>
                      <Anchor component={Link} to={`/admin/products/${p.id}`} c="black" fw={600}>
                        <Group gap="sm" wrap="nowrap"><span className="thumb small"><Photo product={p} /></span>{p.name}</Group>
                      </Anchor>
                    </Table.Td>
                    <Table.Td>{p.category}</Table.Td>
                    <Table.Td ta="right" className="number">{money(p.price)}</Table.Td>
                    <Table.Td ta="right" className="number" c={p.stock <= 5 ? 'red.8' : undefined} fw={p.stock <= 5 ? 700 : undefined}>{p.stock === 0 ? 'Out' : p.stock}</Table.Td>
                    <Table.Td>{p.active ? <Badge bg="brand.1" c="brand.8">Visible</Badge> : <Badge bg="gray.2" c="gray.8">Hidden</Badge>}</Table.Td>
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
