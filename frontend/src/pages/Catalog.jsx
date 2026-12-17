import { Link, useSearchParams } from 'react-router-dom'
import { useApi } from '../api.js'
import ProductCard from '../ProductCard.jsx'
import { useShop } from '../shop.jsx'
import { ErrorNote, useTitle } from '../ui.jsx'

export default function Catalog() {
  const { config, money } = useShop()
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

  return (
    <>
      <div className="catalog-head">
        <h1>{q ? `Results for “${q}”` : category || 'All products'}</h1>
        <p>Free delivery on orders of {money(config.freeDeliveryAbove)} or more</p>
      </div>

      <div className="filters">
        <div className="chips" role="group" aria-label="Category">
          {['', ...(categories ?? [])].map((c) => (
            <button key={c} aria-pressed={category === c} onClick={() => change({ category: c })}>{c || 'All'}</button>
          ))}
        </div>
        <label>
          Sort by{' '}
          <select value={sort} onChange={(e) => change({ sort: e.target.value })}>
            <option value="newest">Newest</option>
            <option value="price-low">Price, low to high</option>
            <option value="price-high">Price, high to low</option>
          </select>
        </label>
      </div>

      <ErrorNote error={error} retry={reload} />
      {!data && loading && <p>Loading products…</p>}
      {data && data.items.length === 0 && (
        <div className="empty">
          <p>{q || category ? 'No products match.' : 'No products have been added yet.'}</p>
          {(q || category) && <Link className="button" to="/">See all products</Link>}
        </div>
      )}
      {data && data.items.length > 0 && (
        <ul className="cards" aria-busy={loading}>
          {data.items.map((p) => <ProductCard key={p.id} product={p} />)}
        </ul>
      )}
      {data && data.totalPages > 1 && (
        <nav className="pager" aria-label="Pages">
          <button className="button quiet" disabled={page === 0} onClick={() => change({ page: page - 1 })}>Previous</button>
          <span>Page {page + 1} of {data.totalPages}</span>
          <button className="button quiet" disabled={page + 1 >= data.totalPages} onClick={() => change({ page: page + 1 })}>Next</button>
        </nav>
      )}
    </>
  )
}
