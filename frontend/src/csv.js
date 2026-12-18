/** Reads CSV text (as Excel or Google Sheets save it) into rows of cells. Handles quotes, commas and line breaks inside quotes. */
export function parseCsv(text) {
  text = text.replace(/^\uFEFF/, '')
  // Excel in some regions separates with semicolons; pick whichever the first line uses more.
  const firstLine = text.slice(0, text.search(/\r?\n|$/))
  const sep = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ';' : ','
  const rows = []
  let row = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"'
        i++
      } else if (ch === '"') quoted = false
      else cell += ch
    } else if (ch === '"' && cell === '') quoted = true
    else if (ch === sep) {
      row.push(cell)
      cell = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else cell += ch
  }
  if (cell !== '' || row.length) {
    row.push(cell)
    rows.push(row)
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ''))
}

/** Turns rows of cells into CSV text that Excel opens with Hindi and the ₹ sign intact. */
export function toCsv(rows) {
  const cell = (v) => {
    let s = v == null ? '' : String(v)
    // Stops Excel running a cell such as =HYPERLINK(...) as a formula. readCell takes the ' off again.
    if (/^[=+@]/.test(s)) s = `'${s}`
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  return '\uFEFF' + rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n'
}

/** One cell as typed, without the guard toCsv adds. */
export const readCell = (s) => (s ?? '').trim().replace(/^'(?=[=+@])/, '')

export function downloadText(text, fileName, type = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
