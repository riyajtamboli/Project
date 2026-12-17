import { useApi } from '../api.js'
import { useShop } from '../shop.jsx'
import { ErrorNote, formatDay, useTitle } from '../ui.jsx'

export default function Coupons() {
  const { money } = useShop()
  const { data: coupons, error, reload } = useApi('/coupons')
  useTitle('Coupons')

  return (
    <>
      <h1>Coupons</h1>
      <ErrorNote error={error} retry={reload} />
      {!coupons && !error && <p>Loading coupons…</p>}
      {coupons?.length === 0 && <p className="empty">There are no coupons right now.</p>}
      {coupons?.length > 0 && <p>Choose one of these at checkout.</p>}
      <ul className="boxes">
        {coupons?.map((c) => (
          <li key={c.id}>
            <p className="coupon-value">{c.percentOff}% off</p>
            <p>Code <strong>{c.code}</strong></p>
            <p className="muted">
              {c.minimumOrder > 0 ? `On orders of ${money(c.minimumOrder)} or more` : 'On any order'}
              {c.lastDay && <><br />Until {formatDay(c.lastDay)}</>}
            </p>
          </li>
        ))}
      </ul>
    </>
  )
}
