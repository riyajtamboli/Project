import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Anchor, Button, Group, Text, Title } from '@mantine/core'
import { sayAdded } from './ProductCard.jsx'
import { MAX_QUANTITY, useShop } from './shop.jsx'
import { Photo } from './ui.jsx'

const MUG = '/samples/mug.svg'

/** The banner on the front page: one product. The mug is shown in 3D; any other product by its photo. */
export default function Hero({ products }) {
  const { cart, setQuantity, money } = useShop()
  const forSale = products.filter((p) => p.imageUrl && p.stock > 0)
  const product = forSale.find((p) => p.imageUrl === MUG) ?? forSale[0]
  if (!product) return null

  const inCart = cart[product.id] ?? 0
  return (
    <section className="hero" aria-label="Featured product">
      <div className="hero-text">
        <Title order={1}>{product.name}</Title>
        {product.description && <Text size="lg" mt="sm" lineClamp={3}>{product.description}</Text>}
        <Text fz={28} fw={750} mt="md" className="number">{money(product.price)}</Text>
        <Group mt="md" gap="lg">
          <Button
            disabled={inCart >= Math.min(product.stock, MAX_QUANTITY)}
            onClick={() => {
              setQuantity(product.id, inCart + 1)
              sayAdded(product)
            }}
          >
            Add to cart
          </Button>
          <Anchor component={Link} to={`/product/${product.id}`} fw={600}>See details</Anchor>
        </Group>
      </div>
      <div className="hero-product">
        {product.imageUrl === MUG ? <Mug product={product} /> : <Photo product={product} />}
      </div>
    </section>
  )
}

/** Shows the picture at once, then swaps in the 3D mug when it has loaded. The picture stays if 3D can't run. */
function Mug({ product }) {
  const canvas = useRef(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (navigator.connection?.saveData) return
    let gone = false
    let cleanUp
    const load = async () => {
      try {
        const { showMug } = await import('./mugScene.js')
        if (!gone) cleanUp = showMug(canvas.current, { onReady: () => !gone && setReady(true), onLost: () => setReady(false) })
      } catch {
        // No 3D on this device, or the download failed.
      }
    }
    // Let the page finish first. Safari has no requestIdleCallback.
    const timer = setTimeout(load, 200)
    return () => {
      gone = true
      clearTimeout(timer)
      cleanUp?.()
    }
  }, [])

  return (
    <>
      <div className="hero-picture" data-hidden={ready || undefined}><Photo product={product} /></div>
      <canvas ref={canvas} data-ready={ready || undefined} aria-hidden="true" />
    </>
  )
}
