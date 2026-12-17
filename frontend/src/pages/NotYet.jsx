import { Link } from 'react-router-dom'
import { useTitle } from '../ui.jsx'

/** For menu items that need online payment, which the shop doesn't have yet. */
export default function NotYet({ title, children }) {
  useTitle(title)
  return (
    <section>
      <h1>{title}</h1>
      <p>{children}</p>
      <Link className="button" to="/">See all products</Link>
    </section>
  )
}
