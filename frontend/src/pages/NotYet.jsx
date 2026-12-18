import { Link } from 'react-router-dom'
import { Button } from '@mantine/core'
import { Empty, useTitle } from '../ui.jsx'
import { t } from '../i18n.js'

/** For menu items that need online payment, which the shop doesn't have yet. */
export default function NotYet({ title, icon, children }) {
  useTitle(title)
  return (
    <Empty icon={icon} title={title} titleOrder={1} action={<Button component={Link} to="/">{t('See all products')}</Button>}>
      {children}
    </Empty>
  )
}
