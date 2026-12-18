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
    ...(order.pointsUsed > 0 ? [[`Loyalty points (${order.pointsUsed})`, `− ${rupees(order.pointsUsed)}`]] : []),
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

const madeOn = () => new Date().toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })
const shortDay = (iso) => new Date(`${iso}T00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })

/** Four figures side by side in tinted boxes. */
function figureRow(doc, y, figures) {
  const gap = 4
  const w = (width(doc) - 2 * M - gap * (figures.length - 1)) / figures.length
  figures.forEach(([label, value, note], n) => {
    const x = M + n * (w + gap)
    doc.setFillColor(...TINT)
    doc.roundedRect(x, y, w, 28, 2, 2, 'F')
    write(doc, label, x + 4, y + 6.5, { size: 8.5, color: GREY })
    write(doc, value, x + 4, y + 14.5, { size: 14, bold: true })
    if (note) {
      doc.setFont('Mukta', 'normal')
      doc.setFontSize(8)
      doc.splitTextToSize(note, w - 8).slice(0, 2).forEach((line, i) => write(doc, line, x + 4, y + 20 + i * 3.8, { size: 8, color: GREY }))
    }
  })
  return y + 36
}

/** Sales per day as simple columns, with the highest day written above the chart. */
function dayChart(doc, y, daily) {
  const h = 42
  const w = width(doc) - 2 * M
  const most = Math.max(...daily.map((d) => Number(d.sales)), 0)
  write(doc, 'SALES PER DAY', M, y, { size: 8.5, bold: true, color: GREY })
  if (most > 0) write(doc, `Best day ${rupees(most)}`, M + w, y, { size: 8.5, color: GREY, align: 'right' })
  y += 4
  doc.setDrawColor(...LINE)
  doc.line(M, y + h, M + w, y + h)
  const slot = w / daily.length
  const bar = Math.max(Math.min(8, slot * 0.6), 0.6)
  daily.forEach((d, i) => {
    const value = Number(d.sales)
    if (value <= 0) return
    const bh = Math.max((value / most) * (h - 2), 0.6)
    doc.setFillColor(15, 138, 95)
    doc.rect(M + i * slot + (slot - bar) / 2, y + h - bh, bar, bh, 'F')
  })
  const every = daily.length <= 7 ? 1 : daily.length <= 31 ? 5 : 15
  daily.forEach((d, i) => {
    if ((daily.length - 1 - i) % every !== 0) return
    const label = daily.length <= 7 ? new Date(`${d.day}T00:00`).toLocaleDateString('en-IN', { weekday: 'short' })
      : new Date(`${d.day}T00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
    write(doc, label, M + i * slot + slot / 2, y + h + 4.5, { size: 7.5, color: GREY, align: 'center' })
  })
  return y + h + 12
}

