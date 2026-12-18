import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Anchor, Autocomplete, Button, FileInput, Paper, SimpleGrid, Stack, Switch, Text, Textarea, TextInput, Title } from '@mantine/core'
import { IconUpload } from '@tabler/icons-react'
import { api, useApi } from '../api.js'
import { useShop } from '../shop.jsx'
import { ErrorNote, Loading, PageTitle, Photo, useSubmit, useTitle } from '../ui.jsx'

const BLANK = { name: '', description: '', category: '', price: '', stock: '', imageUrl: '', active: true, hsnCode: '', gstRate: '' }

export default function AdminProductForm() {
  const { id } = useParams()
  const { data: products, error } = useApi('/admin/products')
  useTitle(id === 'new' ? 'Add product' : 'Edit product')

  if (error) return <ErrorNote error={error} />
  if (!products) return <Loading what="product" rows={1} height={420} />
  const product = id === 'new' ? BLANK : products.find((p) => String(p.id) === id)
  if (!product) return <Text>Product not found. <Anchor component={Link} to="/admin/products">See all products</Anchor></Text>
  return <ProductForm key={id} product={product} categories={[...new Set(products.map((p) => p.category))]} />
}

function ProductForm({ product, categories }) {
  const navigate = useNavigate()
  const isNew = !product.id
  const { config } = useShop()
  const [form, setForm] = useState({ ...product, imageUrl: product.imageUrl ?? '', hsnCode: product.hsnCode ?? '', gstRate: product.gstRate ?? '' })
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
    body.gstRate = body.gstRate === '' ? null : body.gstRate
    await api(isNew ? '/admin/products' : `/admin/products/${id}`, { method: isNew ? 'POST' : 'PUT', body })
    navigate('/admin/products')
  })

  const field = (name, label) => ({
    label,
    value: form[name],
    onChange: (e) => set(name, e.target.value),
    error: save.error?.fields?.[name],
  })

  return (
    <>
      <PageTitle>{isNew ? 'Add product' : product.name}</PageTitle>
      <form className="split" onSubmit={save.submit}>
        <Paper withBorder p="lg">
          <Stack>
            <TextInput {...field('name', 'Name')} required maxLength={150} />
            <Textarea {...field('description', 'Description')} rows={5} maxLength={2000} />
            <Autocomplete
              {...field('category', 'Category')}
              onChange={(value) => set('category', value)}
              data={categories}
              required
              maxLength={60}
              description="Pick one or type a new one"
            />
            <SimpleGrid cols={2}>
              <TextInput {...field('price', 'Price')} required type="number" min="0.01" step="0.01" />
              <TextInput {...field('stock', 'Number in stock')} required type="number" min={0} step={1} />
            </SimpleGrid>
            {config.invoices && (
              <SimpleGrid cols={2}>
                <TextInput {...field('hsnCode', 'HSN code')} inputMode="numeric" maxLength={8} pattern="[0-9]{4}([0-9]{2}){0,2}" title="4, 6 or 8 digits" description="4, 6 or 8 digits" />
                <TextInput {...field('gstRate', 'GST rate')} type="number" min={0} max={40} step="0.01" rightSection="%" description="Needed for invoices" />
              </SimpleGrid>
            )}
            <Switch label="Show in shop" checked={form.active} onChange={(e) => set('active', e.target.checked)} />
          </Stack>
        </Paper>
        <Paper withBorder p="lg" component="aside">
          <Stack>
            <Title order={2} size="h4">Photo</Title>
            {form.imageUrl && <Paper bg="brand.0" h={200} p="md"><Photo product={form} /></Paper>}
            <FileInput
              label={form.imageUrl ? 'Replace photo' : 'Choose photo'}
              description="JPG, PNG or WebP, up to 5 MB"
              placeholder="Choose a file"
              accept="image/jpeg,image/png,image/webp"
              leftSection={<IconUpload size={18} aria-hidden />}
              clearable
              clearButtonProps={{ 'aria-label': 'Clear chosen file' }}
              value={file}
              onChange={setFile}
            />
            {file && <Button variant="light" loading={upload.busy} onClick={upload.submit}>Upload photo</Button>}
            {form.imageUrl && <Button size="sm" variant="subtle" color="gray" c="gray.7" onClick={() => set('imageUrl', '')}>Remove photo</Button>}
            <ErrorNote error={upload.error} />
            <ErrorNote error={save.error} />
            {file && <Text size="sm" c="gray.7">Upload the photo before saving.</Text>}
            <Button type="submit" loading={save.busy} disabled={upload.busy || Boolean(file)}>{isNew ? 'Add product' : 'Save changes'}</Button>
            <Button component={Link} to="/admin/products" variant="default">Cancel</Button>
          </Stack>
        </Paper>
      </form>
    </>
  )
}
