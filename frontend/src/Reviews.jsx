import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Anchor, Badge, Button, Group, Paper, Progress, Rating, Select, Stack, Text, Textarea, Title } from '@mantine/core'
import { IconRosetteDiscountCheck } from '@tabler/icons-react'
import { api, useApi } from './api.js'
import { useShop } from './shop.jsx'
import { confirmFirst, ErrorNote, Pager, useSubmit } from './ui.jsx'
import { t } from './i18n.js'

export const STAR = '#a87c00' // the darker gold: stars stay visible on white (3:1 or more)

const SORTS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'highest', label: 'Highest rated' },
  { value: 'lowest', label: 'Lowest rated' },
]

/** Stars for a product, read-only, with words for screen readers. */
export function Stars({ value, count, size = 'sm' }) {
  if (!count) return null
  return (
    <Group gap={6} wrap="nowrap" aria-label={t(count === 1 ? 'Rated {value} out of 5, {n} review' : 'Rated {value} out of 5, {n} reviews', { value, n: count })} role="img">
      <Rating value={value} fractions={10} readOnly size={size} color={STAR} aria-hidden />
      <Text size={size} c="gray.8" className="number" aria-hidden>{value.toFixed(1)} ({count})</Text>
    </Group>
  )
}

/** What customers who received the product say, and a form for those who may write one. */
export default function Reviews({ product, onChange }) {
  const [page, setPage] = useState(0)
  const [sort, setSort] = useState('newest')
  const { data, error, reload } = useApi(`/products/${product.id}/reviews?page=${page}&sort=${sort}`)
  const { hash } = useLocation()
  const here = useRef(null)

  useEffect(() => {
    if (hash === '#reviews' && data) here.current?.scrollIntoView({ block: 'start' })
  }, [hash, data])

  const changed = () => {
    reload()
    onChange()
  }

  return (
    <section id="reviews" ref={here} aria-labelledby="reviews-title" style={{ scrollMarginTop: 90 }}>
      <Title order={2} size="h3" id="reviews-title" mb="md">{t('Reviews')}</Title>
      <div className="two-columns">
        <Stack>
          {data && <Summary data={data} />}
          <MyReview product={product} onChange={changed} />
        </Stack>
        <Stack>
          <ErrorNote error={error} retry={reload} />
          {data?.count === 0 && <Text c="gray.7">{t("No reviews yet. Customers can review a product once it's delivered to them.")}</Text>}
          {data?.count > 0 && (
            <>
              <Group justify="space-between">
                <Text c="gray.7" size="sm">{t('All reviews are from customers who received this product.')}</Text>
                <Select aria-label={t('Sort reviews')} data={SORTS.map((o) => ({ ...o, label: t(o.label) }))} value={sort} allowDeselect={false} w={170} size="sm"
                  onChange={(v) => { setSort(v); setPage(0) }} />
              </Group>
              <Stack component="ul" className="plain" gap="sm">
                {data.items.map((r) => <ReviewItem key={r.id} review={r} onChange={changed} />)}
              </Stack>
              <Pager page={page} totalPages={data.totalPages} onChange={setPage} />
            </>
          )}
        </Stack>
      </div>
    </section>
  )
}

function Summary({ data }) {
  if (!data.count) return null
  return (
    <Paper withBorder p="lg">
      <Group gap="lg" align="center" wrap="nowrap">
        <div>
          <Text fz={44} fw={750} lh={1} className="number">{data.average.toFixed(1)}</Text>
          <Text size="sm" c="gray.7">{t('out of 5')}</Text>
        </div>
        <div>
          <Rating value={data.average} fractions={10} readOnly color={STAR} aria-hidden />
          <Text size="sm" c="gray.8" mt={4}>{t(data.count === 1 ? '{n} review' : '{n} reviews', { n: data.count })}</Text>
        </div>
      </Group>
      <div className="review-bars" style={{ marginTop: 16 }}>
        {[5, 4, 3, 2, 1].map((n) => {
          const count = data.stars[n - 1]
          return [
            <Text key={`l${n}`} size="sm" className="number">{t('{n} star', { n })}</Text>,
            <Progress key={`b${n}`} value={(count / data.count) * 100} color={STAR} size="md" aria-label={t('{n} star: {count} of {total}', { n, count, total: data.count })} />,
            <Text key={`c${n}`} size="sm" c="gray.8" ta="right" className="number">{count}</Text>,
          ]
        })}
      </div>
    </Paper>
  )
}

