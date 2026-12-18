import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@mantine/core'
import { IconHeart } from '@tabler/icons-react'
import ProductCard from '../ProductCard.jsx'
import { useShop } from '../shop.jsx'
import { Empty, ErrorNote, Loading, PageTitle, useTitle } from '../ui.jsx'
import { t } from '../i18n.js'

export default function Wishlist() {
  const { wishlist, wishlistReady, wishlistError, reloadWishlist } = useShop()
  useTitle('Wishlist')
  useEffect(reloadWishlist, [reloadWishlist]) // show current prices and stock

  return (
    <>
      <PageTitle>{t('Wishlist')}</PageTitle>
      <ErrorNote error={wishlistError} retry={reloadWishlist} />
      {!wishlistReady && !wishlistError && <Loading what="wishlist" />}
      {wishlistReady && wishlist.length === 0 && (
        <Empty icon={IconHeart} title={t('Your wishlist is empty')} action={<Button component={Link} to="/">{t('See all products')}</Button>}>
          {t('Tap the heart on a product to keep it here.')}
        </Empty>
      )}
      <ul className="plain cards">{wishlist.map((p) => <ProductCard key={p.id} product={p} />)}</ul>
    </>
  )
}
