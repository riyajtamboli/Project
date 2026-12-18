import { useState } from 'react'
import { Alert, Button, Group, Paper, Stack, Table, Text, TextInput, Title, VisuallyHidden } from '@mantine/core'
import { IconMapPin } from '@tabler/icons-react'
import { api, useApi } from '../api.js'
import { daysText } from '../PincodeCheck.jsx'
import { confirmFirst, Empty, ErrorNote, Loading, PageTitle, useSubmit, useTitle } from '../ui.jsx'

const BLANK = { code: '', minDays: '1', maxDays: '3' }

/** The PIN codes the shop delivers to. While the list is empty, it delivers everywhere. */
export default function AdminDelivery() {
  const { data: areas, error: loadError, reload } = useApi('/admin/delivery-areas')
  const [form, setForm] = useState(BLANK)
  useTitle('Delivery areas')

  const { busy, error, submit } = useSubmit(async () => {
    await api('/admin/delivery-areas', { method: 'POST', body: { code: form.code.trim(), minDays: Number(form.minDays), maxDays: Number(form.maxDays) } })
    setForm({ ...BLANK, minDays: form.minDays, maxDays: form.maxDays })
    reload()
  })
  const field = (name, label, props) => (
    <TextInput label={label} value={form[name]} onChange={(e) => setForm({ ...form, [name]: e.target.value })} error={error?.fields?.[name]} {...props} />
  )

  return (
    <>
      <PageTitle>Delivery areas</PageTitle>
      <div className="split">
        <section>
          <ErrorNote error={loadError} retry={reload} />
          {!areas && !loadError && <Loading what="delivery areas" />}
          {areas?.length === 0 && (
            <Empty icon={IconMapPin} title="You deliver everywhere">
              Add the PIN codes you deliver to. Then customers can check their PIN code on a product, and orders to other places are refused.
            </Empty>
          )}
          {areas?.length > 0 && (
            <Stack>
              <Alert color="brand" variant="light">Orders are taken only for these PIN codes. Remove them all to deliver everywhere again.</Alert>
              <Paper withBorder>
                <Table verticalSpacing="sm">
                  <Table.Thead>
                    <Table.Tr><Table.Th>PIN code</Table.Th><Table.Th>Delivery time</Table.Th><Table.Th><VisuallyHidden>Remove</VisuallyHidden></Table.Th></Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>{areas.map((a) => <AreaRow key={a.id} area={a} onChange={reload} />)}</Table.Tbody>
                </Table>
              </Paper>
            </Stack>
          )}
        </section>
        <Paper withBorder p="lg">
          <Stack component="form" onSubmit={submit}>
            <Title order={2} size="h4">Add an area</Title>
            {field('code', 'PIN code', {
              required: true, inputMode: 'numeric', pattern: '[1-9][0-9]{0,5}', maxLength: 6, title: 'A PIN code or its first digits',
              description: 'A full PIN code like 411001, or its first digits: 411 covers every PIN code starting with 411.',
            })}
            <Group grow align="start">
              {field('minDays', 'Fewest days', { required: true, type: 'number', min: 0, max: 30 })}
              {field('maxDays', 'Most days', { required: true, type: 'number', min: 0, max: 30 })}
            </Group>
            <Text size="sm" c="gray.7">Customers see “usually {daysText(Number(form.minDays) || 0, Math.max(Number(form.maxDays) || 0, Number(form.minDays) || 0))}”.</Text>
            <ErrorNote error={error} />
            <Button type="submit" loading={busy}>Add area</Button>
          </Stack>
        </Paper>
      </div>
    </>
  )
}

function AreaRow({ area: a, onChange }) {
  const { busy, error, submit } = useSubmit(async () => {
    await api(`/admin/delivery-areas/${a.id}`, { method: 'DELETE' })
    onChange()
  })
  return (
    <Table.Tr>
      <Table.Td fw={650} className="number">{a.code.length < 6 ? `${a.code}…` : a.code}</Table.Td>
      <Table.Td>{daysText(a.minDays, a.maxDays).replace(/^in /, '')}</Table.Td>
      <Table.Td ta="right">
        <Button size="compact-sm" variant="default" aria-label={`Remove ${a.code}`} loading={busy}
          onClick={() => confirmFirst({ title: `Stop delivering to ${a.code}?`, text: 'Customers there can no longer order.', yes: 'Remove', onConfirm: submit })}>
          Remove
        </Button>
        <ErrorNote error={error} />
      </Table.Td>
    </Table.Tr>
  )
}
