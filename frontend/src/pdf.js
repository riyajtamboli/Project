// Real PDF files for receipts and GST invoices, made in the browser.
// The PDF library and fonts load only when someone downloads, so pages stay fast.
import regularFont from '@expo-google-fonts/mukta/400Regular/Mukta_400Regular.ttf?url'
import boldFont from '@expo-google-fonts/mukta/700Bold/Mukta_700Bold.ttf?url'

const BRAND = [11, 77, 58]
const INK = [24, 33, 29]
const GREY = [95, 105, 100]
const LINE = [214, 222, 218]
const TINT = [236, 243, 240]
const M = 16 // page margin, mm

const amount = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const rupees = (n) => `₹${amount.format(Number(n ?? 0))}`
const plain = (n) => (n == null || n === '' ? '' : amount.format(Number(n)))
const day = (iso) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
const when = (iso) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })
const isoDay = (d) => new Date(`${d}T00:00`).toISOString()

let fonts
async function fontData(url) {
  const bytes = new Uint8Array(await (await fetch(url)).arrayBuffer())
  let text = ''
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(text)
}

async function newDocument() {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  fonts ??= Promise.all([fontData(regularFont), fontData(boldFont)])
  const [regular, bold] = await fonts
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true })
  doc.addFileToVFS('Mukta-Regular.ttf', regular)
  doc.addFont('Mukta-Regular.ttf', 'Mukta', 'normal')
  doc.addFileToVFS('Mukta-Bold.ttf', bold)
  doc.addFont('Mukta-Bold.ttf', 'Mukta', 'bold')
  doc.setFont('Mukta', 'normal')
  return { doc, autoTable }
}

const width = (doc) => doc.internal.pageSize.getWidth()
const height = (doc) => doc.internal.pageSize.getHeight()

function write(doc, text, x, y, { size = 10, bold = false, color = INK, align } = {}) {
  doc.setFont('Mukta', bold ? 'bold' : 'normal')
  doc.setFontSize(size)
  doc.setTextColor(...color)
  doc.text(String(text), x, y, align ? { align } : undefined)
}

/** The green band with the shop name and what the document is. */
function header(doc, shopName, title, facts) {
  const w = width(doc)
  doc.setFillColor(...BRAND)
  doc.rect(0, 0, w, 30, 'F')
  write(doc, shopName, M, 15, { size: 17, bold: true, color: [255, 255, 255] })
  write(doc, title, M, 22.5, { size: 10.5, color: [214, 234, 226] })
  // Number, date and order on the right of the band
  let y = 11
  for (const [label, value] of facts) {
    write(doc, label, w - M - 42, y, { size: 9, color: [214, 234, 226] })
    write(doc, value, w - M, y, { size: 9.5, bold: true, color: [255, 255, 255], align: 'right' })
    y += 5.5
  }
  return 42
}

/** A small heading over a block of lines. Returns where the next thing can start. */
function block(doc, x, y, heading, lines, maxWidth) {
  write(doc, heading.toUpperCase(), x, y, { size: 8.5, bold: true, color: GREY })
  y += 5.5
  lines.filter(Boolean).forEach((line, n) => {
    const bold = n === 0
    doc.setFont('Mukta', bold ? 'bold' : 'normal')
    doc.setFontSize(10)
    for (const part of doc.splitTextToSize(String(line), maxWidth)) {
      write(doc, part, x, y, { bold })
      y += 4.8
    }
  })
  return y
}

const tableLook = {
  theme: 'plain',
  styles: { font: 'Mukta', fontSize: 9.5, textColor: INK, cellPadding: { top: 2.2, bottom: 2.2, left: 2.5, right: 2.5 }, lineColor: LINE, lineWidth: { bottom: 0.2 } },
  headStyles: { font: 'Mukta', fontStyle: 'bold', fillColor: TINT, textColor: BRAND, fontSize: 9 },
  footStyles: { font: 'Mukta', fontStyle: 'bold', fillColor: TINT, textColor: INK },
}

/** Label and amount rows, right-aligned, e.g. Items, Delivery, Total. */
function sums(doc, y, rows) {
  const right = width(doc) - M
  for (const [label, value, strong] of rows) {
    if (strong) {
      doc.setDrawColor(...LINE)
      doc.line(right - 80, y - 3.5, right, y - 3.5)
      y += 1.5
    }
    write(doc, label, right - 80, y, { size: strong ? 12 : 10, bold: strong, color: strong ? INK : GREY })
    write(doc, value, right, y, { size: strong ? 12 : 10, bold: strong, align: 'right' })
    y += strong ? 7 : 5.5
  }
  return y
}

