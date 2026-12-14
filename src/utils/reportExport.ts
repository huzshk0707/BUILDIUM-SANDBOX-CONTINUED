/**
 * Pure CSV / Excel-compatible tabular export helpers for Buildium Training Sandbox reports and registers.
 * All exports run locally in-browser via Blob URLs without external network requests.
 */

export function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  const text = String(value);
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function buildCsvContent(
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>
): string {
  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const row of rows) {
    lines.push(row.map(escapeCsvCell).join(','));
  }
  return lines.join('\r\n') + '\r\n';
}

export function buildExcelHtmlTable(
  title: string,
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>
): string {
  const esc = (v: string | number | null | undefined) =>
    String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  const headHtml = `<tr>${headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr>`;
  const bodyHtml = rows
    .map((r) => `<tr>${r.map((cell) => `<td>${esc(cell)}</td>`).join('')}</tr>`)
    .join('');
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(title)}</title></head><body><table><thead>${headHtml}</thead><tbody>${bodyHtml}</tbody></table></body></html>`;
}

export function triggerBlobDownload(bytes: Uint8Array | string, mimeType: string, filename: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blobPart: BlobPart =
    typeof bytes === 'string'
      ? bytes
      : (bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
  const blob = new Blob([blobPart], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadCsvReport(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>
): void {
  const csv = buildCsvContent(headers, rows);
  triggerBlobDownload(csv, 'text/csv;charset=utf-8;', filename.endsWith('.csv') ? filename : `${filename}.csv`);
}

export function downloadExcelReport(
  filename: string,
  title: string,
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>
): void {
  const html = buildExcelHtmlTable(title, headers, rows);
  triggerBlobDownload(
    html,
    'application/vnd.ms-excel;charset=utf-8;',
    filename.endsWith('.xls') ? filename : `${filename}.xls`
  );
}

export const downloadExcelHtmlReport = downloadExcelReport;
