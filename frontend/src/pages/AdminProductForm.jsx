import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, useApi } from '../api.js'
import { ErrorNote, Field, Photo, useSubmit, useTitle } from '../ui.jsx'

const BLANK = { name: '', description: '', category: '', price: '', stock: '', imageUrl: '', active: true }

export default function AdminProductForm() {
  const { id } = useParams()
  const { data: products, error } = useApi('/admin/products')
  useTitle(id === 'new' ? 'Add product' : 'Edit product')

  if (error) return <ErrorNote error={error} />
  if (!products) return <p>Loading…</p>
  const product = id === 'new' ? BLANK : products.find((p) => String(p.id) === id)
  if (!product) return <p>Product not found. <Link to="/admin/products">See all products</Link></p>
  return <ProductForm key={id} product={product} categories={[...new Set(products.map((p) => p.category))]} />
}

function ProductForm({ product, categories }) {
  const navigate = useNavigate()
  const isNew = !product.id
  const [form, setForm] = useState({ ...product, imageUrl: product.imageUrl ?? '' })
  const set = (name, value) => setForm((f) => ({ ...f, [name]: value }))
  const [file, setFile] = useState(null)

  const upload = useSubmit(async () => {
    const body = new FormData()
    body.append('file', file)
    set('imageUrl', (await api('/admin/images', { method: 'POST', body })).url)
    setFile(null)
  })

  const save = useSubmit(async () => {
    const { id, ...body } = form
    await api(isNew ? '/admin/products' : `/admin/products/${id}`, { method: isNew ? 'POST' : 'PUT', body })
    navigate('/admin/products')
  })

  const field = (name, label, props) => (
    <Field label={label} value={form[name]} onChange={(e) => set(name, e.target.value)} error={save.error?.fields?.[name]} {...props} />
  )

  return (
    <>
      <h1>{isNew ? 'Add product' : product.name}</h1>
      <form className="split" onSubmit={save.submit}>
        <div className="fields">
          {field('name', 'Name', { required: true, maxLength: 150, wide: true })}
          {field('description', 'Description', { as: 'textarea', rows: 5, maxLength: 2000, wide: true })}
          {field('category', 'Category', { required: true, maxLength: 60, list: 'categories', wide: true, hint: 'Pick one or type a new one' })}
          <datalist id="categories">{categories.map((c) => <option key={c} value={c} />)}</datalist>
          {field('price', 'Price', { required: true, type: 'number', min: '0.01', step: '0.01' })}
          {field('stock', 'Number in stock', { required: true, type: 'number', min: 0, step: 1 })}
          <label className="check wide">
            <input type="checkbox" checked={form.active} onChange={(e) => set('active', e.target.checked)} />
            Show in shop
          </label>
        </div>
        <aside className="summary">
          <h2>Photo</h2>
          {form.imageUrl && <div className="stand"><Photo product={form} /></div>}
          <Field
            label={form.imageUrl ? 'Replace photo' : 'Choose photo'}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            hint="JPG, PNG or WebP, up to 5 MB"
            onChange={(e) => setFile(e.target.files[0] ?? null)}
          />
          {file && <button type="button" className="button quiet" disabled={upload.busy} onClick={upload.submit}>{upload.busy ? 'Uploading…' : 'Upload photo'}</button>}
          {form.imageUrl && <button type="button" className="link" onClick={() => set('imageUrl', '')}>Remove photo</button>}
          <ErrorNote error={upload.error} />
          <hr />
          <ErrorNote error={save.error} />
          <button className="button" disabled={save.busy || upload.busy || Boolean(file)}>{isNew ? 'Add product' : 'Save changes'}</button>
          {file && <p className="note">Upload the photo before saving.</p>}
          <Link to="/admin/products">Cancel</Link>
        </aside>
      </form>
    </>
  )
}
