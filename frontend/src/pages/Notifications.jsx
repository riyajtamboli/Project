import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { api, useApi } from '../api.js'
import { useShop } from '../shop.jsx'
import { ErrorNote, formatDate, useTitle } from '../ui.jsx'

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
      <h1>Notifications</h1>
      <ErrorNote error={error} retry={reload} />
      {!list && !error && <p>Loading notifications…</p>}
      {list?.length === 0 && <p className="empty">Nothing yet. Updates about your orders appear here.</p>}
      <ul className="notices">
        {list?.map((n) => (
          <li key={n.id}>
            <Link to={`/orders/${n.orderId}`}>{n.message}</Link>
            {!n.seen && <span className="count">New</span>}
            <span className="muted">{formatDate(n.createdAt)}</span>
          </li>
        ))}
      </ul>
    </>
  )
}
