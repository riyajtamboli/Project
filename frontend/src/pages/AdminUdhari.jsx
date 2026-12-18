import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ActionIcon, Anchor, Badge, Button, Group, Paper, SegmentedControl, SimpleGrid, Stack, Table, Text, TextInput, Title, VisuallyHidden } from '@mantine/core'
import { IconArrowLeft, IconBook, IconBrandWhatsapp, IconDownload, IconPencil, IconPhone, IconPlus, IconSearch, IconTrash } from '@tabler/icons-react'
import { api, useApi } from '../api.js'
import { downloadUdhariBook, downloadUdhariStatement } from '../pdf.js'
import { useShop } from '../shop.jsx'
import { SHOP_PHONE } from '../shopDetails.js'
import { Empty, ErrorNote, Loading, PageTitle, confirmFirst, formatDay, useSubmit, useTitle } from '../ui.jsx'

const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) // yyyy-mm-dd
const pretty = (phone) => (phone ? `${phone.slice(0, 5)} ${phone.slice(5)}` : '')

/** The reminder the owner sends from their own WhatsApp, in the customer's language. */
const REMINDERS = {
  en: (name, shop, amount, phone) => `Namaste ${name}, this is ${shop}. Your udhari (credit) balance is ${amount}. Please pay when you can.${phone ? ` For any question, call ${phone}.` : ''} Thank you!`,
  hi: (name, shop, amount, phone) => `नमस्ते ${name}, ${shop} से। आपकी उधारी बाकी ${amount} है। कृपया सुविधा अनुसार जमा करें।${phone ? ` कोई सवाल हो तो ${phone} पर कॉल करें।` : ''} धन्यवाद!`,
  mr: (name, shop, amount, phone) => `नमस्कार ${name}, ${shop} कडून. तुमची उधारी बाकी ${amount} आहे. कृपया सोयीनुसार भरावी.${phone ? ` काही प्रश्न असल्यास ${phone} वर कॉल करा.` : ''} धन्यवाद!`,
}

export function whatsappLink(person, shopName, money, lang = 'en') {
  const text = REMINDERS[lang](person.name, shopName, money(person.balance), SHOP_PHONE.split(',')[0]?.trim())
  return `https://wa.me/91${person.phone}?text=${encodeURIComponent(text)}`
}

function Balance({ value, fz }) {
  const { money } = useShop()
  const n = Number(value)
  if (n > 0) return <Text span fw={700} c="red.9" fz={fz} className="number">{money(n)}</Text>
  if (n < 0) return <Text span fw={600} c="green.9" fz={fz} className="number">{money(-n)} advance</Text>
  return <Badge color="green" variant="light" size={fz ? 'xl' : 'md'}>Settled</Badge>
}

/** Asks first; warns plainly when the person still owes, because their debt goes too. */
function confirmRemove(person, money, onConfirm) {
  const n = Number(person.balance)
  confirmFirst({
    title: `Delete ${person.name}?`,
    text: n > 0
      ? `${person.name} still owes ${money(n)}. Deleting removes them and this debt from the book for good. Download the PDF first if you want to keep a record.`
      : n < 0
        ? `${person.name} has paid ${money(-n)} in advance. Deleting removes them and that advance from the book for good.`
        : 'Their page and every entry go from the book. Download the PDF first if you want to keep a record.',
    yes: 'Delete',
    onConfirm,
  })
}

const removePerson = (person) => api(`/admin/udhari/${person.id}?evenIfOwing=${Number(person.balance) !== 0}`, { method: 'DELETE' })

