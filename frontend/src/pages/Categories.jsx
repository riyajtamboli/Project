import { Link, useSearchParams } from 'react-router-dom'
import { Button, Skeleton, Text, Title, UnstyledButton } from '@mantine/core'
import { IconArrowRight, IconCategory } from '@tabler/icons-react'
import { useApi } from '../api.js'
import { useShop } from '../shop.jsx'
import { Price } from '../ProductCard.jsx'
import { Empty, ErrorNote, Photo, useTitle } from '../ui.jsx'
import { t } from '../i18n.js'

/** All categories down the side, each with a photo; the chosen one's products beside them. */
export default function Categories() {
  useTitle(t('All categories'))
  const [params, setParams] = useSearchParams()
  const { data: categories, error, reload } = useApi('/categories/overview')
  const chosen = categories?.find((c) => c.name === params.get('c')) ?? categories?.[0]

  if (error) return <ErrorNote error={error} retry={reload} />
  if (categories && categories.length === 0) {
    return <Empty icon={IconCategory} title={t('No products have been added yet')} titleOrder={1} />
  }
  return (
    <div className="categories-page">
      <Title order={1} size="h3" className="categories-title">{t('All categories')}</Title>
      <div className="categories">
        <nav className="category-rail" aria-label={t('Categories')}>
          {!categories && Array.from({ length: 6 }, (_, i) => <Skeleton key={i} height={84} radius={0} mb={2} />)}
          {categories?.map((c) => (
            <UnstyledButton
              key={c.name}
              className="category-tab"
              aria-current={c.name === chosen?.name ? 'true' : undefined}
              onClick={() => setParams({ c: c.name }, { replace: true })}
            >
              <span className="category-tab-photo">
                {c.photo ? <img src={c.photo} alt="" loading="lazy" /> : <span aria-hidden>{c.name[0]}</span>}
              </span>
              <span className="category-tab-name">{c.name}</span>
            </UnstyledButton>
          ))}
        </nav>
        <section className="category-panel" aria-live="polite">
          {chosen && <CategoryProducts key={chosen.name} category={chosen} />}
        </section>
      </div>
    </div>
  )
}

function CategoryProducts({ category }) {
  const { data, error, reload } = useApi(`/products?${new URLSearchParams({ category: category.name, sort: 'newest', page: 0 })}`)
  const more = `/?category=${encodeURIComponent(category.name)}`
  return (
    <>
      <div className="category-panel-head">
        <div>
          <Title order={2} size="h4">{category.name}</Title>
          <Text size="sm" c="gray.7">{t(category.products === 1 ? '{n} product' : '{n} products', { n: category.products })}</Text>
        </div>
        <Button component={Link} to={more} variant="subtle" size="compact-sm" rightSection={<IconArrowRight size={16} aria-hidden />}>{t('See all')}</Button>
      </div>
      <ErrorNote error={error} retry={reload} />
      <ul className="plain category-tiles">
        {!data && Array.from({ length: 6 }, (_, i) => <li key={i}><Skeleton height={150} radius="md" /></li>)}
        {data?.items.map((p) => <Tile key={p.id} product={p} />)}
      </ul>
      {data && data.totalItems > data.items.length && (
        <Button component={Link} to={more} variant="light" fullWidth mt="md">{t('See all {n} products', { n: data.totalItems })}</Button>
      )}
    </>
  )
}

function Tile({ product }) {
  const { config } = useShop()
  const choices = product.variants ?? []
  const prices = choices.map((v) => v.price)
  return (
    <li>
      <Link to={`/product/${product.id}`} className={product.stock === 0 ? 'category-tile sold-out' : 'category-tile'}>
        <span className="category-tile-photo"><Photo product={product} /></span>
        <Text component="span" className="category-tile-name" size="xs" lh={1.3} lineClamp={2}>{product.name}</Text>
        <Price price={product.price} mrp={product.mrp} from={choices.length > 0 && Math.min(...prices) !== Math.max(...prices)} />
        {product.stock === 0 && <Text component="span" size="xs" c="red.8" fw={600}>{t('Out of stock')}</Text>}
        {product.stock > 0 && product.price >= config.freeDeliveryAbove && <Text component="span" size="xs" c="gray.7">{t('Free delivery')}</Text>}
      </Link>
    </li>
  )
}
