import { useState } from 'react'
import { ActionIcon, Modal, UnstyledButton } from '@mantine/core'
import { t } from './i18n.js'
import { IconChevronLeft, IconChevronRight, IconZoomIn } from '@tabler/icons-react'
import { Photo } from './ui.jsx'

/**
 * A product's photos: a big one that magnifies where the mouse points, thumbnails to switch,
 * and a full-screen view (tap the photo) where a tap zooms in and dragging moves around.
 */
export default function Gallery({ product, children }) {
  const photos = [product.imageUrl, ...(product.images ?? [])].filter(Boolean)
  const [shown, setShown] = useState(0)
  const [zoom, setZoom] = useState(null) // where the mouse points, in %, while magnifying
  const [full, setFull] = useState(false)
  const current = photos[Math.min(shown, photos.length - 1)]

  if (!photos.length) return <div className="product-photo"><Photo product={product} />{children}</div>

  return (
    <div>
      <div className="product-photo">
        <UnstyledButton
          className="gallery-main"
          aria-label={t('See photo {n} of {count} of {name} full size', { n: shown + 1, count: photos.length, name: product.name })}
          onClick={() => setFull(true)}
          onMouseMove={(e) => {
            const box = e.currentTarget.getBoundingClientRect()
            setZoom({ x: ((e.clientX - box.left) / box.width) * 100, y: ((e.clientY - box.top) / box.height) * 100 })
          }}
          onMouseLeave={() => setZoom(null)}
        >
          <img
            src={current}
            alt=""
            style={zoom ? { transform: 'scale(2)', transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
          />
          <span className="gallery-hint" aria-hidden><IconZoomIn size={16} /> {t(zoom ? 'Click for full size' : 'Point to zoom')}</span>
        </UnstyledButton>
        {children}
      </div>
      {photos.length > 1 && (
        <div className="gallery-thumbs" role="group" aria-label={t('Photos')}>
          {photos.map((url, i) => (
            <UnstyledButton
              key={url + i}
              className="gallery-thumb"
              aria-label={t('Photo {n} of {count}', { n: i + 1, count: photos.length })}
              aria-current={i === shown}
              onClick={() => setShown(i)}
            >
              <img src={url} alt="" loading="lazy" />
            </UnstyledButton>
          ))}
        </div>
      )}
      <FullView opened={full} onClose={() => setFull(false)} photos={photos} index={shown} setIndex={setShown} name={product.name} />
    </div>
  )
}

function FullView({ opened, onClose, photos, index, setIndex, name }) {
  const [zoomed, setZoomed] = useState(false)
  const go = (step) => {
    setZoomed(false)
    setIndex((index + step + photos.length) % photos.length)
  }
  return (
    <Modal
      opened={opened}
      onClose={() => {
        setZoomed(false)
        onClose()
      }}
      fullScreen
      title={`${name}, ${t('Photo {n} of {count}', { n: index + 1, count: photos.length })}`}
      classNames={{ body: 'gallery-full-body' }}
    >
      <div
        className={zoomed ? 'gallery-full zoomed' : 'gallery-full'}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') go(1)
          if (e.key === 'ArrowLeft') go(-1)
        }}
      >
        <UnstyledButton className="gallery-full-photo" aria-label={t(zoomed ? 'Zoom out' : 'Zoom in')} onClick={() => setZoomed(!zoomed)}>
          <img src={photos[index]} alt="" />
        </UnstyledButton>
        {photos.length > 1 && (
          <>
            <ActionIcon className="gallery-prev" size={48} radius="xl" variant="default" aria-label={t('Previous photo')} onClick={() => go(-1)}><IconChevronLeft aria-hidden /></ActionIcon>
            <ActionIcon className="gallery-next" size={48} radius="xl" variant="default" aria-label={t('Next photo')} onClick={() => go(1)}><IconChevronRight aria-hidden /></ActionIcon>
          </>
        )}
      </div>
    </Modal>
  )
}
