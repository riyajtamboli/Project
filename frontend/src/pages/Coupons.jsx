import { Badge, Paper, SimpleGrid, Text } from '@mantine/core'
import { IconTicket } from '@tabler/icons-react'
import { useApi } from '../api.js'
import { useShop } from '../shop.jsx'
import { Empty, ErrorNote, formatDay, Loading, PageTitle, useTitle } from '../ui.jsx'

export default function Coupons() {
  const { money } = useShop()
  const { data: coupons, error, reload } = useApi('/coupons')
  useTitle('Coupons')

  return (
    <>
      <PageTitle>Coupons</PageTitle>
      <ErrorNote error={error} retry={reload} />
      {!coupons && !error && <Loading what="coupons" rows={2} height={150} />}
      {coupons?.length === 0 && <Empty icon={IconTicket} title="There are no coupons right now" />}
      {coupons?.length > 0 && (
        <>
          <Text mb="md">Choose one of these at checkout.</Text>
          <SimpleGrid component="ul" className="plain" cols={{ base: 1, xs: 2, lg: 3 }}>
            {coupons.map((c) => (
              <Paper component="li" key={c.id} withBorder p="lg">
                <Text fz={28} fw={750} lh={1.2} c="brand.8">{c.percentOff}% off</Text>
                <Badge bg="label.1" c="black" my="sm">{c.code}</Badge>
                <Text size="sm" c="gray.7">{c.minimumOrder > 0 ? `On orders of ${money(c.minimumOrder)} or more` : 'On any order'}</Text>
                {c.lastDay && <Text size="sm" c="gray.7">Until {formatDay(c.lastDay)}</Text>}
              </Paper>
            ))}
          </SimpleGrid>
        </>
      )}
    </>
  )
}
