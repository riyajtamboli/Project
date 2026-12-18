import { useState } from 'react'
import { Button, Group, Paper, SimpleGrid, Stack, Title } from '@mantine/core'
import { IconMapPin, IconPlus } from '@tabler/icons-react'
import AddressFields, { AddressText, BLANK_ADDRESS } from '../AddressFields.jsx'
import { api, useApi } from '../api.js'
import { useShop } from '../shop.jsx'
import { confirmFirst, Empty, ErrorNote, Loading, PageTitle, useSubmit, useTitle } from '../ui.jsx'
import { t } from '../i18n.js'

export default function Addresses() {
  const { session } = useShop()
  const { data: saved, error, reload } = useApi('/me/addresses')
  const [editing, setEditing] = useState(null) // { id, address }; a new address has no id
  useTitle('Saved Addresses')

  const done = () => {
    setEditing(null)
    reload()
  }
  const add = (
    <Button leftSection={<IconPlus size={18} aria-hidden />} onClick={() => setEditing({ address: { ...BLANK_ADDRESS, fullName: session.name } })}>
      {t('Add address')}
    </Button>
  )

  return (
    <>
      <PageTitle action={!editing && saved?.length > 0 && add}>{t('Saved Addresses')}</PageTitle>
      <Stack>
        <ErrorNote error={error} retry={reload} />
        {editing && <AddressForm key={editing.id ?? 'new'} {...editing} onDone={done} onCancel={() => setEditing(null)} />}
        {!saved && !error && <Loading what="addresses" rows={2} height={160} />}
        {saved?.length === 0 && !editing && <Empty icon={IconMapPin} title={t('No saved addresses')} action={add}>{t('Add one to check out faster.')}</Empty>}
        {saved?.length > 0 && (
          <SimpleGrid component="ul" className="plain" cols={{ base: 1, sm: 2 }}>
            {saved.map((s) => <SavedAddress key={s.id} saved={s} onEdit={() => setEditing(s)} onDeleted={done} />)}
          </SimpleGrid>
        )}
      </Stack>
    </>
  )
}

function AddressForm({ id, address, onDone, onCancel }) {
  const [value, setValue] = useState(address)
  const { busy, error, submit } = useSubmit(async () => {
    await api(id ? `/me/addresses/${id}` : '/me/addresses', { method: id ? 'PUT' : 'POST', body: value })
    onDone()
  })
  return (
    <Paper withBorder p="lg">
      <Stack component="form" onSubmit={submit}>
        <Title order={2} size="h4">{t(id ? 'Edit address' : 'New address')}</Title>
        <AddressFields value={value} onChange={setValue} errors={error?.fields} />
        <ErrorNote error={error} />
        <Group>
          <Button type="submit" loading={busy}>{t('Save address')}</Button>
          <Button variant="default" onClick={onCancel}>{t('Cancel')}</Button>
        </Group>
      </Stack>
    </Paper>
  )
}

function SavedAddress({ saved, onEdit, onDeleted }) {
  const { address } = saved
  const { busy, error, submit } = useSubmit(async () => {
    await api(`/me/addresses/${saved.id}`, { method: 'DELETE' })
    onDeleted()
  })
  return (
    <Paper component="li" withBorder p="lg">
      <AddressText address={address} />
      <Group gap="xs" mt="md">
        <Button size="sm" variant="default" aria-label={t('Edit address {line}', { line: address.line })} onClick={onEdit}>{t('Edit')}</Button>
        <Button
          size="sm"
          variant="subtle"
          color="red"
          c="red.9"
          aria-label={t('Delete address {line}', { line: address.line })}
          loading={busy}
          onClick={() => confirmFirst({ title: t('Delete this address?'), text: address.line, yes: t('Delete address'), onConfirm: submit })}
        >
          {t('Delete')}
        </Button>
      </Group>
      <ErrorNote error={error} />
    </Paper>
  )
}
