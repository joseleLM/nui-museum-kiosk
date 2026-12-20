// Registro común de acciones aceptadas. Solo app.js llama a logEvent en la aplicación.
const events = []

export function logEvent(eventName, source) {
  events.push([new Date().toISOString(), eventName, source])
}

export function downloadCSV(name, rows) {
  const cell = value => {
    const text = String(value ?? '')
    const safe = /^\s*[=+@-]/.test(text) ? "'" + text : text
    return '"' + safe.replaceAll('"', '""') + '"'
  }
  const csv = rows.map(row => row.map(cell).join(';')).join('\r\n')
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name + '-' + Date.now() + '.csv'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}

export function exportCSV() {
  downloadCSV('eventos-museo', [['hora_utc', 'evento', 'origen'], ...events])
}
