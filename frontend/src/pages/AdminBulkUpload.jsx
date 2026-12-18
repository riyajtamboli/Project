import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Alert, Anchor, Badge, Button, FileButton, Group, List, Paper, Stack, Table, Text, Title } from '@mantine/core'
import { IconCheck, IconDownload, IconFileSpreadsheet, IconUpload } from '@tabler/icons-react'
import { api } from '../api.js'
import { downloadText, parseCsv, readCell, toCsv } from '../csv.js'
import { useShop } from '../shop.jsx'
import { ErrorNote, PageTitle, useSubmit, useTitle } from '../ui.jsx'

// The file's columns. A heading is matched loosely: "Price (₹)" and "price" both mean price.
const COLUMNS = [
  ['id', 'ID', ['id', 'productid']],
  ['name', 'Name', ['name', 'productname', 'product']],
  ['category', 'Category', ['category']],
  ['price', 'Price', ['price', 'mrp', 'sellingprice']],
  ['stock', 'Stock', ['stock', 'quantity', 'qty']],
  ['description', 'Description', ['description', 'details']],
  ['imageUrl', 'Photo link', ['photolink', 'photo', 'image', 'imageurl', 'imagelink']],
  ['active', 'In shop', ['inshop', 'active', 'visible', 'show']],
  ['hsnCode', 'HSN code', ['hsncode', 'hsn']],
  ['gstRate', 'GST %', ['gst', 'gstrate', 'gstpercent']],
]
const FIELD_NAMES = Object.fromEntries(COLUMNS.map(([key, label]) => [key, label]))
const MAX_ROWS = 1000
const PREVIEW = 50

const simplify = (s) => s.toLowerCase().replace(/\(.*?\)|[^a-z]/g, '')
const yes = (s) => !/^(no|n|false|0|hidden|hide)$/i.test(s)

/** Reads one row of cells into a product, plus anything wrong with it that can be seen without the server. */
function readRow(cells, columnOf) {
  const get = (key) => (columnOf[key] == null ? '' : readCell(cells[columnOf[key]]))
  const problems = []
  const number = (key, label, whole) => {
    const raw = get(key).replace(/[₹,\s]/g, '').replace(/%$/, '')
    if (raw === '') return null
    const n = Number(raw)
    if (!Number.isFinite(n) || (whole && !Number.isInteger(n))) {
      problems.push(`${label} "${get(key)}" isn't a ${whole ? 'whole number' : 'number'}`)
      return null
    }
    return n
  }
  const id = number('id', 'ID', true)
  const row = {
    id,
    name: get('name'),
    category: get('category'),
    price: number('price', 'Price'),
    stock: number('stock', 'Stock', true),
    description: get('description'),
    imageUrl: get('imageUrl'),
    active: get('active') === '' ? true : yes(get('active')),
    hsnCode: get('hsnCode'),
    gstRate: number('gstRate', 'GST %'),
  }
  if (!row.name) problems.push('Name is empty')
  if (!row.category) problems.push('Category is empty')
  if (row.price == null && !problems.some((p) => p.startsWith('Price'))) problems.push('Price is empty')
  if (row.stock == null && !problems.some((p) => p.startsWith('Stock'))) problems.push('Stock is empty')
  return { row, problems }
}

function readFile(text) {
  const rows = parseCsv(text)
  if (rows.length < 2) return { error: 'The file has no products under the headings.' }
  const columnOf = {}
  rows[0].forEach((heading, i) => {
    const h = simplify(heading)
    const column = COLUMNS.find(([key, , names]) => names.includes(h) && columnOf[key] == null)
    if (column) columnOf[column[0]] = i
  })
  const missing = ['name', 'category', 'price', 'stock'].filter((k) => columnOf[k] == null).map((k) => FIELD_NAMES[k])
  if (missing.length) return { error: `The first row must be the headings. These are missing: ${missing.join(', ')}. Download the template to see them.` }
  if (rows.length - 1 > MAX_ROWS) return { error: `The file has ${rows.length - 1} products. Upload at most ${MAX_ROWS} at a time; split the file.` }
  return { products: rows.slice(1).map((cells) => readRow(cells, columnOf)) }
}

/** "rows[3].price" from the server means the 5th line of the file: line 1 is the headings. */
function serverProblems(error) {
  return Object.entries(error?.fields ?? {}).map(([field, message]) => {
    const m = field.match(/^rows\[(\d+)\]\.?(\w*)/)
    return m ? `Row ${Number(m[1]) + 2}${m[2] ? `, ${FIELD_NAMES[m[2]] ?? m[2]}` : ''}: ${message}` : message
  })
}

