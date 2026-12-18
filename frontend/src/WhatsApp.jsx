import { ActionIcon, Button, Tooltip } from '@mantine/core'
import { IconBrandWhatsapp } from '@tabler/icons-react'
import { t } from './i18n.js'
import { WHATSAPP_NUMBER } from './shopDetails.js'

/** A wa.me link: opens WhatsApp (app or web) on a chat with that number, with the message typed in, ready to send. */
export const whatsappLink = (number, text) => `https://wa.me/${number}${text ? `?text=${encodeURIComponent(text)}` : ''}`

/** The round chat button in the corner of customer pages. Hidden until WHATSAPP_NUMBER is set in shopDetails.js. */
export function ChatButton() {
  if (!WHATSAPP_NUMBER) return null
  return (
    <Tooltip label={t('Chat with us on WhatsApp')} position="left">
      <ActionIcon
        component="a"
        href={whatsappLink(WHATSAPP_NUMBER, t('Hello, I have a question.'))}
        target="_blank"
        rel="noopener noreferrer"
        className="whatsapp-float"
        size={56}
        radius="xl"
        aria-label={t('Chat with us on WhatsApp')}
      >
        <IconBrandWhatsapp size={30} aria-hidden />
      </ActionIcon>
    </Tooltip>
  )
}

/** "Ask on WhatsApp" with a message that names the product or order. Hidden without a number. */
export function AskButton({ text, children }) {
  if (!WHATSAPP_NUMBER) return null
  return (
    <Button component="a" href={whatsappLink(WHATSAPP_NUMBER, text)} target="_blank" rel="noopener noreferrer" variant="default"
      leftSection={<IconBrandWhatsapp size={18} aria-hidden color="#128c4b" />}>
      {children}
    </Button>
  )
}

/** The order update the owner sends a customer from Manage shop → Orders. In English: the owner reads it before sending. */
export function orderUpdate(order, shopName, money) {
  const name = order.address.fullName.split(' ')[0]
  const items = order.items.map((i) => `${i.quantity} × ${i.productName}`).join(', ')
  const lines = {
    AWAITING_PAYMENT: `Hello ${name}, your order #${order.id} from ${shopName} is waiting for payment of ${money(order.total)}. You can pay from your order page.`,
    PLACED: `Hello ${name}, thank you for your order #${order.id} from ${shopName}: ${items}. Total ${money(order.total)}${order.paid ? ', paid' : ', to pay on delivery'}. We'll let you know when it ships.`,
    SHIPPED: `Hello ${name}, your order #${order.id} from ${shopName} is on its way${order.courier ? ` with ${order.courier}` : ''}.${order.trackingNumber ? ` Tracking number: ${order.trackingNumber}.` : ''}${order.trackingUrl ? ` Track it here: ${order.trackingUrl}` : ''}`,
    DELIVERED: `Hello ${name}, your order #${order.id} from ${shopName} was delivered. Thank you for shopping with us!`,
    CANCELLED: `Hello ${name}, your order #${order.id} from ${shopName} is cancelled.${order.paid ? ' Your money is being refunded to how you paid; it can take 5 to 7 working days.' : ''}`,
  }
  return lines[order.status] ?? `Hello ${name}, about your order #${order.id} from ${shopName}.`
}

/** Opens WhatsApp on a chat with the customer, with the update typed in. Uses the delivery address's mobile number. */
export function SendUpdateButton({ order, shopName, money }) {
  const phone = order.address?.phone?.replace(/\D/g, '')
  if (!phone || phone.length !== 10) return null
  return (
    <Button component="a" size="sm" px="xs" variant="default" href={whatsappLink(`91${phone}`, orderUpdate(order, shopName, money))}
      target="_blank" rel="noopener noreferrer" leftSection={<IconBrandWhatsapp size={16} aria-hidden color="#128c4b" />}>
      Send on WhatsApp
    </Button>
  )
}
