// Your shop's details for the front page. Fill these in; an empty one shows a "to add" box until you do.
export const SHOP_ADDRESS = 'Near Jama Masjid, Shivankhed'
// One number, or several separated by commas.
export const SHOP_PHONE = '97677 29031, 91305 40104, 93708 68842'
export const SHOP_HOURS = '7:30 am to 9 pm' // for example: 'Every day, 8 am to 10 pm'
// Save photos in frontend/public and put their names here, for example '/shopfront.jpg'.
export const SHOPFRONT_PHOTO = '/shopfront.svg'
export const COUNTER_PHOTO = '/counter.svg'
export const SHOP_PHONES = SHOP_PHONE.split(',').map((n) => n.trim()).filter(Boolean)
export const telLink = (number) => `tel:+91${number.replace(/\D/g, '').slice(-10)}`
export const SHOP_EMAIL = '' // for example: 'hello@yourshop.in'

// WhatsApp chat button: your WhatsApp number with 91 in front, digits only, for example '919876543210'.
// Empty hides the button. (Sending order updates to customers on WhatsApp works without it, from Manage shop → Orders.)
export const WHATSAPP_NUMBER = '919767729031'

// ---- Policy pages (linked at the bottom of every page) ----
// Customers see a page only once its details below are filled in. Until then only you see it, with what to add.
// Write these yourself: they are your promise to customers. Each list item becomes one line on the page.

// The business name as registered (on GST or your bank account), if it differs from the shop's name.
export const LEGAL_NAME = ''

// Shipping and delivery: how soon orders arrive. For example: ['Pune city: the same day for orders before 4 pm, otherwise the next day.']
export const DELIVERY_TIMES = []

// Returns and refunds. For example: ['Unopened items can be returned within 7 days of delivery.', 'Food items cannot be returned once opened.']
export const RETURN_RULES = []
// For example: 'We refund within 5 working days of receiving the returned item.'
export const REFUND_TIME = ''

// Terms of use: your own rules for buying from the shop, one per line.
export const TERMS = []
// The city whose courts settle disputes, usually where the shop is. For example: 'Pune'
export const COURT_CITY = ''
