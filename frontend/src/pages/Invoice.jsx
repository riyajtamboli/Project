import { Link, useParams } from 'react-router-dom'
import { Anchor, Button, Group, Paper, SimpleGrid, Stack, Table, Text, Title } from '@mantine/core'
import { IconDownload, IconPrinter } from '@tabler/icons-react'
import { useApi } from '../api.js'
import { useShop } from '../shop.jsx'
import { downloadInvoice } from '../pdf.js'
import { ErrorNote, formatDay, Loading, useSubmit, useTitle } from '../ui.jsx'

const amount = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const rupees = (n) => (n == null ? '' : amount.format(n))

/** The GST invoice exactly as the server issued it, laid out to print or save as PDF from the browser. */
export default function Invoice() {
  const { id } = useParams()
  const { session } = useShop()
  const { data: invoice, error, reload } = useApi(`/orders/${id}/invoice`)
  useTitle(invoice ? `Invoice ${invoice.number}` : 'Invoice')
  const pdf = useSubmit(async () => {
    try {
      await downloadInvoice(invoice)
    } catch {
      throw new Error("The PDF couldn't be made. Check your connection and try again.")
    }
  })
  const back = session.role === 'ADMIN' ? '/admin' : `/orders/${id}`

  return (
    <Stack maw={960} mx="auto">
      <Group justify="space-between" className="no-print">
        <Anchor component={Link} to={back}>{session.role === 'ADMIN' ? 'Back to orders' : `Back to order ${id}`}</Anchor>
        {invoice && (
          <Group gap="sm">
            <Button variant="default" leftSection={<IconPrinter size={18} aria-hidden />} onClick={() => window.print()}>Print</Button>
            <Button leftSection={<IconDownload size={18} aria-hidden />} loading={pdf.busy} onClick={() => pdf.submit()}>Download PDF</Button>
          </Group>
        )}
      </Group>
      <ErrorNote error={error} retry={error?.status === 404 ? undefined : reload} />
      <ErrorNote error={pdf.error} />
      {!invoice && !error && <Loading what="invoice" rows={1} height={600} />}
      {invoice && <InvoiceSheet invoice={invoice} />}
    </Stack>
  )
}

function InvoiceSheet({ invoice: inv }) {
  const tax = inv.title === 'Tax invoice'
  const columns = [
    ['#'], ['Item'], ['HSN'], ['Qty', true], ['Price', true], ['Discount', true],
    ...(tax ? [['Taxable value', true], ['GST %', true]] : []),
    ...(tax && !inv.interState ? [['CGST', true], [inv.stateTax, true]] : []),
    ...(tax && inv.interState ? [['IGST', true]] : []),
    ['Amount', true],
  ]
  const t = inv.totals

  return (
    <Paper withBorder p={{ base: 'md', sm: 'xl' }} className="invoice">
      <Group justify="space-between" align="start" mb="lg">
        <div>
          <Title order={1} size="h2">{inv.title}</Title>
          <Text c="gray.7">Original for recipient</Text>
        </div>
        <dl className="invoice-facts">
          <dt>Number</dt><dd>{inv.number}</dd>
          <dt>Date</dt><dd>{formatDay(inv.date)}</dd>
          <dt>Order</dt><dd>{inv.orderId}</dd>
        </dl>
      </Group>

      <SimpleGrid cols={{ base: 1, sm: 2 }} mb="lg">
        <Party heading="Sold by" party={inv.seller} />
        <Party heading="Bill to and ship to" party={inv.buyer} />
      </SimpleGrid>
      <Text mb="md">
        <strong>Place of supply:</strong> {inv.buyer.state} ({inv.buyer.stateCode})
        {tax && <> · {inv.interState ? 'IGST, as the delivery is to another state' : `CGST and ${inv.stateTax}, as the delivery is within the state`}</>}
      </Text>

      <Table.ScrollContainer minWidth={tax ? 820 : 560}>
        <Table withTableBorder withColumnBorders fz="sm" className="invoice-table">
          <Table.Thead>
            <Table.Tr>{columns.map(([label, number]) => <Table.Th key={label} ta={number ? 'right' : undefined}>{label}</Table.Th>)}</Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {inv.lines.map((l, n) => (
              <Table.Tr key={n}>
                <Table.Td>{n + 1}</Table.Td>
                <Table.Td>{l.description}</Table.Td>
                <Table.Td>{l.hsnCode}</Table.Td>
                <Num>{l.quantity ?? ''}</Num>
                <Num>{rupees(l.unitPrice)}</Num>
                <Num>{Number(l.discount) ? rupees(l.discount) : ''}</Num>
                {tax && <Num>{rupees(l.taxableValue)}</Num>}
                {tax && <Num>{l.gstRate}</Num>}
                {tax && !inv.interState && <Num>{rupees(l.cgst)}</Num>}
                {tax && !inv.interState && <Num>{rupees(l.sgst)}</Num>}
                {tax && inv.interState && <Num>{rupees(l.igst)}</Num>}
                <Num>{rupees(l.amount)}</Num>
              </Table.Tr>
            ))}
          </Table.Tbody>
          <Table.Tfoot>
            <Table.Tr fw={700}>
              <Table.Td colSpan={5}>Total</Table.Td>
              <Num>{Number(t.discount) ? rupees(t.discount) : ''}</Num>
              {tax && <Num>{rupees(t.taxableValue)}</Num>}
              {tax && <Table.Td />}
              {tax && !inv.interState && <Num>{rupees(t.cgst)}</Num>}
              {tax && !inv.interState && <Num>{rupees(t.sgst)}</Num>}
              {tax && inv.interState && <Num>{rupees(t.igst)}</Num>}
              <Num>₹{rupees(t.total)}</Num>
            </Table.Tr>
          </Table.Tfoot>
        </Table>
      </Table.ScrollContainer>

      <Group justify="space-between" align="end" mt="lg" gap="xl">
        <Stack gap={4} maw="32rem">
          {inv.note && <Text fw={600}>{inv.note}</Text>}
          <Text size="sm" c="gray.7">Prices include GST. {inv.paidOnline ? `Paid online${inv.paidWith ? ` by ${inv.paidWith}` : ''}.` : 'Paid in cash on delivery.'}</Text>
          <Text size="sm" c="gray.7">This invoice is generated by computer.</Text>
        </Stack>
        <Text ta="right">For {inv.seller.name}<br /><br /><Text span size="sm" c="gray.7">Authorised signatory</Text></Text>
      </Group>
    </Paper>
  )
}

function Party({ heading, party }) {
  return (
    <div>
      <Text size="sm" c="gray.7" fw={600} tt="uppercase">{heading}</Text>
      <Text fw={700}>{party.name}</Text>
      <Text style={{ whiteSpace: 'pre-line' }}>{party.address}</Text>
      <Text>State: {party.state} ({party.stateCode})</Text>
      {party.gstin && <Text>GSTIN: <strong>{party.gstin}</strong></Text>}
    </div>
  )
}

const Num = ({ children }) => <Table.Td ta="right" className="number">{children}</Table.Td>
