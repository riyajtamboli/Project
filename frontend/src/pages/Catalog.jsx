import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Anchor, Button, Group, Select, SimpleGrid, Skeleton, Text, Title } from '@mantine/core'
import { IconSearchOff } from '@tabler/icons-react'
import { useApi } from '../api.js'
import ProductCard from '../ProductCard.jsx'
import { forgetViewed, recentlyViewed } from '../recent.js'
import { Empty, ErrorNote, Pager, useTitle } from '../ui.jsx'
import { t } from '../i18n.js'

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
  useTitle(q ? t('Search: {q}', { q }) : category)
  const sorts = SORTS.map((s) => ({ ...s, label: t(s.label) }))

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
      {isFront && <RecentlyViewed />}
      <Group justify="space-between" align="end" mb="md" id="products">
        <div>
          <Title order={isFront ? 2 : 1} size="h2" className={isFront ? 'painted-title' : undefined}>{q ? t('Results for “{q}”', { q }) : category || t(isFront ? 'What’s in stock' : 'All products')}</Title>
          {data && <Text c="gray.7" size="sm">{t(data.totalItems === 1 ? '{n} product' : '{n} products', { n: data.totalItems })}</Text>}
        </div>
        <Select aria-label={t('Sort by')} data={sorts} value={sort} onChange={(value) => change({ sort: value })} allowDeselect={false} w={190} />
      </Group>

      <div className="chips" role="group" aria-label={t('Category')}>
        {['', ...(categories ?? [])].map((c) => (
          <Button key={c} size="sm" radius="xl" variant={category === c ? 'filled' : 'default'} aria-pressed={category === c} onClick={() => change({ category: c })}>
            {c || t('All')}
          </Button>
        ))}
      </div>

      <div style={{ marginTop: 24 }}>
        <ErrorNote error={error} retry={reload} />
        {!data && loading && (
          <SimpleGrid cols={{ base: 2, sm: 3, lg: 4 }} role="status" aria-label={t('Loading…')}>
            {Array.from({ length: 8 }, (_, i) => <Skeleton key={i} height={380} radius="lg" />)}
          </SimpleGrid>
        )}
        {data?.items.length === 0 && (
          <Empty
            icon={IconSearchOff}
            title={t(q || category ? 'No products match' : 'No products have been added yet')}
            action={(q || category) && <Button component={Link} to="/">{t('See all products')}</Button>}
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

/** What this device looked at lately, newest first. Products no longer sold drop out. */
function RecentlyViewed() {
  const [ids, setIds] = useState(recentlyViewed)
  const { data } = useApi(ids.length ? `/products/by-ids?ids=${ids.join(',')}` : null)
  if (!ids.length || !data?.length) return null
  const byId = new Map(data.map((p) => [p.id, p]))
  const products = ids.map((id) => byId.get(id)).filter(Boolean)
  return (
    <section aria-labelledby="recent-title" style={{ marginBottom: 40 }}>
      <Group justify="space-between" align="end" mb="sm">
        <Title order={2} size="h3" id="recent-title">{t('Recently viewed')}</Title>
        <Anchor component="button" type="button" size="sm" c="gray.7" onClick={() => { forgetViewed(); setIds([]) }}>{t('Clear')}</Anchor>
      </Group>
      <ul className="recent-row">
        {products.map((p) => <ProductCard key={p.id} product={p} />)}
      </ul>
    </section>
  )
}
