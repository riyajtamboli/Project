import { Link } from 'react-router-dom'
import { Button } from '@mantine/core'
import { Empty, useTitle } from '../ui.jsx'

/** For menu items that need online payment, which the shop doesn't have yet. */
export default function NotYet({ title, icon, children }) {
  useTitle(title)
  return (
    <Empty icon={icon} title={title} titleOrder={1} action={<Button component={Link} to="/">See all products</Button>}>
      {children}
    </Empty>
  )
}