function ReviewItem({ review: r, onChange }) {
  const { session } = useShop()
  const remove = useSubmit(async () => {
    await api(`/admin/reviews/${r.id}`, { method: 'DELETE' })
    onChange()
  })
  return (
    <Paper component="li" withBorder p="md">
      <Group justify="space-between" align="start" gap="xs">
        <div>
          <Group gap="xs">
            <Rating value={r.rating} readOnly size="sm" color={STAR} aria-label={t('{n} out of 5 stars', { n: r.rating })} />
            <Text fw={650} size="sm">{r.author}</Text>
          </Group>
          <Group gap={4} mt={2}>
            <IconRosetteDiscountCheck size={14} color="var(--mantine-color-brand-8)" aria-hidden />
            <Text size="xs" c="brand.8" fw={600}>{t('Bought it')}</Text>
            <Text size="xs" c="gray.7">· {new Date(r.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</Text>
          </Group>
        </div>
        {session?.role === 'ADMIN' && (
          <Button size="compact-sm" variant="subtle" color="red" c="red.9" loading={remove.busy}
            onClick={() => confirmFirst({ title: 'Remove this review?', text: 'Do this only if it is abusive or not about the product.', yes: 'Remove review', onConfirm: remove.submit })}>
            Remove
          </Button>
        )}
      </Group>
      {r.text && <Text mt="xs" style={{ whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>{r.text}</Text>}
      <ErrorNote error={remove.error} />
    </Paper>
  )
}

/** The signed-in customer's own review: write, change or delete it, once they've received the product. */
function MyReview({ product, onChange }) {
  const { session } = useShop()
  const { pathname } = useLocation()
  const { data, reload } = useApi(session && session.role !== 'ADMIN' ? `/me/reviews/${product.id}` : null)
  const [editing, setEditing] = useState(false)
  const [rating, setRating] = useState(0)
  const [text, setText] = useState('')

  const save = useSubmit(async () => {
    if (!rating) throw new Error(t('Choose 1 to 5 stars.'))
    await api(`/me/reviews/${product.id}`, { method: 'PUT', body: { rating, text } })
    setEditing(false)
    reload()
    onChange()
  })
  const remove = useSubmit(async () => {
    await api(`/me/reviews/${product.id}`, { method: 'DELETE' })
    setEditing(false)
    reload()
    onChange()
  })

  if (!session) {
    return <Text size="sm">{t('Bought this?')} <Anchor component={Link} to="/sign-in" state={{ from: `${pathname}#reviews` }}>{t('Sign in to review it.')}</Anchor></Text>
  }
  if (!data) return null
  if (!data.canReview && !data.review) {
    return <Text size="sm" c="gray.7">{t("You can review this once it's delivered to you.")}</Text>
  }

  const start = () => {
    setRating(data.review?.rating ?? 0)
    setText(data.review?.text ?? '')
    setEditing(true)
  }

  if (!editing) {
    return data.review ? (
      <Paper withBorder p="md">
        <Group justify="space-between">
          <Text fw={650}>{t('Your review')}</Text>
          <Badge variant="light" color="brand" c="brand.8">{t('Shown to everyone')}</Badge>
        </Group>
        <Rating value={data.review.rating} readOnly color={STAR} mt="xs" aria-label={t('You gave {n} out of 5 stars', { n: data.review.rating })} />
        {data.review.text && <Text mt="xs" style={{ whiteSpace: 'pre-line' }}>{data.review.text}</Text>}
        <Button mt="sm" size="sm" variant="default" onClick={start}>{t('Change your review')}</Button>
      </Paper>
    ) : (
      <Paper withBorder p="md" bg="brand.0">
        <Text fw={650}>{t('You bought this. How was it?')}</Text>
        <Button mt="sm" onClick={start}>{t('Write a review')}</Button>
      </Paper>
    )
  }

  return (
    <Paper withBorder p="md">
      <Stack component="form" onSubmit={save.submit} gap="sm">
        <Text fw={650} id="my-stars">{t('Your rating')}</Text>
        <Rating value={rating} onChange={setRating} size="lg" color={STAR} aria-labelledby="my-stars" />
        <Textarea label={t('Your review (optional)')} placeholder={t('What did you like or not like?')} autosize minRows={3} maxRows={8}
          maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} description={`${text.length} of 1000 characters`} />
        <Text size="xs" c="gray.7">{t('Shown with your first name and the first letter of your last name.')}</Text>
        <ErrorNote error={save.error ?? remove.error} />
        <Group>
          <Button type="submit" loading={save.busy}>{t(data.review ? 'Save changes' : 'Post review')}</Button>
          <Button variant="default" onClick={() => setEditing(false)}>{t('Back')}</Button>
          {data.review && (
            <Button variant="subtle" color="red" c="red.9" loading={remove.busy}
              onClick={() => confirmFirst({ title: t('Delete your review?'), text: t('You can write a new one later.'), yes: t('Delete review'), onConfirm: remove.submit })}>
              {t('Delete')}
            </Button>
          )}
        </Group>
      </Stack>
    </Paper>
  )
}