/** A tinted box with how the order was paid. */
function paymentBox(doc, y, heading, rows) {
  const w = width(doc) - 2 * M
  const h = 10 + rows.length * 5.5
  if (y + h > height(doc) - 24) {
    doc.addPage()
    y = M + 4
  }
  doc.setFillColor(...TINT)
  doc.roundedRect(M, y, w, h, 2, 2, 'F')
  write(doc, heading, M + 5, y + 7, { size: 11, bold: true, color: BRAND })
  let row = y + 13
  for (const [label, value] of rows) {
    write(doc, label, M + 5, row, { size: 9.5, color: GREY })
    write(doc, value, M + 45, row, { size: 9.5 })
    row += 5.5
  }
  return y + h + 8
}

function footer(doc, text) {
  const pages = doc.getNumberOfPages()
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p)
    doc.setDrawColor(...LINE)
    doc.line(M, height(doc) - 16, width(doc) - M, height(doc) - 16)
    write(doc, text, M, height(doc) - 10, { size: 8.5, color: GREY })
    write(doc, `Page ${p} of ${pages}`, width(doc) - M, height(doc) - 10, { size: 8.5, color: GREY, align: 'right' })
  }
}

const fileName = (text) => `${text.replace(/[^\w-]+/g, '-').replace(/-+$/, '')}.pdf`

/** Is there something to call a receipt? Paid online, or delivered and paid in cash. */
export const isReceipt = (order) => order.paid || order.status === 'DELIVERED'

/** Downloads a receipt (or, before payment, an order summary) for one of the customer's orders. */
export async function downloadReceipt(order, shopName) {
  const { doc, autoTable } = await newDocument()
  const receipt = isReceipt(order)
  const title = receipt ? 'Payment receipt' : 'Order summary'
  let y = header(doc, shopName, title, [
    ['Order', String(order.id)],
    ['Ordered on', day(order.placedAt)],
    ...(order.paid && order.paidAt ? [['Paid on', day(order.paidAt)]] : []),
  ])

  const a = order.address
  const top = y
  y = block(doc, M, y, order.status === 'DELIVERED' ? 'Delivered to' : 'Deliver to', [a.fullName, a.line, `${a.city}, ${a.state} ${a.pincode}`, `Phone ${a.phone}`], 90)
  block(doc, width(doc) / 2 + 10, top, 'Order status', [STATUS[order.status] ?? order.status, order.customerEmail], 75)

  autoTable(doc, {
    ...tableLook,
    startY: y + 4,
    margin: { left: M, right: M },
    head: [['#', 'Item', 'Qty', 'Price', 'Amount']],
    body: order.items.map((i, n) => [n + 1, i.productName, i.quantity, rupees(i.unitPrice), rupees(i.unitPrice * i.quantity)]),
    columnStyles: { 0: { cellWidth: 10 }, 2: { halign: 'right', cellWidth: 16 }, 3: { halign: 'right', cellWidth: 30 }, 4: { halign: 'right', cellWidth: 32 } },
    didParseCell: ({ section, column, cell }) => { if (section === 'head' && column.index >= 2) cell.styles.halign = 'right' },
  })

  y = sums(doc, doc.lastAutoTable.finalY + 8, [
    ['Items', rupees(order.subtotal)],
    ...(Number(order.discount) ? [[`Discount${order.couponCode ? ` (${order.couponCode})` : ''}`, `− ${rupees(order.discount)}`]] : []),
    ['Delivery', Number(order.deliveryFee) ? rupees(order.deliveryFee) : 'Free'],
    [receipt ? 'Total paid' : 'Total', rupees(order.total), true],
  ])

  if (order.paid) {
    const refund = { pending: 'Started, usually reaches you in 5 to 7 working days', processed: `${rupees(order.total)} refunded to how you paid`, failed: "Didn't go through. We'll contact you." }[order.refundStatus]
    y = paymentBox(doc, y + 4, `Paid ${rupees(order.total)} online`, [
      ['Paid with', order.paidWith || 'UPI or card'],
      ['Paid on', when(order.paidAt)],
      ['Payment ID', order.paymentId],
      ...(refund ? [['Refund', refund]] : []),
    ])
  } else if (order.status === 'DELIVERED') {
    y = paymentBox(doc, y + 4, `Paid ${rupees(order.total)} in cash`, [['Paid with', 'Cash on delivery']])
  } else if (order.status === 'CANCELLED') {
    y = paymentBox(doc, y + 4, 'Order cancelled', [['To pay', 'Nothing']])
  } else {
    y = paymentBox(doc, y + 4, `To pay ${rupees(order.total)} on delivery`, [['Pay with', 'Cash on delivery']])
  }

  footer(doc, `${shopName} · ${receipt ? 'This receipt' : 'This summary'} is generated by computer and needs no signature.`)
  doc.save(fileName(`${shopName} ${receipt ? 'receipt' : 'order'} ${order.id}`))
}

