import { Link } from 'react-router-dom'
import { Alert, Anchor, Paper, Stack, Table, Text, Title } from '@mantine/core'
import { useApi } from '../api.js'
import { useShop } from '../shop.jsx'
import { ErrorNote, Loading, PageTitle, formatDate, useTitle } from '../ui.jsx'
import { t } from '../i18n.js'

const REASONS = { EARNED: 'Earned', SPENT: 'Used', RETURNED: 'Given back (order cancelled)' }

/** The customer's loyalty points: what they have, how they earn them, and every change. */
export default function Points() {
  const { money, config } = useShop()
  const { data, error, reload } = useApi('/me/points')
  useTitle('My points')

  return (
    <>
      <PageTitle>{t('My points')}</PageTitle>
      <ErrorNote error={error} retry={reload} />
      {!data && !error && <Loading what="points" rows={1} height={140} />}
      {data && (
        <Stack>
          {!config.points && <Alert color="gray" variant="light">{t('Loyalty points are paused for now. You keep your points, but none are earned or used until they are back.')}</Alert>}
          <Paper withBorder p="lg">
            <Text c="gray.7">{t('You have')}</Text>
            <Text fz={40} fw={750} lh={1.1} className="number">{t(data.balance === 1 ? '{n} point' : '{n} points', { n: data.balance })}</Text>
            <Text>{t('Worth {amount} off your next order. Tick “Use my points” at checkout.', { amount: money(data.balance) })}</Text>
          </Paper>
          <Paper withBorder p="lg">
            <Title order={2} size="h4" mb="xs">{t('How points work')}</Title>
            <Stack gap={4}>
              <Text>{t('Earn ₹1 for every ₹100 you spend on items, once the order is delivered.')}</Text>
              <Text>{t('1 point takes ₹1 off. Points pay for items, not for delivery.')}</Text>
              <Text>{t('If you cancel an order, the points you used on it come back.')}</Text>
            </Stack>
          </Paper>
          {data.history.length > 0 && (
            <Paper withBorder>
              <Table.ScrollContainer minWidth={420}>
                <Table verticalSpacing="sm" horizontalSpacing="lg">
                  <Table.Thead><Table.Tr><Table.Th>{t('Date')}</Table.Th><Table.Th>{t('What')}</Table.Th><Table.Th ta="right">{t('Points')}</Table.Th></Table.Tr></Table.Thead>
                  <Table.Tbody>
                    {data.history.map((e, n) => (
                      <Table.Tr key={n}>
                        <Table.Td>{formatDate(e.at)}</Table.Td>
                        <Table.Td>
                          {t(REASONS[e.reason] ?? e.reason)}
                          {e.orderId && <> · <Anchor component={Link} to={`/orders/${e.orderId}`}>{t('Order {id}', { id: e.orderId })}</Anchor></>}
                        </Table.Td>
                        <Table.Td ta="right" className="number" fw={600} c={e.points > 0 ? 'brand.8' : undefined}>{e.points > 0 ? `+${e.points}` : `−${-e.points}`}</Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              </Table.ScrollContainer>
            </Paper>
          )}
        </Stack>
      )}
    </>
  )
}
