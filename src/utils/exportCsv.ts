import { downloadFile } from './downloadFile'

export type CsvCell = string | number | boolean | null | undefined

function escapeCell(value: CsvCell): string {
  if (value == null) return ''
  const raw = typeof value === 'number' ? String(value).replace('.', ',') : String(value)
  // Keep user-entered text literal when a spreadsheet opens the export.
  const safe = typeof value === 'string' && /^(?:[\t\r\n]|\s*[=+\-@])/.test(raw) ? `'${raw}` : raw
  return /[;"\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe
}

export function downloadCsv(
  filename: string,
  headers: readonly string[],
  rows: readonly (readonly CsvCell[])[],
): void {
  const body = [headers, ...rows].map(row => row.map(escapeCell).join(';')).join('\r\n')
  const file = new Blob(['\uFEFF', body], { type: 'text/csv;charset=utf-8' })
  downloadFile(/\.csv$/i.test(filename) ? filename : `${filename}.csv`, file)
}
