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

export default function Checkout() {
  const { session, clearCart, money, config } = useShop()
  const cart = useCartDetails()
  const { data: saved, error: savedError } = useApi('/me/addresses')
  const { data: coupons, reload: reloadCoupons } = useApi('/coupons')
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
  const total = Math.round((cart.total - discount) * 100) / 100

  const { busy, error, submit } = useSubmit(async () => {
    try {
      const order = await api('/orders', {
        method: 'POST',
        body: {
          address,
          items: cart.lines.map((l) => ({ productId: l.product.id, quantity: l.quantity })),
          expectedTotal: total,
          couponCode: coupon?.code,
          paymentMethod: payment,
        },
      })
      // The order now exists and holds its stock. If paying fails or is put off, the order page offers "Pay now".
      if (payment === 'ONLINE') await payOnline(order.id).catch(() => {})
      // The order is already placed, so a problem saving the address must not look like a failed order.
      if (remember && !savedMatch) await api('/me/addresses', { method: 'POST', body: address }).catch(() => {})
      setPlacedId(order.id)
      clearCart()
    } catch (e) {
      if (e.status === 409) {
        // A price, the stock or a coupon changed: show the current ones.
        cart.reload()
        reloadCoupons()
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
      <PageTitle>Checkout</PageTitle>
      <ErrorNote error={cart.error} retry={cart.reload} />
      <form className="split" onSubmit={submit}>
        <Stack>
          <Paper withBorder p="lg" component="section">
            <Title order={2} size="h4" mb="md">Delivery address</Title>
            {!saved && !savedError && <Loading what="saved addresses" rows={2} height={96} />}
            {(saved || savedError) && (
              <Stack>
                {saved?.length > 0 && (
                  <Radio.Group
                    aria-label="Deliver to"
                    value={String(savedMatch?.id ?? '')}
                    onChange={(id) => setTyped(saved.find((s) => String(s.id) === id)?.address ?? { ...BLANK_ADDRESS, fullName: session.name })}
                  >
                    <Stack gap="sm">
                      {saved.map((s) => <Choice key={s.id} value={String(s.id)}><AddressText address={s.address} /></Choice>)}
                      <Choice value=""><Text fw={600}>A different address</Text></Choice>
                    </Stack>
                  </Radio.Group>
                )}
                {!savedMatch && (
                  <>
                    <AddressFields value={address} onChange={setTyped} errors={addressErrors} />
                    <Checkbox label="Save this address for next time" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
                  </>
                )}
              </Stack>
            )}
          </Paper>
          <Paper withBorder p="lg" component="section">
            <Title order={2} size="h4" mb="md">Payment</Title>
            {config.onlinePayment ? (
              <>
              <Radio.Group value={payment} onChange={setPayment} aria-label="How you'll pay">
                <Stack gap="sm">
                  <Choice value="ONLINE">
                    <IconCreditCard size={24} aria-hidden style={{ flex: 'none' }} />
                    <div>
                      <Text fw={600}>UPI or card</Text>
                      <Text size="sm" c="gray.7">Pay now with any UPI app, or a debit or credit card</Text>
                      <Group gap={6} mt={8} aria-label="Accepted: UPI, Visa, Mastercard, RuPay">
                        {['UPI', 'Visa', 'Mastercard', 'RuPay'].map((m) => <Badge key={m} variant="outline" color="gray.6" c="gray.8" radius="sm" tt="none" fw={600}>{m}</Badge>)}
                      </Group>
                    </div>
                  </Choice>
                  <Choice value="CASH">
                    <IconCash size={24} aria-hidden style={{ flex: 'none' }} />
                    <div><Text fw={600}>Cash on delivery</Text><Text size="sm" c="gray.7">Pay in cash when your order arrives</Text></div>
                  </Choice>
                </Stack>
              </Radio.Group>
              {payment === 'ONLINE' && (
                <Group gap="xs" mt="md" wrap="nowrap" align="start">
                  <IconLock size={18} aria-hidden style={{ flex: 'none', marginTop: 2 }} color="var(--mantine-color-brand-8)" />
                  <Text size="sm" c="gray.7">Payments are handled by Razorpay. This shop never sees or keeps your card or UPI details.</Text>
                </Group>
              )}
              </>
            ) : (
              <Group wrap="nowrap">
                <IconCash size={24} aria-hidden style={{ flex: 'none' }} />
                <Text>Cash on delivery. Pay when your order arrives.</Text>
              </Group>
            )}
          </Paper>
        </Stack>

        <Paper withBorder p="lg" component="aside" className="sticky">
          <Stack>
            <Title order={2} size="h4">Order summary</Title>
            <Stack component="ul" className="plain" gap="xs">
              {cart.lines.map(({ product, quantity }) => (
                <Group component="li" key={product.id} justify="space-between" align="start" wrap="nowrap">
                  <Text size="sm">{quantity} × {product.name}</Text>
                  <Text size="sm" className="number">{money(product.price * quantity)}</Text>
                </Group>
              ))}
            </Stack>
            {coupons?.length > 0 && (
              <Select
                label="Coupon"
                placeholder="No coupon"
                clearable
                clearButtonProps={{ 'aria-label': 'Remove coupon' }}
                value={coupon ? code : null}
                onChange={(value) => setCode(value ?? '')}
                data={coupons.map((c) => ({
                  value: c.code,
                  label: `${c.code}: ${c.percentOff}% off${cart.subtotal < c.minimumOrder ? `, from ${money(c.minimumOrder)}` : ''}`,
                  disabled: cart.subtotal < c.minimumOrder,
                }))}
              />
            )}
            <Totals {...cart} discount={discount} total={total} />
            <ErrorNote error={error} />
            {cart.ready && !cart.canCheckOut && !busy && (
              <Text size="sm">Something in your cart needs attention. <Anchor component={Link} to="/cart" inherit>Go to cart</Anchor></Text>
            )}
            <Button type="submit" fullWidth loading={busy} disabled={!cart.canCheckOut}
              leftSection={payment === 'ONLINE' ? <IconLock size={18} aria-hidden /> : undefined}>
              {payment === 'ONLINE' ? `Pay ${money(total)}` : 'Place order'}
            </Button>
            {busy && payment === 'ONLINE' && <Text size="sm" c="gray.7" ta="center" role="status">Finish paying in the Razorpay window. Don't close this page.</Text>}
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
