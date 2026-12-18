import { Badge, Paper, SimpleGrid, Text } from '@mantine/core'
import { IconTicket } from '@tabler/icons-react'
import { useApi } from '../api.js'
import { useShop } from '../shop.jsx'
import { Empty, ErrorNote, formatDay, Loading, PageTitle, useTitle } from '../ui.jsx'
import { t } from '../i18n.js'

export default function Coupons() {
  const { money } = useShop()
  const { data: coupons, error, reload } = useApi('/coupons')
  useTitle('Coupons')

  return (
    <>
      <PageTitle>{t('Coupons')}</PageTitle>
      <ErrorNote error={error} retry={reload} />
      {!coupons && !error && <Loading what="coupons" rows={2} height={150} />}
      {coupons?.length === 0 && <Empty icon={IconTicket} title={t('There are no coupons right now')} />}
      {coupons?.length > 0 && (
        <>
          <Text mb="md">{t('Choose one of these at checkout.')}</Text>
          <SimpleGrid component="ul" className="plain" cols={{ base: 1, xs: 2, lg: 3 }}>
            {coupons.map((c) => (
              <Paper component="li" key={c.id} withBorder p="lg">
                <Text fz={28} fw={750} lh={1.2} c="brand.8">{c.percentOff}% off</Text>
                <Badge bg="label.1" c="black" my="sm">{c.code}</Badge>
                <Text size="sm" c="gray.7">{c.minimumOrder > 0 ? t('On orders of {amount} or more', { amount: money(c.minimumOrder) }) : t('On any order')}{c.firstOrderOnly ? `, ${t('your first order only')}` : ''}</Text>
                {c.lastDay && <Text size="sm" c="gray.7">Until {formatDay(c.lastDay)}</Text>}
              </Paper>
            ))}
          </SimpleGrid>
        </>
      )}
    </>
  )
}