/** Everyone in the credit book, those who owe the most first. */
export default function AdminUdhari() {
  const { money, config } = useShop()
  const navigate = useNavigate()
  const { data, error, reload } = useApi('/admin/udhari')
  const [q, setQ] = useState('')
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState(null)
  useTitle('Udhari book')
  const remove = useSubmit(async (person) => {
    await removePerson(person)
    reload()
  })

  const shown = useMemo(() => {
    const words = q.trim().toLowerCase()
    const digits = q.replace(/\D/g, '')
    return (data ?? []).filter((p) => !words || p.name.toLowerCase().includes(words) || (digits && p.phone?.includes(digits)))
  }, [data, q])
  const owing = (data ?? []).filter((p) => Number(p.balance) > 0)
  const due = owing.reduce((s, p) => s + Number(p.balance), 0)
  const download = useSubmit(() => downloadUdhariBook(data, config.name))

  return (
    <>
      <PageTitle action={
        <Group gap="xs">
          <Button variant="default" leftSection={<IconPlus size={18} aria-hidden />} onClick={() => { setEditing(null); setAdding(true) }}>Add person</Button>
          <Button leftSection={<IconDownload size={18} aria-hidden />} loading={download.busy} disabled={!data?.length} onClick={() => download.submit()}>Download PDF</Button>
        </Group>
      }>Udhari book</PageTitle>
      <ErrorNote error={download.error} />
      <ErrorNote error={error} retry={reload} />
      {!data && !error && <Loading what="udhari book" rows={4} height={48} />}
      {data && (
        <Stack>
          <SimpleGrid cols={2} spacing="sm">
            <Paper withBorder p="md">
              <Text size="sm" c="gray.7" fw={600}>To collect</Text>
              <Text fz={28} fw={700} c={due > 0 ? 'red.9' : undefined} className="number">{money(due)}</Text>
            </Paper>
            <Paper withBorder p="md">
              <Text size="sm" c="gray.7" fw={600}>People who owe</Text>
              <Text fz={28} fw={700} className="number">{owing.length}</Text>
              <Text size="sm" c="gray.7">of {data.length} in the book</Text>
            </Paper>
          </SimpleGrid>
          {editing && <PersonForm key={editing.id} person={editing} onDone={(book) => { setEditing(null); if (book) reload() }} />}
          <ErrorNote error={remove.error} />
          {adding && <PersonForm onDone={(book) => { setAdding(false); if (book) navigate(`/admin/udhari/${book.person.id}`) }} />}
          {data.length === 0 && !adding && (
            <Empty icon={IconBook} title="The udhari book is empty" action={<Button onClick={() => setAdding(true)}>Add the first person</Button>}>
              Write down who takes goods on credit at the counter, and what they pay back. The book adds it all up.
            </Empty>
          )}
          {data.length > 0 && (
            <>
              <TextInput maw={420} label="Find a person" placeholder="Name or mobile number" leftSection={<IconSearch size={18} aria-hidden />} value={q} onChange={(e) => setQ(e.target.value)} />
              <Paper withBorder className="stack-table">
                <Table.ScrollContainer minWidth={640}>
                  <Table verticalSpacing="sm" horizontalSpacing="lg" highlightOnHover>
                    <Table.Thead>
                      <Table.Tr><Table.Th>Person</Table.Th><Table.Th ta="right">Owes</Table.Th><Table.Th>Last entry</Table.Th><Table.Th><VisuallyHidden>Actions</VisuallyHidden></Table.Th></Table.Tr>
                    </Table.Thead>
                    <Table.Tbody>
                      {shown.map((p) => (
                        <Table.Tr key={p.id}>
                          <Table.Td className="stack-full">
                            <Anchor component={Link} to={`/admin/udhari/${p.id}`} c="black" fw={600}>{p.name}</Anchor>
                            <Text size="sm" c="gray.7">{[pretty(p.phone), p.note].filter(Boolean).join(' · ')}</Text>
                          </Table.Td>
                          <Table.Td data-label="Owes" ta="right"><Balance value={p.balance} /></Table.Td>
                          <Table.Td data-label="Last entry">{p.lastDay ? formatDay(p.lastDay) : <Text span c="gray.7">Nothing yet</Text>}</Table.Td>
                          <Table.Td className="stack-full stack-actions">
                            <Group gap={6} justify="flex-end" wrap="nowrap">
                              {p.phone && Number(p.balance) > 0 && (
                                <ActionIcon component="a" href={whatsappLink(p, config.name, money)} target="_blank" rel="noopener noreferrer"
                                  variant="light" color="green" size="lg" aria-label={`Remind ${p.name} on WhatsApp`} title="Remind on WhatsApp">
                                  <IconBrandWhatsapp size={20} aria-hidden />
                                </ActionIcon>
                              )}
                              <ActionIcon variant="light" color="gray" size="lg" aria-label={`Edit ${p.name}`} title="Edit"
                                onClick={() => { setAdding(false); setEditing(p); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>
                                <IconPencil size={19} aria-hidden />
                              </ActionIcon>
                              <ActionIcon variant="light" color="red" size="lg" aria-label={`Delete ${p.name}`} title="Delete" disabled={remove.busy}
                                onClick={() => confirmRemove(p, money, () => remove.submit(p))}>
                                <IconTrash size={19} aria-hidden />
                              </ActionIcon>
                            </Group>
                          </Table.Td>
                        </Table.Tr>
                      ))}
                    </Table.Tbody>
                  </Table>
                </Table.ScrollContainer>
              </Paper>
              {shown.length === 0 && <Text c="gray.7">Nobody matches. Try part of the name or number.</Text>}
            </>
          )}
        </Stack>
      )}
    </>
  )
}

/** Name, mobile number and a note, for a new person or to change one. */
function PersonForm({ person, onDone }) {
  const [form, setForm] = useState({ name: person?.name ?? '', phone: person?.phone ?? '', note: person?.note ?? '' })
  const save = useSubmit(async (e) => {
    e?.preventDefault?.()
    const book = person
      ? await api(`/admin/udhari/${person.id}`, { method: 'PUT', body: form })
      : await api('/admin/udhari', { method: 'POST', body: form })
    onDone(book)
  })
  return (
    <Paper withBorder p="lg" component="form" onSubmit={save.submit}>
      <Title order={2} size="h5" mb="sm">{person ? 'Change details' : 'Add a person'}</Title>
      <SimpleGrid cols={{ base: 1, sm: 3 }}>
        <TextInput label="Name" required maxLength={100} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} data-autofocus />
        <TextInput label="Mobile number" description="For calls and WhatsApp reminders" inputMode="tel" maxLength={20} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        <TextInput label="Note" description="Optional, e.g. where they live" maxLength={200} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
      </SimpleGrid>
      <ErrorNote error={save.error} />
      <Group mt="md">
        <Button type="submit" loading={save.busy}>{person ? 'Save' : 'Add'}</Button>
        <Button variant="default" onClick={() => onDone(null)}>Cancel</Button>
      </Group>
    </Paper>
  )
}

/** One person's page in the credit book: what they owe, every line, and buttons to write a new one. */
export function AdminUdhariPerson() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { money, config } = useShop()
  const { data, error, reload, setData } = useApi(`/admin/udhari/${id}`)
  const [editing, setEditing] = useState(false)
  const [lang, setLang] = useState('en')
  useTitle(data?.person.name ?? 'Udhari book')

  const download = useSubmit(() => downloadUdhariStatement(data, config.name))
  const erase = useSubmit(async (entry) => {
    const book = await api(`/admin/udhari/${id}/entries/${entry.id}`, { method: 'DELETE' })
    setData(() => book)
  })
  const remove = useSubmit(async () => {
    await removePerson(data.person)
    navigate('/admin/udhari')
  })

  if (error) return <ErrorNote error={error} retry={reload} />
  if (!data) return <Loading what="udhari book" rows={3} />
  const { person, entries } = data
  const owes = Number(person.balance) > 0

  return (
    <>
      <Anchor component={Link} to="/admin/udhari" size="sm" mb="sm" display="inline-flex" style={{ alignItems: 'center', gap: 4 }}>
        <IconArrowLeft size={16} aria-hidden /> Udhari book
      </Anchor>
      <PageTitle action={
        <Group gap="xs">
          <Button variant="default" leftSection={<IconPencil size={18} aria-hidden />} onClick={() => setEditing(true)}>Change details</Button>
          <Button leftSection={<IconDownload size={18} aria-hidden />} loading={download.busy} onClick={() => download.submit()}>Download PDF</Button>
        </Group>
      }>{person.name}</PageTitle>
      <ErrorNote error={download.error} />
      <Stack>
        {editing && <PersonForm person={person} onDone={(book) => { setEditing(false); if (book) setData(() => book) }} />}
        <SimpleGrid cols={{ base: 1, md: 2 }} spacing="sm">
          <Paper withBorder p="lg">
            <Text size="sm" c="gray.7" fw={600}>{Number(person.balance) < 0 ? 'Paid in advance' : 'Owes now'}</Text>
            <Text component="div" lh={1.2} mt={4}><Balance value={person.balance} fz={34} /></Text>
            {person.phone && (
              <Group gap="xs" mt="xs">
                <IconPhone size={16} aria-hidden />
                <Anchor href={`tel:+91${person.phone}`}>{pretty(person.phone)}</Anchor>
              </Group>
            )}
            {person.note && <Text size="sm" c="gray.7" mt={4}>{person.note}</Text>}
            {person.phone && owes && (
              <Stack gap="xs" mt="md">
                <SegmentedControl size="xs" value={lang} onChange={setLang} aria-label="Reminder language"
                  data={[{ value: 'en', label: 'English' }, { value: 'hi', label: 'हिंदी' }, { value: 'mr', label: 'मराठी' }]} />
                <Button component="a" href={whatsappLink(person, config.name, money, lang)} target="_blank" rel="noopener noreferrer"
                  color="green.8" leftSection={<IconBrandWhatsapp size={20} aria-hidden />}>
                  Remind on WhatsApp
                </Button>
                <Text size="xs" c="gray.7">Opens WhatsApp with the message ready. You check it and press send.</Text>
              </Stack>
            )}
            {!person.phone && owes && <Text size="sm" c="gray.7" mt="md">Add a mobile number to send a WhatsApp reminder.</Text>}
          </Paper>
          <NewEntry id={id} onSaved={(book) => setData(() => book)} />
        </SimpleGrid>

        <Paper withBorder className="stack-table stack-3">
          <Title order={2} size="h5" p="md" pb={0}>Every entry</Title>
          {entries.length === 0
            ? <Text p="md" c="gray.7">Nothing written yet. Use the form above when you give goods on credit or get paid.</Text>
            : (
              <Table.ScrollContainer minWidth={560}>
                <Table verticalSpacing="sm" horizontalSpacing="md">
                  <Table.Thead>
                    <Table.Tr><Table.Th>Day</Table.Th><Table.Th>What</Table.Th><Table.Th ta="right">Amount</Table.Th><Table.Th ta="right">Owes after</Table.Th><Table.Th /></Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {entries.map((e) => (
                      <Table.Tr key={e.id}>
                        <Table.Td data-label="Day">{formatDay(e.day)}</Table.Td>
                        <Table.Td className="stack-full stack-first">
                          <Text size="sm" fw={600} c={e.gave ? 'red.9' : 'green.9'}>{e.gave ? 'Gave on credit' : 'Got payment'}</Text>
                          {e.note && <Text size="sm" c="gray.7">{e.note}</Text>}
                        </Table.Td>
                        <Table.Td data-label="Amount" ta="right" className="number" fw={600}>{e.gave ? '+' : '−'} {money(e.amount)}</Table.Td>
                        <Table.Td data-label="Owes after" ta="right" className="number">{money(e.balanceAfter)}</Table.Td>
                        <Table.Td ta="right" className="stack-erase">
                          <ActionIcon variant="subtle" color="gray" aria-label="Erase this entry" disabled={erase.busy}
                            onClick={() => confirmFirst({
                              title: 'Erase this entry?',
                              text: `${e.gave ? 'Gave on credit' : 'Got payment'}, ${money(e.amount)} on ${formatDay(e.day)}. Only erase an entry written by mistake.`,
                              yes: 'Erase',
                              onConfirm: () => erase.submit(e),
                            })}>
                            <IconTrash size={18} aria-hidden />
                          </ActionIcon>
                        </Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              </Table.ScrollContainer>
            )}
          <ErrorNote error={erase.error} />
        </Paper>

        <Group>
          <Button variant="subtle" color="red.8" leftSection={<IconTrash size={18} aria-hidden />} loading={remove.busy}
            onClick={() => confirmRemove(person, money, () => remove.submit())}>
            Delete {person.name}
          </Button>
          <ErrorNote error={remove.error} />
        </Group>
      </Stack>
    </>
  )
}

/** Write down goods given on credit, or money received. */
function NewEntry({ id, onSaved }) {
  const [form, setForm] = useState({ amount: '', note: '', day: today() })
  const save = useSubmit(async (gave) => {
    const book = await api(`/admin/udhari/${id}/entries`, { method: 'POST', body: { gave, amount: form.amount, note: form.note, day: form.day } })
    setForm({ amount: '', note: '', day: today() })
    onSaved(book)
  })
  const ready = Number(form.amount) > 0
  return (
    <Paper withBorder p="lg" component="form" onSubmit={(e) => e.preventDefault()}>
      <Title order={2} size="h5" mb="sm">Write an entry</Title>
      <Stack gap="sm">
        <SimpleGrid cols={2}>
          <TextInput label="Amount (₹)" required inputMode="decimal" value={form.amount}
            onChange={(e) => setForm({ ...form, amount: e.target.value.replace(/[^\d.]/g, '') })} />
          <TextInput label="Day" type="date" required max={today()} value={form.day} onChange={(e) => setForm({ ...form, day: e.target.value })} />
        </SimpleGrid>
        <TextInput label="What for" description="Optional, e.g. rice, oil and soap" maxLength={200} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
        <ErrorNote error={save.error} />
        <Group grow>
          <Button color="red.8" disabled={!ready} loading={save.busy} onClick={() => save.submit(true)}>Gave on credit</Button>
          <Button color="green.8" disabled={!ready} loading={save.busy} onClick={() => save.submit(false)}>Got payment</Button>
        </Group>
      </Stack>
    </Paper>
  )
}
