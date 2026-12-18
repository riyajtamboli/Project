import { Alert, Paper, SimpleGrid, Stack, Switch, Text, Title } from '@mantine/core'
import { api, useApi } from '../api.js'
import { useShop } from '../shop.jsx'
import { ErrorNote, Loading, PageTitle, useSubmit, useTitle } from '../ui.jsx'

/** Loyalty points on or off for the whole shop, and how many points customers hold. */
export default function AdminPoints() {
  const { money, reloadConfig } = useShop()
  const { data, error, reload, setData } = useApi('/admin/points')
  useTitle('Loyalty points')
  const change = useSubmit(async (on) => {
    const saved = await api('/admin/points', { method: 'PUT', body: { on } })
    setData(() => saved)
    reloadConfig?.()
  })

  if (error) return <ErrorNote error={error} retry={reload} />
  if (!data) return <Loading what="loyalty points" />

  return (
    <>
      <PageTitle>Loyalty points</PageTitle>
      <Stack>
        <Paper withBorder p="lg">
          <Switch
            size="md"
            label={data.on ? 'Loyalty points are on' : 'Loyalty points are off'}
            description={data.on
              ? 'Customers earn ₹1 for every ₹100 spent, once the order is delivered, and can use points at checkout.'
              : 'Nobody earns points and nobody can use them at checkout. Customers keep the points they have.'}
            checked={data.on}
            disabled={change.busy}
            onChange={(e) => change.submit(e.currentTarget.checked)}
          />
          <ErrorNote error={change.error} />
        </Paper>
        {!data.on && (
          <Alert color="gray" variant="light">
            Orders delivered while points are off earn none, even after you turn them back on. Points used on an order that is then cancelled still go back to the customer.
          </Alert>
        )}
        <SimpleGrid cols={{ base: 1, xs: 2 }}>
          <Paper withBorder p="md">
            <Text size="sm" c="gray.7" fw={600}>Points customers hold</Text>
            <Text fz={28} fw={700} className="number">{data.points}</Text>
            <Text size="sm" c="gray.7">Worth {money(data.points)} off future orders</Text>
          </Paper>
          <Paper withBorder p="md">
            <Text size="sm" c="gray.7" fw={600}>Customers with points</Text>
            <Text fz={28} fw={700} className="number">{data.customers}</Text>
          </Paper>
        </SimpleGrid>
        <Paper withBorder p="lg">
          <Title order={2} size="h5" mb="xs">How points work</Title>
          <Text size="sm">1 point = ₹1. Customers earn ₹1 for every full ₹100 they pay for items (after coupons and points), when you mark the order Delivered. Points pay for items, not delivery.</Text>
        </Paper>
      </Stack>
    </>
  )
}
