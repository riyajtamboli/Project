// Couriers the shop can choose when shipping. {n} in a link is replaced by the tracking number.
// Only Delhivery, Ekart and Xpressbees take the number in the link; the others open their tracking page,
// where the customer pastes the number (it is shown with a copy button).
export const COURIERS = [
  { name: 'Our own delivery', own: true },
  { name: 'Delhivery', link: 'https://www.delhivery.com/track/package/{n}' },
  { name: 'Ekart', link: 'https://ekartlogistics.com/shipmenttrack/{n}' },
  { name: 'Xpressbees', link: 'https://www.xpressbees.com/shipment/tracking?awbNo={n}' },
  { name: 'Blue Dart', link: 'https://www.bluedart.com/tracking' },
  { name: 'DTDC', link: 'https://www.dtdc.com/track-your-shipment/' },
  { name: 'India Post', link: 'https://www.indiapost.gov.in/' },
  { name: 'Other courier' },
]

export const findCourier = (name) => COURIERS.find((c) => c.name === name)

/** The link a customer opens to follow the parcel, or null. */
export function trackingLink(courierName, number, pasted) {
  if (pasted) return pasted
  const courier = findCourier(courierName)
  if (!courier?.link) return null
  return courier.link.includes('{n}') ? (number ? courier.link.replace('{n}', encodeURIComponent(number)) : null) : courier.link
}
