import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Anchor, Badge, Group, Paper, Text } from '@mantine/core'
import { IconBell } from '@tabler/icons-react'
import { api, useApi } from '../api.js'
import { useShop } from '../shop.jsx'
import { Empty, ErrorNote, formatDate, Loading, PageTitle, useTitle } from '../ui.jsx'
import { t } from '../i18n.js'
import { PushSwitch } from '../PushSwitch.jsx'

export default function Notifications() {
  const { reloadUnread } = useShop()
  const { data: list, error, reload } = useApi('/me/notifications')
  useTitle('Notifications')

  // Once shown, they count as seen. They keep their "New" mark until the page is opened again.
  const hasNew = list?.some((n) => !n.seen)
  useEffect(() => {
    if (hasNew) api('/me/notifications/seen', { method: 'POST' }).then(reloadUnread, () => {})
  }, [hasNew, reloadUnread])

  return (
    <>
      <PageTitle>{t('Notifications')}</PageTitle>
      <div className="push-switch"><PushSwitch /></div>
      <ErrorNote error={error} retry={reload} />
      {!list && !error && <Loading what="notifications" height={56} />}
      {list?.length === 0 && <Empty icon={IconBell} title={t('Nothing yet')}>{t('Updates about your orders appear here.')}</Empty>}
      {list?.length > 0 && (
        <Paper withBorder component="ul" className="plain rows">
          {list.map((n) => (
            <Group component="li" key={n.id} px="lg" py="md" justify="space-between" gap="xs">
              <Group gap="sm">
                <Anchor component={Link} to={n.orderId ? `/orders/${n.orderId}` : `/product/${n.productId}`} fw={n.seen ? 400 : 650}>{n.message}</Anchor>
                {!n.seen && <Badge size="md" color="label.6" c="black">{t('New')}</Badge>}
              </Group>
              <Text size="sm" c="gray.7">{formatDate(n.createdAt)}</Text>
            </Group>
          ))}
        </Paper>
      )}
    </>
  )
}
