import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ActionIcon, Anchor, Autocomplete, Button, FileInput, Group, Paper, SimpleGrid, Stack, Switch, Text, Textarea, TextInput, Title } from '@mantine/core'
import { IconArrowLeft, IconPhotoPlus, IconPlus, IconTrash, IconUpload } from '@tabler/icons-react'
import { api, useApi } from '../api.js'
import { useShop } from '../shop.jsx'
import { shrinkPhoto } from '../shrinkPhoto.js'
import { ErrorNote, Loading, PageTitle, Photo, useSubmit, useTitle } from '../ui.jsx'

const BLANK = { name: '', description: '', category: '', price: '', stock: '', imageUrl: '', active: true, hsnCode: '', gstRate: '', mrp: '', images: [], variants: [] }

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
  const [form, setForm] = useState({ ...product, images: product.images ?? [], variants: product.variants ?? [], imageUrl: product.imageUrl ?? '', hsnCode: product.hsnCode ?? '', gstRate: product.gstRate ?? '', mrp: product.mrp ?? '' })
  const set = (name, value) => setForm((f) => ({ ...f, [name]: value }))
  const [file, setFile] = useState(null)

  const upload = useSubmit(async () => {
    const body = new FormData()
    body.append('file', await shrinkPhoto(file))
    set('imageUrl', (await api('/admin/images', { method: 'POST', body })).url)
    setFile(null)
  })

  const save = useSubmit(async () => {
    const { id, ...body } = form
    body.gstRate = body.gstRate === '' ? null : body.gstRate
    body.mrp = body.mrp === '' || body.variants.length ? null : body.mrp
    if (body.variants.length) {
      // With choices, the server works out the product's own price (the lowest) and stock (the total).
      body.price = Math.min(...body.variants.map((v) => Number(v.price) || 0)) || body.price || 1
      body.stock = body.variants.reduce((sum, v) => sum + (Number(v.stock) || 0), 0)
    }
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
            {form.variants.length === 0 && (
              <SimpleGrid cols={{ base: 2, sm: 3 }}>
                <TextInput {...field('price', 'Price')} required type="number" min="0.01" step="0.01" />
                <TextInput
                  {...field('mrp', 'MRP (printed price)')}
                  type="number"
                  min="0.01"
                  step="0.01"
                  description={Number(form.mrp) > Number(form.price) && Number(form.price) > 0
                    ? `Shows as ${Math.round((1 - form.price / form.mrp) * 100)}% off`
                    : 'Optional. Shows the saving'}
                />
                <TextInput {...field('stock', 'Number in stock')} required type="number" min={0} step={1} />
              </SimpleGrid>
            )}
            <Choices
              variants={form.variants}
              onChange={(variants) => set('variants', variants)}
              errors={save.error?.fields}
              price={form.price}
              stock={form.stock}
            />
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
            <MorePhotos images={form.images} onChange={(images) => set('images', images)} disabled={!form.imageUrl} error={save.error?.fields?.images} />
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

const MAX_CHOICES = 20

/**
 * Sizes, packs or colours, each with its own price and stock. Shoppers pick one on the product page.
 * A choice keeps its id when changed, so carts that hold it keep working.
 */
function Choices({ variants, onChange, errors, price, stock }) {
  const change = (i, name, value) => onChange(variants.map((v, j) => (j === i ? { ...v, [name]: value } : v)))
  const add = () =>
    onChange(
      variants.length === 0
        ? [{ label: '', price, stock }, { label: '', price: '', stock: '' }] // the product's current price and stock become the first choice
        : [...variants, { label: '', price: '', stock: '' }],
    )
  const fieldError = (i, name) => errors?.[`variants[${i}].${name}`]
  return (
    <Stack gap="xs" mt="xs">
      <Title order={2} size="h5">Choices</Title>
      <Text size="sm" c="gray.7">
        {variants.length === 0
          ? 'For a product sold in sizes or packs, like 100 or 200 pages, or 500 ml or 1 L. Each has its own price and stock.'
          : 'Shoppers pick one of these. The lowest price shows on the product card, as "From".'}
      </Text>
      {variants.map((v, i) => (
        <Group key={v.id ?? `new-${i}`} align="start" gap="xs" wrap="nowrap">
          <TextInput label="Choice" placeholder="200 pages" value={v.label} onChange={(e) => change(i, 'label', e.target.value)} required maxLength={40} style={{ flex: 2 }} error={fieldError(i, 'label')} />
          <TextInput label="Price" type="number" min="0.01" step="0.01" value={v.price} onChange={(e) => change(i, 'price', e.target.value)} required style={{ flex: 1 }} error={fieldError(i, 'price')} />
          <TextInput label="Stock" type="number" min={0} step={1} value={v.stock} onChange={(e) => change(i, 'stock', e.target.value)} required style={{ flex: 1 }} error={fieldError(i, 'stock')} />
          <ActionIcon mt={26} size={36} variant="subtle" color="gray" aria-label={`Remove choice ${v.label || i + 1}`}
            onClick={() => onChange(variants.length === 2 ? [] : variants.filter((_, j) => j !== i))}>
            <IconTrash size={18} aria-hidden />
          </ActionIcon>
        </Group>
      ))}
      {variants.length === 2 && <Text size="xs" c="gray.7">Removing one of two choices removes both, so the product is sold as it is.</Text>}
      {variants.length < MAX_CHOICES && (
        <Button variant="default" size="sm" w="fit-content" leftSection={<IconPlus size={16} aria-hidden />} onClick={add}>
          {variants.length === 0 ? 'Add choices' : 'Add a choice'}
        </Button>
      )}
    </Stack>
  )
}

const MAX_EXTRA = 8

/** Photos shown after the main one: upload several at once, move one earlier, or remove it. */
function MorePhotos({ images, onChange, disabled, error }) {
  const [key, setKey] = useState(0) // clears the file picker after each upload
  const add = useSubmit(async (files) => {
    const room = MAX_EXTRA - images.length
    if (files.length > room) throw new Error(`You can add ${room} more ${room === 1 ? 'photo' : 'photos'}.`)
    const urls = []
    for (const file of files) {
      const body = new FormData()
      body.append('file', await shrinkPhoto(file))
      urls.push((await api('/admin/images', { method: 'POST', body })).url)
    }
    onChange([...images, ...urls])
    setKey((k) => k + 1)
  })
  const move = (i) => onChange(images.map((url, j) => (j === i - 1 ? images[i] : j === i ? images[i - 1] : url)))

  return (
    <Stack gap="xs" mt="sm">
      <Title order={3} size="h5">More photos</Title>
      <Text size="sm" c="gray.7">{disabled ? 'Add the main photo first.' : `Other sides, the label, the size in a hand. Up to ${MAX_EXTRA}. Shoppers can zoom in.`}</Text>
      {images.length > 0 && (
        <SimpleGrid cols={4} spacing={8}>
          {images.map((url, i) => (
            <Paper key={url + i} withBorder p={4} bg="brand.0" pos="relative">
              <img src={url} alt={`More photo ${i + 1}`} style={{ width: '100%', aspectRatio: '1', objectFit: 'contain', mixBlendMode: 'multiply', display: 'block' }} />
              <Group gap={2} justify="center" mt={4}>
                {i > 0 && <ActionIcon size="sm" variant="default" aria-label={`Move photo ${i + 1} earlier`} onClick={() => move(i)}><IconArrowLeft size={14} aria-hidden /></ActionIcon>}
                <ActionIcon size="sm" variant="default" aria-label={`Remove photo ${i + 1}`} onClick={() => onChange(images.filter((_, j) => j !== i))}><IconTrash size={14} aria-hidden /></ActionIcon>
              </Group>
            </Paper>
          ))}
        </SimpleGrid>
      )}
      {images.length < MAX_EXTRA && (
        <FileInput
          key={key}
          multiple
          disabled={disabled || add.busy}
          aria-label="Add more photos"
          placeholder={add.busy ? 'Uploading…' : 'Choose photos'}
          accept="image/jpeg,image/png,image/webp"
          leftSection={<IconPhotoPlus size={18} aria-hidden />}
          onChange={(files) => files?.length && add.submit(files)}
        />
      )}
      <ErrorNote error={add.error ?? (error ? { message: error } : null)} />
    </Stack>
  )
}
