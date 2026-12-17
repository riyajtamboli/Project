import { Link } from 'react-router-dom'
import { useApi } from '../api.js'
import { useShop } from '../shop.jsx'
import { ErrorNote, Photo, useTitle } from '../ui.jsx'

export default function AdminProducts() {
  const { money } = useShop()
  const { data: products, error, reload } = useApi('/admin/products')
  useTitle('Manage products')

  return (
    <>
      <div className="title-row">
        <h1>Products</h1>
        <Link className="button" to="/admin/products/new">Add product</Link>
      </div>
      <ErrorNote error={error} retry={reload} />
      {!products && !error && <p>Loading products…</p>}
      {products?.length === 0 && <p className="empty">No products yet. Add your first one.</p>}
      {products?.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Product</th><th>Category</th><th className="num">Price</th><th className="num">Stock</th><th>In shop</th></tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id}>
                  <td><Link className="product-cell" to={`/admin/products/${p.id}`}><span className="thumb small"><Photo product={p} /></span>{p.name}</Link></td>
                  <td>{p.category}</td>
                  <td className="num">{money(p.price)}</td>
                  <td className={p.stock <= 5 ? 'num low' : 'num'}>{p.stock === 0 ? 'Out' : p.stock}</td>
                  <td>{p.active ? 'Visible' : 'Hidden'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