/** Add or change many products at once from a spreadsheet saved as CSV. */
export default function AdminBulkUpload() {
  const { money } = useShop()
  const [file, setFile] = useState(null) // {name, products} or {name, error}
  const [result, setResult] = useState(null)
  useTitle('Upload products')

  async function choose(f) {
    if (!f) return
    setResult(null)
    upload.reset()
    if (/\.(xlsx?|ods)$/i.test(f.name)) {
      setFile({ name: f.name, error: 'This is an Excel file. In Excel choose File, Save As, and pick "CSV UTF-8 (Comma delimited)". Then upload that file.' })
      return
    }
    setFile({ name: f.name, ...readFile(await f.text()) })
  }

  const download = useSubmit(async (which) => {
    const headings = COLUMNS.map(([, label]) => label)
    if (which === 'template') {
      downloadText(toCsv([headings]), 'products-template.csv')
      return
    }
    const products = await api('/admin/products')
    const rows = products.map((p) => [p.id, p.name, p.category, p.price, p.stock, p.description, p.imageUrl, p.active ? 'Yes' : 'No', p.hsnCode, p.gstRate])
    downloadText(toCsv([headings, ...rows]), `products-${new Date().toISOString().slice(0, 10)}.csv`)
  })

  const upload = useSubmit(async () => {
    const saved = await api('/admin/products/bulk', { method: 'POST', body: { rows: file.products.map((p) => p.row) } })
    setResult(saved)
    setFile(null)
  })

  const products = file?.products ?? []
  const withProblems = products.filter((p) => p.problems.length)
  const added = products.filter((p) => p.row.id == null).length
  const fromServer = serverProblems(upload.error)

  return (
    <>
      <PageTitle>Upload products</PageTitle>
      <Stack>
        <Paper withBorder p="lg">
          <Title order={2} size="h5" mb="xs">How it works</Title>
          <List type="ordered" spacing={4} size="sm">
            <List.Item>Download your products, or the empty template for new ones.</List.Item>
            <List.Item>Open it in Excel or Google Sheets. Change prices and stock, or add rows. Leave the ID empty for a new product; keep the ID to change one.</List.Item>
            <List.Item>Save it as CSV. In Excel: File, Save As, "CSV UTF-8 (Comma delimited)". In Google Sheets: File, Download, "Comma-separated values".</List.Item>
            <List.Item>Upload the file here, check the preview, then save.</List.Item>
          </List>
          <Group mt="md">
            <Button variant="default" leftSection={<IconDownload size={18} aria-hidden />} loading={download.busy} onClick={() => download.submit('current')}>Download my products</Button>
            <Button variant="default" leftSection={<IconFileSpreadsheet size={18} aria-hidden />} onClick={() => download.submit('template')}>Download empty template</Button>
          </Group>
          <ErrorNote error={download.error} />
          <Text size="sm" c="gray.7" mt="sm">
            Columns: {COLUMNS.map(([, label]) => label).join(', ')}. In shop: Yes or No (empty means Yes). Photo link: a link starting with https://, or empty. Products not in the file are left as they are.
          </Text>
        </Paper>

        <Group>
          <FileButton onChange={choose} accept=".csv,text/csv,.xlsx,.xls">
            {(props) => <Button {...props} leftSection={<IconUpload size={18} aria-hidden />}>Choose CSV file</Button>}
          </FileButton>
          {file && <Text size="sm">{file.name}</Text>}
        </Group>

        {result && (
          <Alert color="brand" icon={<IconCheck aria-hidden />} title="Products saved">
            {result.added} added, {result.changed} changed. <Anchor component={Link} to="/admin/products">See products</Anchor>
          </Alert>
        )}
        {file?.error && <Alert color="red" title="Can't read this file">{file.error}</Alert>}

        {products.length > 0 && (
          <Paper withBorder p="lg">
            <Group justify="space-between" mb="sm">
              <div>
                <Title order={2} size="h5">Preview</Title>
                <Text size="sm" c="gray.7">{added} new, {products.length - added} to change{products.length > PREVIEW ? `. Showing the first ${PREVIEW} of ${products.length}` : ''}.</Text>
              </div>
              <Button onClick={upload.submit} loading={upload.busy} disabled={withProblems.length > 0}>Save {products.length} {products.length === 1 ? 'product' : 'products'}</Button>
            </Group>
            {withProblems.length > 0 && (
              <Alert color="red" mb="sm" title={`Fix ${withProblems.length} ${withProblems.length === 1 ? 'row' : 'rows'} in the file, then choose it again`}>
                <List size="sm" spacing={2}>
                  {withProblems.slice(0, 20).map((p) => <List.Item key={products.indexOf(p)}>Row {products.indexOf(p) + 2}: {p.problems.join('; ')}</List.Item>)}
                </List>
              </Alert>
            )}
            {(fromServer.length > 0 || (upload.error && !fromServer.length)) && (
              <Alert color="red" mb="sm" title="Nothing was saved. Fix the file, then choose it again">
                {fromServer.length ? <List size="sm" spacing={2}>{fromServer.slice(0, 20).map((m) => <List.Item key={m}>{m}</List.Item>)}</List> : upload.error.message}
              </Alert>
            )}
            <Table.ScrollContainer minWidth={640}>
              <Table verticalSpacing={6} fz="sm">
                <Table.Thead><Table.Tr><Table.Th>Row</Table.Th><Table.Th></Table.Th><Table.Th>Name</Table.Th><Table.Th>Category</Table.Th><Table.Th ta="right">Price</Table.Th><Table.Th ta="right">Stock</Table.Th><Table.Th>In shop</Table.Th></Table.Tr></Table.Thead>
                <Table.Tbody>
                  {products.slice(0, PREVIEW).map(({ row, problems }, i) => (
                    <Table.Tr key={i} bg={problems.length ? 'red.0' : undefined}>
                      <Table.Td className="number">{i + 2}</Table.Td>
                      <Table.Td>{row.id == null ? <Badge bg="brand.1" c="brand.8">New</Badge> : <Badge bg="gray.2" c="gray.8">ID {row.id}</Badge>}</Table.Td>
                      <Table.Td>{row.name || <Text span c="red.8" size="sm">Empty</Text>}</Table.Td>
                      <Table.Td>{row.category}</Table.Td>
                      <Table.Td ta="right" className="number">{row.price != null && money(row.price)}</Table.Td>
                      <Table.Td ta="right" className="number">{row.stock}</Table.Td>
                      <Table.Td>{row.active ? 'Yes' : 'No'}</Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
          </Paper>
        )}
      </Stack>
    </>
  )
}
