import { useEffect, useState } from 'react'
import { Badge, Button, Group, Paper, SegmentedControl, Stack, Switch, Text, TextInput, Title } from '@mantine/core'
import { api, useApi } from '../api.js'
import { BannerView, THEMES } from '../SaleBanner.jsx'
import { useShop } from '../shop.jsx'
import { ErrorNote, Loading, PageTitle, useSubmit, useTitle } from '../ui.jsx'

const EXAMPLES = [
  { theme: 'festival', title: 'Diwali offers are here', text: 'Diyas, sweets boxes and gift packs. Use code DIWALI10 for 10% off.', link: '/', linkLabel: 'Shop now' },
  { theme: 'school', title: 'Back to school', text: 'Notebooks, pens and bags for the new term.', link: '/?category=Stationery', linkLabel: 'See stationery' },
]

/** The banner across the top of the home page: words, colours, button and the days it shows. */
export default function AdminBanner() {
  const { data, error, reload, setData } = useApi('/admin/banner')
  const [form, setForm] = useState(null)
  const { reloadConfig } = useShop()
  useTitle('Home page banner')
  // Fill the form once; later saves and the switch update it themselves, so unsaved typing is never lost.
  useEffect(() => {
    if (data) setForm((f) => f ?? { ...data, firstDay: data.firstDay ?? '', lastDay: data.lastDay ?? '' })
  }, [data])

  const save = useSubmit(async () => {
    const saved = await api('/admin/banner', { method: 'PUT', body: { ...form, firstDay: form.firstDay || null, lastDay: form.lastDay || null } })
    setData(() => saved)
    setForm({ ...saved, firstDay: saved.firstDay ?? '', lastDay: saved.lastDay ?? '' })
    reloadConfig?.()
  })
  const onOff = useSubmit(async (active) => {
    const saved = await api('/admin/banner/active', { method: 'PUT', body: { active } })
    setData(() => saved)
    setForm((f) => ({ ...f, active: saved.active }))
    reloadConfig?.()
  })
  if (error) return <ErrorNote error={error} retry={reload} />
  if (!form) return <Loading what="banner" />

  const set = (name) => (e) => setForm({ ...form, [name]: e.target.value })
  const fieldError = (name) => save.error?.fields?.[name]

  return (
    <>
      <PageTitle>Home page banner</PageTitle>
      <Stack>
        <Paper withBorder p={0} style={{ overflow: 'hidden' }}>
          <Text size="xs" c="gray.7" p="xs" fw={600}>PREVIEW</Text>
          {form.title ? <BannerView banner={form} /> : <Text c="gray.7" px="md" pb="md">Write a title to see the banner.</Text>}
        </Paper>
        <Paper withBorder p="lg" className="banner-switch">
          <Group justify="space-between" wrap="nowrap" align="center">
            <Switch
              size="md"
              label={data.active ? 'Banner is on' : 'Banner is off'}
              description={!data.title ? 'Write a title and save the banner first.'
                : data.showingToday ? 'Showing on the home page now.'
                : data.active ? 'On, but not showing today: check the first and last day.' : 'Not showing on the home page.'}
              checked={data.active}
              disabled={onOff.busy || (!data.active && !data.title)}
              onChange={(e) => onOff.submit(e.currentTarget.checked)}
            />
            <Badge size="lg" variant="light" color={data.showingToday ? 'brand' : 'gray'} c={data.showingToday ? 'brand.8' : 'gray.8'}>
              {data.showingToday ? 'Live' : 'Hidden'}
            </Badge>
          </Group>
          <ErrorNote error={onOff.error} />
        </Paper>
        <div className="split">
          <Paper withBorder p="lg">
            <Stack component="form" onSubmit={save.submit}>
              <TextInput label="Title" value={form.title} onChange={set('title')} maxLength={80} error={fieldError('title')} />
              <TextInput label="More words (optional)" value={form.text} onChange={set('text')} maxLength={160} error={fieldError('text')} />
              <div>
                <Text size="sm" fw={500} mb={4}>Colours</Text>
                <SegmentedControl aria-label="Colours" value={form.theme} onChange={(theme) => setForm({ ...form, theme })}
                  data={Object.entries(THEMES).map(([value, t]) => ({ value, label: t.label }))} />
              </div>
              <Group grow align="start">
                <TextInput label="Button words (optional)" placeholder="Shop now" value={form.linkLabel} onChange={set('linkLabel')} maxLength={30} error={fieldError('linkLabel')} />
                <TextInput label="Button opens" placeholder="/?category=Stationery" value={form.link} onChange={set('link')} maxLength={200}
                  description="A page of this shop. Open the page and copy what comes after the shop's address." error={fieldError('link')} />
              </Group>
              <Group grow align="start">
                <TextInput type="date" label="First day (optional)" value={form.firstDay} onChange={set('firstDay')} />
                <TextInput type="date" label="Last day (optional)" value={form.lastDay} onChange={set('lastDay')} />
              </Group>
              <Text size="sm" c="gray.7">It shows only between the first and last day, if you set them. Turn it on or off with the switch at the top.</Text>
              <ErrorNote error={save.error?.fields && Object.keys(save.error.fields).length ? null : save.error} />
              <Button type="submit" loading={save.busy}>Save banner</Button>
            </Stack>
          </Paper>
          <Paper withBorder p="lg">
            <Title order={2} size="h5" mb="sm">Start from an example</Title>
            <Stack gap="xs">
              {EXAMPLES.map((ex) => (
                <Button key={ex.title} variant="default" onClick={() => setForm({ ...form, ...ex })} justify="start">{ex.title}</Button>
              ))}
            </Stack>
            <Text size="sm" c="gray.7" mt="sm">Examples only fill in the form; change the words, then save. If you mention a coupon, create it under Coupons too.</Text>
          </Paper>
        </div>
      </Stack>
    </>
  )
}
