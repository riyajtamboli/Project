import { api } from './api.js'

let loading

/** Razorpay's payment window script, loaded only when someone pays. */
function loadRazorpay() {
  loading ??= new Promise((resolve, reject) => {
    const script = Object.assign(document.createElement('script'), { src: 'https://checkout.razorpay.com/v1/checkout.js', async: true })
    script.onload = () => resolve(window.Razorpay)
    script.onerror = () => {
      loading = null
      reject(new Error("The payment window didn't load. Check your connection and try again."))
    }
    document.head.append(script)
  })
  return loading
}

/**
 * Opens Razorpay's window for an order waiting for payment. Resolves with the updated order once paid,
 * or null if the person closed the window without paying.
 */
export async function payOnline(orderId) {
  const start = await api(`/orders/${orderId}/payment`, { method: 'POST' })
  const Razorpay = await loadRazorpay()
  return new Promise((resolve, reject) => {
    const window = new Razorpay({
      key: start.keyId,
      order_id: start.razorpayOrderId,
      amount: start.amount,
      currency: start.currency,
      name: start.shopName,
      description: start.description,
      prefill: { name: start.name ?? '', email: start.email ?? '', contact: start.phone ? `+91${start.phone}` : '' },
      theme: { color: '#0b4d3a' },
      // The shop takes UPI and cards only.
      method: { upi: true, card: true, netbanking: false, wallet: false, emi: false, cardless_emi: false, paylater: false },
      handler: (paid) =>
        api(`/orders/${orderId}/payment/confirm`, {
          method: 'POST',
          body: { razorpayOrderId: paid.razorpay_order_id, paymentId: paid.razorpay_payment_id, signature: paid.razorpay_signature },
        }).then(resolve, reject),
      modal: { ondismiss: () => resolve(null) },
    })
    window.open()
  })
}
