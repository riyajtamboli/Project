import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { Anchor, Badge, Button, Checkbox, Group, Paper, Radio, Select, Stack, Text, Title } from '@mantine/core'
import { IconCash, IconCreditCard, IconLock } from '@tabler/icons-react'
import { payOnline } from '../razorpay.js'
import AddressFields, { AddressText, BLANK_ADDRESS, sameAddress } from '../AddressFields.jsx'
import { isIndianState } from '../indianStates.js'
import { api, useApi } from '../api.js'
import { useCartDetails, useShop } from '../shop.jsx'
import { ErrorNote, Loading, PageTitle, Totals, useSubmit, useTitle } from '../ui.jsx'
import { t } from '../i18n.js'

export default function Checkout() {
  const { session, clearCart, money, config } = useShop()
  const cart = useCartDetails()
  const { data: saved, error: savedError } = useApi('/me/addresses')
  const { data: coupons, reload: reloadCoupons } = useApi('/coupons')
  const { data: points, reload: reloadPoints } = useApi('/me/points')
  const [usePoints, setUsePoints] = useState(true)
  const { data: profile } = useApi(config.whatsappUpdates ? '/me/profile' : null)
  const [whatsappChoice, setWhatsappChoice] = useState(null) // null: as the customer left it last time
  const [placedId, setPlacedId] = useState(null)
  const [typed, setTyped] = useState(null) // null until the customer changes something
  const [remember, setRemember] = useState(false)
  const [payment, setPayment] = useState(config.onlinePayment ? 'ONLINE' : 'CASH')
  const [code, setCode] = useState('')
  useTitle('Checkout')

  const address = typed ?? saved?.[0]?.address ?? { ...BLANK_ADDRESS, fullName: session.name }
  // Addresses saved before the state list existed may need their state chosen again.
  const savedMatch = saved?.find((s) => sameAddress(s.address, address) && isIndianState(s.address.state))

  const coupon = coupons?.find((c) => c.code === code && cart.subtotal >= c.minimumOrder)
  // Whole rupees, rounded down, exactly as the server does it (Coupon.java).
  const discount = coupon ? Math.floor((Math.round(cart.subtotal * 100) * coupon.percentOff) / 10000) : 0
  // Points pay for items only (not delivery), whole rupees, never more than the items cost after the coupon.
  const pointsAvailable = Math.max(0, Math.min(points?.balance ?? 0, Math.floor(cart.subtotal - discount)))
  const pointsUsed = config.points && usePoints ? pointsAvailable : 0
  const phoneOk = /^[6-9]\d{9}$/.test(address?.phone ?? '')
  const whatsappOn = Boolean(config.whatsappUpdates && phoneOk && (whatsappChoice ?? profile?.whatsappUpdates ?? false))
  const total = Math.round((cart.total - discount - pointsUsed) * 100) / 100
  // Nothing to pay online when points cover everything.
  const method = total === 0 ? 'CASH' : payment

  const { busy, error, submit } = useSubmit(async () => {
    try {
      const order = await api('/orders', {
        method: 'POST',
        body: {
          address,
          items: cart.lines.map((l) => ({ productId: l.product.id, variantId: l.variant?.id, quantity: l.quantity })),
          expectedTotal: total,
          couponCode: coupon?.code,
          paymentMethod: method,
          points: pointsUsed,
          whatsapp: whatsappOn,
        },
      })
      // The order now exists and holds its stock. If paying fails or is put off, the order page offers "Pay now".
      if (method === 'ONLINE') await payOnline(order.id).catch(() => {})
      // The order is already placed, so a problem saving the address must not look like a failed order.
      if (remember && !savedMatch) await api('/me/addresses', { method: 'POST', body: address }).catch(() => {})
      setPlacedId(order.id)
      clearCart()
    } catch (e) {
      if (e.status === 409) {
        // A price, the stock or a coupon changed: show the current ones.
        cart.reload()
        reloadCoupons()
        reloadPoints()
      }
      throw e
    }
  })

  if (placedId) return <Navigate to={`/orders/${placedId}`} replace state={{ justPlaced: true }} />
  if (cart.empty) return <Navigate to="/cart" replace />

  const addressErrors = Object.fromEntries(
    Object.entries(error?.fields ?? {}).map(([name, message]) => [name.replace('address.', ''), message]),
  )

  return (
    <>
      <PageTitle>{t('Checkout')}</PageTitle>
      <ErrorNote error={cart.error} retry={cart.reload} />
      <form className="split" onSubmit={submit}>
        <Stack>
          <Paper withBorder p="lg" component="section">
            <Title order={2} size="h4" mb="md">{t('Delivery address')}</Title>
            {!saved && !savedError && <Loading what="addresses" rows={2} height={96} />}
            {(saved || savedError) && (
              <Stack>
                {saved?.length > 0 && (
                  <Radio.Group
                    aria-label={t('Deliver to')}
                    value={String(savedMatch?.id ?? '')}
                    onChange={(id) => setTyped(saved.find((s) => String(s.id) === id)?.address ?? { ...BLANK_ADDRESS, fullName: session.name })}
                  >
                    <Stack gap="sm">
                      {saved.map((s) => <Choice key={s.id} value={String(s.id)}><AddressText address={s.address} /></Choice>)}
                      <Choice value=""><Text fw={600}>{t('A different address')}</Text></Choice>
                    </Stack>
                  </Radio.Group>
                )}
                {!savedMatch && (
                  <>
                    <AddressFields value={address} onChange={setTyped} errors={addressErrors} />
                    <Checkbox label={t('Save this address for next time')} checked={remember} onChange={(e) => setRemember(e.target.checked)} />
                  </>
                )}
              </Stack>
            )}
          </Paper>
          <Paper withBorder p="lg" component="section">
            <Title order={2} size="h4" mb="md">{t('Payment')}</Title>
            {config.onlinePayment ? (
              <>
              <Radio.Group value={payment} onChange={setPayment} aria-label={t("How you'll pay")}>
                <Stack gap="sm">
                  <Choice value="ONLINE">
                    <IconCreditCard size={24} aria-hidden style={{ flex: 'none' }} />
                    <div>
                      <Text fw={600}>{t('UPI or card')}</Text>
                      <Text size="sm" c="gray.7">{t('Pay now with any UPI app, or a debit or credit card')}</Text>
                      <Group gap={6} mt={8} aria-label={t('Accepted: UPI, Visa, Mastercard, RuPay')}>
                        {['UPI', 'Visa', 'Mastercard', 'RuPay'].map((m) => <Badge key={m} variant="outline" color="gray.6" c="gray.8" radius="sm" tt="none" fw={600}>{m}</Badge>)}
                      </Group>
                    </div>
                  </Choice>
                  <Choice value="CASH">
                    <IconCash size={24} aria-hidden style={{ flex: 'none' }} />
                    <div><Text fw={600}>{t('Cash on delivery')}</Text><Text size="sm" c="gray.7">{t('Pay in cash when your order arrives')}</Text></div>
                  </Choice>
                </Stack>
              </Radio.Group>
              {payment === 'ONLINE' && (
                <Group gap="xs" mt="md" wrap="nowrap" align="start">
                  <IconLock size={18} aria-hidden style={{ flex: 'none', marginTop: 2 }} color="var(--mantine-color-brand-8)" />
                  <Text size="sm" c="gray.7">{t('Payments are handled by Razorpay. This shop never sees or keeps your card or UPI details.')}</Text>
                </Group>
              )}
              </>
            ) : (
              <Group wrap="nowrap">
                <IconCash size={24} aria-hidden style={{ flex: 'none' }} />
                <Text>{t('Cash on delivery. Pay when your order arrives.')}</Text>
              </Group>
            )}
          </Paper>
        </Stack>

        <Paper withBorder p="lg" component="aside" className="sticky">
          <Stack>
            <Title order={2} size="h4">{t('Order summary')}</Title>
            <Stack component="ul" className="plain" gap="xs">
              {cart.lines.map(({ key, name, price, quantity }) => (
                <Group component="li" key={key} justify="space-between" align="start" wrap="nowrap">
                  <Text size="sm">{quantity} × {name}</Text>
                  <Text size="sm" className="number">{money(price * quantity)}</Text>
                </Group>
              ))}
            </Stack>
            {coupons?.length > 0 && (
              <Select
                label={t('Coupon')}
                placeholder={t('No coupon')}
                clearable
                clearButtonProps={{ 'aria-label': t('Remove coupon') }}
                value={coupon ? code : null}
                onChange={(value) => setCode(value ?? '')}
                data={coupons.map((c) => ({
                  value: c.code,
                  label: `${c.code}: ${t(c.firstOrderOnly ? '{n}% off your first order' : '{n}% off', { n: c.percentOff })}${cart.subtotal < c.minimumOrder ? `, ${t('from {amount}', { amount: money(c.minimumOrder) })}` : ''}`,
                  disabled: cart.subtotal < c.minimumOrder,
                }))}
              />
            )}
            {config.points && pointsAvailable > 0 && (
              <Checkbox
                checked={usePoints}
                onChange={(e) => setUsePoints(e.target.checked)}
                label={t('Use {n} of my {balance} points: {amount} off', { n: pointsAvailable, balance: points.balance, amount: money(pointsAvailable) })}
                description={t('1 point = ₹1. You earn ₹1 for every ₹100 you spend.')}
              />
            )}
            {config.whatsappUpdates && (
              <Checkbox
                checked={whatsappOn}
                disabled={!phoneOk}
                onChange={(e) => setWhatsappChoice(e.target.checked)}
                label={t('Send updates for this order on WhatsApp')}
                description={phoneOk ? t('To {phone}, when it is placed, ships and arrives.', { phone: address.phone }) : t('Enter the mobile number in the address first.')}
              />
            )}
            <Totals {...cart} discount={discount} pointsUsed={pointsUsed} total={total} />
            <ErrorNote error={error} />
            {cart.ready && !cart.canCheckOut && !busy && (
              <Text size="sm">{t('Something in your cart needs attention.')} <Anchor component={Link} to="/cart" inherit>{t('Go to cart')}</Anchor></Text>
            )}
            <Button type="submit" fullWidth loading={busy} disabled={!cart.canCheckOut}
              leftSection={method === 'ONLINE' ? <IconLock size={18} aria-hidden /> : undefined}>
              {method === 'ONLINE' ? t('Pay {amount}', { amount: money(total) }) : t('Place order')}
            </Button>
            {busy && method === 'ONLINE' && <Text size="sm" c="gray.7" ta="center" role="status">{t("Finish paying in the Razorpay window. Don't close this page.")}</Text>}
          </Stack>
        </Paper>
      </form>
    </>
  )
}

function Choice({ value, children }) {
  return (
    <Radio.Card value={value} className="choice" radius="md">
      <Group wrap="nowrap" align="start"><Radio.Indicator />{children}</Group>
    </Radio.Card>
  )
}
