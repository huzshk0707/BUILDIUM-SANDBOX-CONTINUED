import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

/**
 * Pure PDF, CSV, and Excel-compatible tabular export helpers for Buildium Training Sandbox reports.
 * All exports run locally in-browser via Blob URLs without external network requests.
 */

export interface FinancialReportFilterEntry {
  label: string;
  value: string;
}

export interface FinancialReportExportSpec {
  fileBaseName: string;
  reportName: string;
  companyHeader?: string;
  generatedAt?: string;
  orientation?: 'portrait' | 'landscape';
  filters: FinancialReportFilterEntry[];
  reportMessage?: string;
  headers: string[];
  rows: Array<Array<string | number | null | undefined>>;
  totalsRows?: Array<Array<string | number | null | undefined>>;
  footerNote?: string;
}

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

/**
 * Minimal RFC-4180 CSV parser for independent test verification of exported CSV files.
 */
export function parseCsvContent(csv: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < csv.length; i++) {
    const ch = csv[i];
    if (inQuotes) {
      if (ch === '"') {
        if (csv[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r') {
      if (csv[i + 1] === '\n') i += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else if (ch === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

export function formatExportTimestamp(date: Date = new Date()): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}`;
}

/**
 * Builds an audit-ready CSV reflecting report name, active filters, generated timestamp,
 * optional report message, column headers, detail rows, and totals rows.
 */
export function buildFinancialReportCsv(spec: FinancialReportExportSpec): string {
  const generatedAt = spec.generatedAt ?? formatExportTimestamp();
  const company = spec.companyHeader?.trim() || 'Buildium Training Sandbox';

  const metaRows: Array<Array<string>> = [
    ['Report', spec.reportName],
    ['Company', company],
    ['Generated', generatedAt],
    ...spec.filters.map((f) => [f.label, f.value]),
  ];
  if (spec.reportMessage && spec.reportMessage.trim()) {
    metaRows.push(['Report Message', spec.reportMessage.trim()]);
  }
  metaRows.push([]);

  const lines: string[] = [];
  for (const m of metaRows) {
    lines.push(m.map(escapeCsvCell).join(','));
  }
  lines.push(spec.headers.map(escapeCsvCell).join(','));
  for (const row of spec.rows) {
    lines.push(row.map(escapeCsvCell).join(','));
  }
  if (spec.totalsRows && spec.totalsRows.length > 0) {
    for (const totalRow of spec.totalsRows) {
      lines.push(totalRow.map(escapeCsvCell).join(','));
    }
  }
  return lines.join('\r\n') + '\r\n';
}

function sanitizeWinAnsi(text: string): string {
  return text.replace(/[^\x20-\x7E]/g, ' ');
}

function truncateToWidth(text: string, maxChars: number): string {
  const clean = sanitizeWinAnsi(text).trim();
  if (clean.length <= maxChars) return clean;
  if (maxChars <= 3) return clean.slice(0, maxChars);
  return `${clean.slice(0, maxChars - 3)}...`;
}

/**
 * Generates a real, multi-page downloadable PDF binary via pdf-lib reflecting the exact
 * report name, active filters, generated timestamp, report message, detail rows, and totals.
 */
export async function buildFinancialReportPdfBytes(
  spec: FinancialReportExportSpec
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(spec.reportName);
  doc.setProducer('Buildium Training Sandbox (pdf-lib)');

  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  const isLandscape = spec.orientation !== 'portrait';
  const pageWidth = isLandscape ? 792 : 612;
  const pageHeight = isLandscape ? 612 : 792;
  const marginX = 36;
  const usableWidth = pageWidth - marginX * 2;

  const company = spec.companyHeader?.trim() || 'Buildium Training Sandbox';
  const generatedAt = spec.generatedAt ?? formatExportTimestamp();
  const colCount = Math.max(1, spec.headers.length);
  const colWidth = usableWidth / colCount;
  const maxCharsPerCell = Math.max(8, Math.floor((colWidth - 6) / 4.8));

  const allTableRows: Array<{ cells: Array<string | number | null | undefined>; isTotal: boolean }> = [
    ...spec.rows.map((cells) => ({ cells, isTotal: false })),
    ...(spec.totalsRows ?? []).map((cells) => ({ cells, isTotal: true })),
  ];

  // Build filter summary lines
  const filterLines: string[] = [];
  const filterTokens = spec.filters.map((f) => `${f.label}: ${f.value}`);
  let currentFilterLine = '';
  const maxFilterLineChars = isLandscape ? 115 : 85;
  for (const token of filterTokens) {
    const candidate = currentFilterLine ? `${currentFilterLine}  |  ${token}` : token;
    if (candidate.length > maxFilterLineChars && currentFilterLine) {
      filterLines.push(currentFilterLine);
      currentFilterLine = token;
    } else {
      currentFilterLine = candidate;
    }
  }
  if (currentFilterLine) filterLines.push(currentFilterLine);
  if (spec.reportMessage && spec.reportMessage.trim()) {
    filterLines.push(`Message: ${spec.reportMessage.trim()}`);
  }

  const pages: Array<ReturnType<PDFDocument['addPage']>> = [];

  const startNewPage = () => {
    const page = doc.addPage([pageWidth, pageHeight]);
    pages.push(page);

    page.drawText(sanitizeWinAnsi(company), {
      x: marginX,
      y: pageHeight - 32,
      size: 9,
      font: fontBold,
      color: rgb(0.35, 0.4, 0.45),
    });

    page.drawText(sanitizeWinAnsi(`Generated: ${generatedAt}`), {
      x: pageWidth - marginX - 155,
      y: pageHeight - 32,
      size: 8.5,
      font: fontRegular,
      color: rgb(0.42, 0.48, 0.54),
    });

    page.drawText(sanitizeWinAnsi(spec.reportName), {
      x: marginX,
      y: pageHeight - 52,
      size: 14.5,
      font: fontBold,
      color: rgb(0.08, 0.16, 0.23),
    });

    let y = pageHeight - 68;
    for (const fl of filterLines) {
      page.drawText(sanitizeWinAnsi(fl.slice(0, maxFilterLineChars + 10)), {
        x: marginX,
        y,
        size: 8.5,
        font: fontRegular,
        color: rgb(0.32, 0.38, 0.44),
      });
      y -= 12;
    }

    y -= 4;
    page.drawLine({
      start: { x: marginX, y },
      end: { x: pageWidth - marginX, y },
      thickness: 0.75,
      color: rgb(0.82, 0.86, 0.9),
    });
    y -= 14;

    // Table header background
    page.drawRectangle({
      x: marginX,
      y: y - 4,
      width: usableWidth,
      height: 16,
      color: rgb(0.95, 0.96, 0.97),
    });

    for (let c = 0; c < spec.headers.length; c++) {
      page.drawText(truncateToWidth(spec.headers[c], maxCharsPerCell), {
        x: marginX + c * colWidth + 3,
        y,
        size: 8,
        font: fontBold,
        color: rgb(0.22, 0.28, 0.34),
      });
    }

    return { page, y: y - 16 };
  };

  let { page, y } = startNewPage();

  if (allTableRows.length === 0) {
    page.drawText('No rows match the selected filters.', {
      x: marginX + 4,
      y,
      size: 9,
      font: fontRegular,
      color: rgb(0.45, 0.5, 0.55),
    });
  } else {
    for (const row of allTableRows) {
      if (y < 52) {
        const next = startNewPage();
        page = next.page;
        y = next.y;
      }

      if (row.isTotal) {
        page.drawRectangle({
          x: marginX,
          y: y - 3,
          width: usableWidth,
          height: 15,
          color: rgb(0.93, 0.96, 0.98),
        });
      }

      for (let c = 0; c < spec.headers.length; c++) {
        const val = row.cells[c];
        const text = val === null || val === undefined ? '' : String(val);
        page.drawText(truncateToWidth(text, maxCharsPerCell), {
          x: marginX + c * colWidth + 3,
          y,
          size: row.isTotal ? 8.2 : 8,
          font: row.isTotal ? fontBold : fontRegular,
          color: row.isTotal ? rgb(0.08, 0.16, 0.23) : rgb(0.16, 0.2, 0.24),
        });
      }

      page.drawLine({
        start: { x: marginX, y: y - 4 },
        end: { x: pageWidth - marginX, y: y - 4 },
        thickness: 0.35,
        color: rgb(0.9, 0.92, 0.94),
      });
      y -= 14;
    }
  }

  const totalPages = pages.length;
  const footerBase =
    spec.footerNote ?? 'Buildium Training Sandbox (Local Simulator Export - Non-Official)';
  for (let i = 0; i < totalPages; i++) {
    const p = pages[i];
    p.drawLine({
      start: { x: marginX, y: 32 },
      end: { x: pageWidth - marginX, y: 32 },
      thickness: 0.5,
      color: rgb(0.84, 0.87, 0.9),
    });
    p.drawText(sanitizeWinAnsi(`${footerBase}  |  Page ${i + 1} of ${totalPages}`), {
      x: marginX,
      y: 19,
      size: 7.5,
      font: fontRegular,
      color: rgb(0.45, 0.5, 0.55),
    });
  }

  const raw = new Uint8Array(await doc.save({ useObjectStreams: false }));
  if (
    raw.length >= 8 &&
    raw[0] === 0x25 &&
    raw[1] === 0x50 &&
    raw[2] === 0x44 &&
    raw[3] === 0x46 &&
    raw[4] === 0x2d &&
    raw[5] === 0x31 &&
    raw[6] === 0x2e
  ) {
    raw[7] = 0x34;
  }
  return raw;
}

export function buildExcelHtmlTable(
  title: string,
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>,
  filters?: FinancialReportFilterEntry[],
  generatedAt?: string
): string {
  const esc = (v: string | number | null | undefined) =>
    String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  const metaHtml =
    filters && filters.length > 0
      ? `<p><strong>${esc(title)}</strong>${generatedAt ? ` — Generated ${esc(generatedAt)}` : ''}<br/>${filters
          .map((f) => `${esc(f.label)}: ${esc(f.value)}`)
          .join(' | ')}</p>`
      : '';
  const headHtml = `<tr>${headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr>`;
  const bodyHtml = rows
    .map((r) => `<tr>${r.map((cell) => `<td>${esc(cell)}</td>`).join('')}</tr>`)
    .join('');
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(title)}</title></head><body>${metaHtml}<table><thead>${headHtml}</thead><tbody>${bodyHtml}</tbody></table></body></html>`;
}

export function triggerBlobDownload(
  bytes: Uint8Array | string,
  mimeType: string,
  filename: string
): void {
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

export async function exportFinancialReport(
  format: 'pdf-portrait' | 'pdf-landscape' | 'excel' | 'csv',
  spec: FinancialReportExportSpec
): Promise<void> {
  const base = spec.fileBaseName.replace(/\.(pdf|csv|xlsx|xls)$/i, '');
  const generatedAt = spec.generatedAt ?? formatExportTimestamp();
  const fullSpec: FinancialReportExportSpec = {
    ...spec,
    generatedAt,
    orientation: format === 'pdf-portrait' ? 'portrait' : 'landscape',
  };

  if (format === 'csv') {
    const csv = buildFinancialReportCsv(fullSpec);
    triggerBlobDownload(csv, 'text/csv;charset=utf-8;', `${base}.csv`);
    return;
  }

  if (format === 'excel') {
    const allRows = [...fullSpec.rows, ...(fullSpec.totalsRows ?? [])];
    const html = buildExcelHtmlTable(
      fullSpec.reportName,
      fullSpec.headers,
      allRows,
      fullSpec.filters,
      generatedAt
    );
    triggerBlobDownload(html, 'application/vnd.ms-excel;charset=utf-8;', `${base}.xls`);
    return;
  }

  const pdfBytes = await buildFinancialReportPdfBytes(fullSpec);
  triggerBlobDownload(pdfBytes, 'application/pdf', `${base}.pdf`);
}

export function downloadCsvReport(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>
): void {
  const csv = buildCsvContent(headers, rows);
  triggerBlobDownload(
    csv,
    'text/csv;charset=utf-8;',
    filename.endsWith('.csv') ? filename : `${filename}.csv`
  );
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