/** The dashboard as a report: figures, a chart, sales per day, best sellers and what is running low. */
export async function downloadDashboard(data, shopName) {
  const { doc, autoTable } = await newDocument()
  const first = data.daily[0]?.day
  const last = data.daily[data.daily.length - 1]?.day
  let y = header(doc, shopName, `Sales report, last ${data.days} days`, [
    ['From', first ? day(isoDay(first)) : '–'],
    ['To', last ? day(isoDay(last)) : '–'],
    ['Made on', day(new Date().toISOString())],
  ])
  const { today, period, toDo } = data
  y = figureRow(doc, y, [
    ['Sales today', rupees(today.sales), `${today.orders} ${today.orders === 1 ? 'order' : 'orders'}`],
    [`Sales, ${data.days} days`, rupees(period.sales), period.sales > 0 ? `${rupees(period.online)} online\n${rupees(period.cash)} cash` : null],
    [`Orders, ${data.days} days`, String(period.orders), `Before: ${data.previous.orders}`],
    ['Average order', period.orders ? rupees(period.averageOrder) : '–', null],
  ])
  write(doc, `Waiting now: ${toDo.toShip} to ship, ${toDo.toDeliver} out for delivery, ${toDo.awaitingPayment} waiting for payment.`, M, y - 2, { size: 9.5, color: GREY })
  y = dayChart(doc, y + 6, data.daily)

  const look = (extra) => ({ ...tableLook, margin: { left: M, right: M, bottom: 22 }, ...extra })
  const sold = [...data.daily].reverse().filter((d) => d.orders > 0)
  const section = (title, startY) => {
    let at = startY
    if (at > height(doc) - 40) { doc.addPage(); at = M + 4 }
    write(doc, title.toUpperCase(), M, at, { size: 8.5, bold: true, color: GREY })
    return at + 3
  }
  const right = { halign: 'right' }
  const rightHead = (from) => ({ section, column, cell }) => { if (section === 'head' && column.index >= from) cell.styles.halign = 'right' }

  y = section(`Days with sales (${sold.length} of ${data.days})`, y)
  autoTable(doc, look({
    startY: y,
    showFoot: 'lastPage',
    head: [['Day', 'Orders', 'Sales']],
    body: sold.length ? sold.map((d) => [shortDay(d.day), d.orders, rupees(d.sales)]) : [['No sales in these days yet.', '', '']],
    foot: [['Total', period.orders, rupees(period.sales)]],
    columnStyles: { 1: { ...right, cellWidth: 25 }, 2: { ...right, cellWidth: 40 } },
    didParseCell: ({ section, column, cell }) => { if (section !== 'body' && column.index >= 1) cell.styles.halign = 'right' },
  }))


  y = section(`Best sellers, ${data.days} days`, doc.lastAutoTable.finalY + 10)
  autoTable(doc, look({
    startY: y,
    head: [['Product', 'Sold', 'Sales']],
    body: data.bestSellers.length ? data.bestSellers.map((s) => [s.name, s.quantity, rupees(s.sales)]) : [['Nothing sold in these days yet.', '', '']],
    columnStyles: { 1: { ...right, cellWidth: 25 }, 2: { ...right, cellWidth: 40 } },
    didParseCell: rightHead(1),
  }))

  y = section('Running low (5 or fewer)', doc.lastAutoTable.finalY + 10)
  autoTable(doc, look({
    startY: y,
    head: [['Product', 'In stock']],
    body: data.lowStock.length ? data.lowStock.map((p) => [p.name, p.stock === 0 ? 'Out of stock' : p.stock]) : [['Every product has more than 5 in stock.', '']],
    columnStyles: { 1: { ...right, cellWidth: 40 } },
    didParseCell: rightHead(1),
  }))

  footer(doc, `${shopName} · Sales count orders that weren't cancelled · Made ${madeOn()}`)
  doc.save(fileName(`${shopName} sales report ${last ?? ''}`))
}

/** The customer list: contact details, orders and what each has spent. */
export async function downloadCustomers(customers, shopName, search) {
  const { doc, autoTable } = await newDocument()
  let y = header(doc, shopName, 'Customer list', [
    ['Customers', String(customers.length)],
    ['Made on', day(new Date().toISOString())],
  ])
  if (search) {
    write(doc, `Only customers matching "${search}"`, M, y - 3, { size: 9.5, color: GREY })
    y += 3
  }
  const spent = customers.reduce((s, c) => s + Number(c.spent ?? 0), 0)
  const orders = customers.reduce((s, c) => s + Number(c.orders ?? 0), 0)
  autoTable(doc, {
    ...tableLook,
    startY: y,
    showFoot: 'lastPage',
    margin: { left: M, right: M, bottom: 22 },
    styles: { ...tableLook.styles, fontSize: 9 },
    head: [['#', 'Customer', 'Email and phone', 'Orders', 'Spent', 'Last order']],
    body: customers.map((c, n) => [n + 1, c.name, [c.email, c.phone].filter(Boolean).join('\n'), c.orders, rupees(c.spent ?? 0), c.lastOrder ? day(c.lastOrder) : 'No orders yet']),
    foot: [['', 'Total', '', orders, rupees(spent), '']],
    columnStyles: { 0: { cellWidth: 9 }, 1: { cellWidth: 36 }, 3: { halign: 'right', cellWidth: 16 }, 4: { halign: 'right', cellWidth: 26 }, 5: { cellWidth: 28 } },
    didParseCell: ({ section, column, cell }) => { if (section !== 'body' && (column.index === 3 || column.index === 4)) cell.styles.halign = 'right' },
  })
  footer(doc, `${shopName} · Spent counts orders that weren't cancelled · Keep this list private · Made ${madeOn()}`)
  doc.save(fileName(`${shopName} customers ${new Date().toISOString().slice(0, 10)}`))
}

const indiaToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })

/** The whole udhari (credit) book: everyone and what they owe, those who owe the most first. */
export async function downloadUdhariBook(people, shopName) {
  const { doc, autoTable } = await newDocument()
  const owing = people.filter((p) => Number(p.balance) > 0)
  const due = owing.reduce((s, p) => s + Number(p.balance), 0)
  const y = header(doc, shopName, 'Udhari book', [
    ['To collect', rupees(due)],
    ['People who owe', String(owing.length)],
    ['Made on', day(new Date().toISOString())],
  ])
  autoTable(doc, {
    ...tableLook,
    startY: y,
    showFoot: 'lastPage',
    margin: { left: M, right: M, bottom: 22 },
    head: [['#', 'Person', 'Mobile', 'Owes', 'Last entry']],
    body: people.map((p, n) => [
      n + 1,
      [p.name, p.note].filter(Boolean).join('\n'),
      p.phone ? `${p.phone.slice(0, 5)} ${p.phone.slice(5)}` : '',
      Number(p.balance) > 0 ? rupees(p.balance) : Number(p.balance) < 0 ? `${rupees(-p.balance)} advance` : 'Settled',
      p.lastDay ? day(`${p.lastDay}T00:00`) : '',
    ]),
    foot: [['', 'To collect', '', rupees(due), '']],
    columnStyles: { 0: { cellWidth: 9 }, 2: { cellWidth: 30 }, 3: { halign: 'right', cellWidth: 34 }, 4: { cellWidth: 30 } },
    didParseCell: ({ section, column, cell }) => { if (section !== 'body' && column.index === 3) cell.styles.halign = 'right' },
  })
  footer(doc, `${shopName} · Udhari book · Keep it private · Made ${madeOn()}`)
  doc.save(fileName(`${shopName} udhari ${indiaToday()}`))
}

/** One person's udhari statement: every entry, oldest first, with what they owed after each. Fit to send them. */
export async function downloadUdhariStatement(book, shopName) {
  const { doc, autoTable } = await newDocument()
  const { person, entries } = book
  const balance = Number(person.balance)
  let y = header(doc, shopName, 'Udhari statement', [
    ['For', person.name],
    ['Made on', day(new Date().toISOString())],
  ])
  y = block(doc, M, y, 'Customer', [person.name, person.phone && `Mobile ${person.phone.slice(0, 5)} ${person.phone.slice(5)}`, person.note], 110)
  const gave = entries.filter((e) => e.gave).reduce((s, e) => s + Number(e.amount), 0)
  const got = entries.filter((e) => !e.gave).reduce((s, e) => s + Number(e.amount), 0)
  autoTable(doc, {
    ...tableLook,
    startY: y + 4,
    margin: { left: M, right: M, bottom: 22 },
    head: [['Day', 'Entry', 'Credit given', 'Paid', 'Owes after']],
    body: [...entries].reverse().map((e) => [
      day(`${e.day}T00:00`),
      [e.gave ? 'Gave on credit' : 'Got payment', e.note].filter(Boolean).join('\n'),
      e.gave ? plain(e.amount) : '',
      e.gave ? '' : plain(e.amount),
      plain(e.balanceAfter),
    ]),
    columnStyles: { 0: { cellWidth: 28 }, 2: { halign: 'right', cellWidth: 28 }, 3: { halign: 'right', cellWidth: 28 }, 4: { halign: 'right', cellWidth: 30 } },
    didParseCell: ({ section, column, cell }) => { if (section === 'head' && column.index >= 2) cell.styles.halign = 'right' },
  })
  y = doc.lastAutoTable.finalY + 10
  if (y > height(doc) - 50) {
    doc.addPage()
    y = M + 4
  }
  sums(doc, y, [
    ['Credit given', rupees(gave)],
    ['Paid', rupees(got)],
    [balance < 0 ? 'Paid in advance' : 'Owes now', rupees(Math.abs(balance)), true],
  ])
  footer(doc, `${shopName} · Amounts in rupees · Made ${madeOn()}`)
  doc.save(fileName(`${shopName} udhari ${person.name} ${indiaToday()}`))
}
