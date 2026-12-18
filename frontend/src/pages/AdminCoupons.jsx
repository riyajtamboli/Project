import { useState } from 'react'
import { Badge, Button, Checkbox, Paper, Stack, Table, TextInput, Title, VisuallyHidden } from '@mantine/core'
import { IconTicket } from '@tabler/icons-react'
import { api, useApi } from '../api.js'
import { useShop } from '../shop.jsx'
import { Empty, ErrorNote, formatDay, Loading, PageTitle, useSubmit, useTitle } from '../ui.jsx'

const BLANK = { code: '', percentOff: '', minimumOrder: '0', lastDay: '', firstOrderOnly: false }

export default function AdminCoupons() {
  const { data: coupons, error: loadError, reload } = useApi('/admin/coupons')
  const [form, setForm] = useState(BLANK)
  useTitle('Manage coupons')

  const { busy, error, submit } = useSubmit(async () => {
    await api('/admin/coupons', { method: 'POST', body: { ...form, lastDay: form.lastDay || null } })
    setForm(BLANK)
    reload()
  })

  const field = (name, label, props) => (
    <TextInput label={label} value={form[name]} onChange={(e) => setForm({ ...form, [name]: e.target.value })} error={error?.fields?.[name]} {...props} />
  )

  return (
    <>
      <PageTitle>Coupons</PageTitle>
      <div className="split">
        <section>
          <ErrorNote error={loadError} retry={reload} />
          {!coupons && !loadError && <Loading what="coupons" />}
          {coupons?.length === 0 && <Empty icon={IconTicket} title="No coupons yet">Customers see the ones you create here.</Empty>}
          {coupons?.length > 0 && (
            <Paper withBorder>
              <Table.ScrollContainer minWidth={560}>
                <Table verticalSpacing="sm">
                  <Table.Thead>
                    <Table.Tr><Table.Th>Code</Table.Th><Table.Th ta="right">Discount</Table.Th><Table.Th ta="right">Minimum order</Table.Th><Table.Th>Last day</Table.Th><Table.Th>Status</Table.Th><Table.Th><VisuallyHidden>Change</VisuallyHidden></Table.Th></Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>{coupons.map((c) => <CouponRow key={c.id} coupon={c} onChange={reload} />)}</Table.Tbody>
                </Table>
              </Table.ScrollContainer>
            </Paper>
          )}
        </section>
        <Paper withBorder p="lg">
          <Stack component="form" onSubmit={submit}>
            <Title order={2} size="h4">New coupon</Title>
            {field('code', 'Code', { required: true, pattern: '[A-Za-z0-9]{3,20}', title: '3 to 20 letters and numbers', description: 'For example SAVE10' })}
            {field('percentOff', 'Percent off', { required: true, type: 'number', min: 1, max: 90 })}
            {field('minimumOrder', 'Minimum order', { required: true, type: 'number', min: 0, step: '0.01' })}
            {field('lastDay', 'Last day (optional)', { type: 'date' })}
            <Checkbox
              label="Only for a customer's first order"
              description="A welcome offer: it works once per customer, on the first order they don't cancel."
              checked={form.firstOrderOnly}
              onChange={(e) => setForm({ ...form, firstOrderOnly: e.target.checked })}
            />
            <ErrorNote error={error} />
            <Button type="submit" loading={busy}>Create coupon</Button>
          </Stack>
        </Paper>
      </div>
    </>
  )
}

function CouponRow({ coupon: c, onChange }) {
  const { money } = useShop()
  const { busy, error, submit } = useSubmit(async () => {
    await api(`/admin/coupons/${c.id}/active`, { method: 'PUT', body: { active: !c.active } })
    onChange()
  })
  const isOn = c.active && c.usable
  return (
    <Table.Tr>
      <Table.Td fw={650}>{c.code}{c.firstOrderOnly && <Badge ml={6} size="sm" variant="light" color="label" c="label.9">First order</Badge>}</Table.Td>
      <Table.Td ta="right" className="number">{c.percentOff}%</Table.Td>
      <Table.Td ta="right" className="number">{money(c.minimumOrder)}</Table.Td>
      <Table.Td>{c.lastDay ? formatDay(c.lastDay) : 'No end'}</Table.Td>
      <Table.Td><Badge bg={isOn ? 'brand.1' : 'gray.2'} c={isOn ? 'brand.8' : 'gray.8'}>{!c.active ? 'Off' : c.usable ? 'On' : 'Ended'}</Badge></Table.Td>
      <Table.Td ta="right">
        <Button size="compact-sm" variant="default" aria-label={`Turn ${c.active ? 'off' : 'on'} ${c.code}`} loading={busy} onClick={submit}>Turn {c.active ? 'off' : 'on'}</Button>
        <ErrorNote error={error} />
      </Table.Td>
    </Table.Tr>
  )
}
