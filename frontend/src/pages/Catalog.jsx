import { Link, useSearchParams } from 'react-router-dom'
import { Button, Group, Select, SimpleGrid, Skeleton, Text, Title } from '@mantine/core'
import { IconSearchOff } from '@tabler/icons-react'
import { useApi } from '../api.js'
import ProductCard from '../ProductCard.jsx'
import { Empty, ErrorNote, Pager, useTitle } from '../ui.jsx'

const SORTS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'price-low', label: 'Price: low to high' },
  { value: 'price-high', label: 'Price: high to low' },
]

export default function Catalog() {
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const category = params.get('category') ?? ''
  const sort = params.get('sort') ?? 'newest'
  const page = Number(params.get('page')) || 0

  const { data: categories } = useApi('/categories')
  const { data, error, loading, reload } = useApi(`/products?${new URLSearchParams({ q, category, sort, page })}`)
  useTitle(q ? `Search: ${q}` : category)

  function change(values) {
    const next = new URLSearchParams(params)
    next.delete('page')
    for (const [key, value] of Object.entries(values)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    setParams(next)
  }

  const isFront = !q && !category && page === 0
  return (
    <>
      <Group justify="space-between" align="end" mb="md" id="products">
        <div>
          <Title order={isFront ? 2 : 1} size="h2" className={isFront ? 'painted-title' : undefined}>{q ? `Results for “${q}”` : category || (isFront ? 'What’s in stock' : 'All products')}</Title>
          {data && <Text c="gray.7" size="sm">{data.totalItems} {data.totalItems === 1 ? 'product' : 'products'}</Text>}
        </div>
        <Select aria-label="Sort by" data={SORTS} value={sort} onChange={(value) => change({ sort: value })} allowDeselect={false} w={190} />
      </Group>

      <div className="chips" role="group" aria-label="Category">
        {['', ...(categories ?? [])].map((c) => (
          <Button key={c} size="sm" radius="xl" variant={category === c ? 'filled' : 'default'} aria-pressed={category === c} onClick={() => change({ category: c })}>
            {c || 'All'}
          </Button>
        ))}
      </div>

      <div style={{ marginTop: 24 }}>
        <ErrorNote error={error} retry={reload} />
        {!data && loading && (
          <SimpleGrid cols={{ base: 2, sm: 3, lg: 4 }} role="status" aria-label="Loading products">
            {Array.from({ length: 8 }, (_, i) => <Skeleton key={i} height={380} radius="lg" />)}
          </SimpleGrid>
        )}
        {data?.items.length === 0 && (
          <Empty
            icon={IconSearchOff}
            title={q || category ? 'No products match' : 'No products have been added yet'}
            action={(q || category) && <Button component={Link} to="/">See all products</Button>}
          />
        )}
        {data?.items.length > 0 && (
          <ul className="plain cards" aria-busy={loading}>
            {data.items.map((p) => <ProductCard key={p.id} product={p} />)}
          </ul>
        )}
        <Pager
          page={page}
          totalPages={data?.totalPages}
          onChange={(n) => {
            change({ page: n })
            window.scrollTo(0, 0)
          }}
        />
      </div>
    </>
  )
}