const STATUS = { PLACED: 'Placed', SHIPPED: 'Shipped', DELIVERED: 'Delivered', CANCELLED: 'Cancelled', AWAITING_PAYMENT: 'Waiting for payment' }

/** Downloads the GST invoice exactly as the server issued it. */
export async function downloadInvoice(inv) {
  const tax = inv.title === 'Tax invoice'
  const { doc, autoTable } = await newDocument()
  let y = header(doc, inv.seller.name, `${inv.title} · Original for recipient`, [
    ['Invoice', inv.number],
    ['Date', day(isoDay(inv.date))],
    ['Order', String(inv.orderId)],
  ])

  const party = (p) => [p.name, p.address, `State: ${p.state} (${p.stateCode})`, p.gstin && `GSTIN: ${p.gstin}`]
  const left = block(doc, M, y, 'Sold by', party(inv.seller), 85)
  const right = block(doc, width(doc) / 2 + 5, y, 'Bill to and ship to', party(inv.buyer), 85)
  y = Math.max(left, right) + 2
  const supply = `Place of supply: ${inv.buyer.state} (${inv.buyer.stateCode})` +
    (tax ? ` · ${inv.interState ? 'IGST, as the delivery is to another state' : `CGST and ${inv.stateTax}, as the delivery is within the state`}` : '')
  write(doc, supply, M, y, { size: 9.5 })

  const columns = [
    ['#', 'left', 8], ['Item', 'left'], ['HSN', 'left', 15], ['Qty', 'right', 10], ['Price', 'right'], ['Discount', 'right'],
    ...(tax ? [['Taxable', 'right'], ['GST %', 'right', 15]] : []),
    ...(tax && !inv.interState ? [['CGST', 'right'], [inv.stateTax, 'right']] : []),
    ...(tax && inv.interState ? [['IGST', 'right']] : []),
    ['Amount', 'right'],
  ]
  const t = inv.totals
  const body = inv.lines.map((l, n) => [
    n + 1, l.description, l.hsnCode ?? '', l.quantity ?? '', plain(l.unitPrice), Number(l.discount) ? plain(l.discount) : '',
    ...(tax ? [plain(l.taxableValue), l.gstRate ?? ''] : []),
    ...(tax && !inv.interState ? [plain(l.cgst), plain(l.sgst)] : []),
    ...(tax && inv.interState ? [plain(l.igst)] : []),
    plain(l.amount),
  ])
  const foot = [
    { content: 'Total', colSpan: 5 }, Number(t.discount) ? plain(t.discount) : '',
    ...(tax ? [plain(t.taxableValue), ''] : []),
    ...(tax && !inv.interState ? [plain(t.cgst), plain(t.sgst)] : []),
    ...(tax && inv.interState ? [plain(t.igst)] : []),
    rupees(t.total),
  ]
  autoTable(doc, {
    ...tableLook,
    styles: { ...tableLook.styles, fontSize: tax ? 8.5 : 9.5 },
    startY: y + 5,
    margin: { left: M, right: M, bottom: 22 },
    head: [columns.map(([label]) => label)],
    body,
    foot: [foot],
    showFoot: 'lastPage',
    columnStyles: Object.fromEntries(columns.map(([, halign, cellWidth], i) => [i, { halign, ...(cellWidth ? { cellWidth } : {}) }])),
    didParseCell: ({ column, cell }) => { cell.styles.halign = columns[column.index]?.[1] ?? 'left' },
  })

  y = doc.lastAutoTable.finalY + 8
  if (y > height(doc) - 50) {
    doc.addPage()
    y = M + 4
  }
  write(doc, `Amounts in rupees. Prices include GST.`, M, y, { size: 9, color: GREY })
  write(doc, inv.paidOnline ? `Paid online${inv.paidWith ? ` by ${inv.paidWith}` : ''}.` : 'Paid in cash on delivery.', M, y + 5, { size: 9, color: GREY })
  if (inv.note) write(doc, inv.note, M, y + 10, { size: 9.5, bold: true })
  write(doc, `For ${inv.seller.name}`, width(doc) - M, y, { size: 10, bold: true, align: 'right' })
  write(doc, 'Authorised signatory', width(doc) - M, y + 16, { size: 9, color: GREY, align: 'right' })

  footer(doc, `${inv.title} ${inv.number} · This invoice is generated by computer.`)
  doc.save(fileName(`Invoice ${inv.number}`))
}
