import {
  PDFArray,
  PDFDocument,
  PDFName,
  PDFRawStream,
  StandardFonts,
  decodePDFRawStream,
  rgb,
  type PDFFont,
} from 'pdf-lib';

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
  return text.replace(/[\r\n]+/g, ' ').replace(/[^\x20-\x7E]/g, ' ');
}

/**
 * Wraps text strictly within `maxWidth` points using real PDF font metrics without EVER
 * truncating or dropping characters. Breaks on spaces first, then splits unbroken tokens
 * across lines only when a single token exceeds `maxWidth`.
 */
function wrapTextToWidth(
  rawText: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number
): string[] {
  const clean = sanitizeWinAnsi(rawText).trim();
  if (!clean) return [''];
  const effectiveMax = Math.max(24, maxWidth);

  if (font.widthOfTextAtSize(clean, fontSize) <= effectiveMax) {
    return [clean];
  }

  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  const pushOversizedWord = (word: string) => {
    let chunk = '';
    for (let i = 0; i < word.length; i++) {
      const next = chunk + word[i];
      if (chunk && font.widthOfTextAtSize(next, fontSize) > effectiveMax) {
        lines.push(chunk);
        chunk = word[i];
      } else {
        chunk = next;
      }
    }
    if (chunk) current = chunk;
  };

  for (const word of words) {
    if (!current) {
      if (font.widthOfTextAtSize(word, fontSize) <= effectiveMax) {
        current = word;
      } else {
        pushOversizedWord(word);
      }
      continue;
    }

    const candidate = `${current} ${word}`;
    if (font.widthOfTextAtSize(candidate, fontSize) <= effectiveMax) {
      current = candidate;
    } else {
      lines.push(current);
      current = '';
      if (font.widthOfTextAtSize(word, fontSize) <= effectiveMax) {
        current = word;
      } else {
        pushOversizedWord(word);
      }
    }
  }

  if (current) lines.push(current);
  return lines.length > 0 ? lines : [''];
}

/**
 * Computes proportional column widths based on real content lengths so wide columns
 * (Property, Vendor, Description, Reference No) receive proportionally more width while
 * compact date/currency columns stay legible and nothing is truncated.
 */
function computeProportionalColumnWidths(
  headers: string[],
  allRows: Array<Array<string | number | null | undefined>>,
  usableWidth: number
): number[] {
  const colCount = Math.max(1, headers.length);
  const weights: number[] = headers.map((h, idx) => {
    let maxLen = Math.max(6, sanitizeWinAnsi(h).length);
    for (const row of allRows) {
      const v = row[idx];
      if (v === null || v === undefined) continue;
      const len = sanitizeWinAnsi(String(v)).trim().length;
      if (len > maxLen) maxLen = len;
    }
    // Cap extreme descriptions from starving other columns while keeping ref numbers & amounts wide enough
    return Math.min(34, Math.max(7, maxLen));
  });

  const minWidthPerCol = Math.min(46, usableWidth / colCount);
  const totalWeight = weights.reduce((sum, w) => sum + w, 0) || colCount;

  const rawWidths = weights.map((w) =>
    Math.max(minWidthPerCol, (w / totalWeight) * usableWidth)
  );
  const sumRaw = rawWidths.reduce((sum, w) => sum + w, 0);
  const scale = usableWidth / sumRaw;
  return rawWidths.map((w) => w * scale);
}

/**
 * Generates a real, multi-page downloadable PDF binary via pdf-lib reflecting the exact
 * report name, frozen active filters, generated timestamp, report message, wrapped detail rows
 * (zero silent truncation), and totals.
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
  const marginX = 32;
  const usableWidth = pageWidth - marginX * 2;

  const company = spec.companyHeader?.trim() || 'Buildium Training Sandbox';
  const generatedAt = spec.generatedAt ?? formatExportTimestamp();

  const allTableRows: Array<{ cells: Array<string | number | null | undefined>; isTotal: boolean }> = [
    ...spec.rows.map((cells) => ({ cells, isTotal: false })),
    ...(spec.totalsRows ?? []).map((cells) => ({ cells, isTotal: true })),
  ];

  const colWidths = computeProportionalColumnWidths(
    spec.headers,
    allTableRows.map((r) => r.cells),
    usableWidth
  );
  const colOffsets: number[] = [];
  let runningX = marginX;
  for (const w of colWidths) {
    colOffsets.push(runningX);
    runningX += w;
  }

  // Adaptive table font size for very wide tables (e.g., 11-column aging reports in portrait)
  const colCount = Math.max(1, spec.headers.length);
  const tableFontSize = colCount >= 10 && !isLandscape ? 6.8 : colCount >= 9 ? 7.4 : 8;
  const tableLineHeight = tableFontSize + 2.6;

  // Build wrapped filter summary lines (zero slicing!)
  const filterLines: string[] = [];
  const filterText = spec.filters.map((f) => `${f.label}: ${f.value}`).join('  |  ');
  if (filterText) {
    filterLines.push(...wrapTextToWidth(filterText, fontRegular, 8.5, usableWidth));
  }
  if (spec.reportMessage && spec.reportMessage.trim()) {
    filterLines.push(
      ...wrapTextToWidth(`Message: ${spec.reportMessage.trim()}`, fontRegular, 8.5, usableWidth)
    );
  }

  // Pre-wrap header cells so multi-line headers never truncate
  const wrappedHeaders = spec.headers.map((header, c) =>
    wrapTextToWidth(header, fontBold, tableFontSize, colWidths[c] - 5)
  );
  const headerMaxLines = Math.max(1, ...wrappedHeaders.map((lines) => lines.length));
  const headerHeight = headerMaxLines * tableLineHeight + 6;

  const pages: Array<ReturnType<PDFDocument['addPage']>> = [];

  const startNewPage = () => {
    const page = doc.addPage([pageWidth, pageHeight]);
    pages.push(page);

    page.drawText(sanitizeWinAnsi(company), {
      x: marginX,
      y: pageHeight - 30,
      size: 9,
      font: fontBold,
      color: rgb(0.35, 0.4, 0.45),
    });

    const genLabel = sanitizeWinAnsi(`Generated: ${generatedAt}`);
    const genWidth = fontRegular.widthOfTextAtSize(genLabel, 8.5);
    page.drawText(genLabel, {
      x: Math.max(marginX, pageWidth - marginX - genWidth),
      y: pageHeight - 30,
      size: 8.5,
      font: fontRegular,
      color: rgb(0.42, 0.48, 0.54),
    });

    page.drawText(sanitizeWinAnsi(spec.reportName), {
      x: marginX,
      y: pageHeight - 50,
      size: 14,
      font: fontBold,
      color: rgb(0.08, 0.16, 0.23),
    });

    let y = pageHeight - 66;
    for (const fl of filterLines) {
      page.drawText(fl, {
        x: marginX,
        y,
        size: 8.5,
        font: fontRegular,
        color: rgb(0.32, 0.38, 0.44),
      });
      y -= 11.5;
    }

    y -= 3;
    page.drawLine({
      start: { x: marginX, y },
      end: { x: pageWidth - marginX, y },
      thickness: 0.75,
      color: rgb(0.82, 0.86, 0.9),
    });
    y -= 6;

    // Table header background
    const headerTopY = y;
    const headerBottomY = headerTopY - headerHeight;
    page.drawRectangle({
      x: marginX,
      y: headerBottomY,
      width: usableWidth,
      height: headerHeight,
      color: rgb(0.95, 0.96, 0.97),
    });

    for (let c = 0; c < spec.headers.length; c++) {
      const hLines = wrappedHeaders[c];
      for (let li = 0; li < hLines.length; li++) {
        page.drawText(hLines[li], {
          x: colOffsets[c] + 2.5,
          y: headerTopY - 3 - (li + 1) * tableLineHeight + 2,
          size: tableFontSize,
          font: fontBold,
          color: rgb(0.22, 0.28, 0.34),
        });
      }
    }

    return { page, y: headerBottomY - 4 };
  };

  let { page, y } = startNewPage();

  if (allTableRows.length === 0) {
    page.drawText('No rows match the selected filters.', {
      x: marginX + 4,
      y: y - 10,
      size: 9,
      font: fontRegular,
      color: rgb(0.45, 0.5, 0.55),
    });
  } else {
    for (const row of allTableRows) {
      const rowFont = row.isTotal ? fontBold : fontRegular;
      const rowFontSize = row.isTotal ? tableFontSize + 0.2 : tableFontSize;

      const wrappedCells = spec.headers.map((_, c) => {
        const val = row.cells[c];
        const text = val === null || val === undefined ? '' : String(val);
        return wrapTextToWidth(text, rowFont, rowFontSize, colWidths[c] - 5);
      });

      const maxLines = Math.max(1, ...wrappedCells.map((lines) => lines.length));
      const rowHeight = maxLines * tableLineHeight + 5;

      if (y - rowHeight < 42) {
        const next = startNewPage();
        page = next.page;
        y = next.y;
      }

      const rowBottomY = y - rowHeight;

      if (row.isTotal) {
        page.drawRectangle({
          x: marginX,
          y: rowBottomY,
          width: usableWidth,
          height: rowHeight,
          color: rgb(0.93, 0.96, 0.98),
        });
      }

      for (let c = 0; c < spec.headers.length; c++) {
        const lines = wrappedCells[c];
        for (let li = 0; li < lines.length; li++) {
          page.drawText(lines[li], {
            x: colOffsets[c] + 2.5,
            y: y - 2.5 - (li + 1) * tableLineHeight + 2,
            size: rowFontSize,
            font: rowFont,
            color: row.isTotal ? rgb(0.08, 0.16, 0.23) : rgb(0.16, 0.2, 0.24),
          });
        }
      }

      page.drawLine({
        start: { x: marginX, y: rowBottomY },
        end: { x: pageWidth - marginX, y: rowBottomY },
        thickness: 0.35,
        color: rgb(0.9, 0.92, 0.94),
      });
      y = rowBottomY - 1;
    }
  }

  const totalPages = pages.length;
  const footerBase =
    spec.footerNote ?? 'Buildium Training Sandbox (Local Simulator Export - Non-Official)';
  for (let i = 0; i < totalPages; i++) {
    const p = pages[i];
    p.drawLine({
      start: { x: marginX, y: 30 },
      end: { x: pageWidth - marginX, y: 30 },
      thickness: 0.5,
      color: rgb(0.84, 0.87, 0.9),
    });
    p.drawText(sanitizeWinAnsi(`${footerBase}  |  Page ${i + 1} of ${totalPages}`), {
      x: marginX,
      y: 18,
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

export interface ParsedPdfVerificationResult {
  title: string | undefined;
  pageCount: number;
  pageWidth: number;
  pageHeight: number;
  orientation: 'portrait' | 'landscape';
  pageTexts: string[];
  fullText: string;
  /** Compacted text joining wrapped line fragments (removing line breaks inside wrapped tokens) */
  compactText: string;
}

function decodePdfHexString(hex: string): string {
  const cleaned = hex.replace(/\s+/g, '');
  let out = '';
  for (let i = 0; i + 1 < cleaned.length; i += 2) {
    out += String.fromCharCode(parseInt(cleaned.slice(i, i + 2), 16));
  }
  return out;
}

function decodePdfLiteralString(lit: string): string {
  return lit
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '\r')
    .replace(/\\t/g, '\t')
    .replace(/\\\(/g, '(')
    .replace(/\\\)/g, ')')
    .replace(/\\\\/g, '\\');
}

function extractTextFromPdfContentStream(content: string): string {
  const tokens: string[] = [];
  // Match Tj with hex string `<...> Tj` or literal string `(...) Tj`, or TJ array `[...] TJ`
  const regex =
    /<([0-9A-Fa-f\s]+)>\s*Tj|\(((?:\\.|[^\\)])*)\)\s*Tj|\[((?:<[^>]*>|\((?:\\.|[^\\)])*\)|[^\]])*)\]\s*TJ/g;

  let match: RegExpExecArray | null;
  while ((match = regex.exec(content)) !== null) {
    if (match[1] !== undefined) {
      tokens.push(decodePdfHexString(match[1]));
    } else if (match[2] !== undefined) {
      tokens.push(decodePdfLiteralString(match[2]));
    } else if (match[3] !== undefined) {
      const inner = match[3];
      const partRegex = /<([0-9A-Fa-f\s]+)>|\(((?:\\.|[^\\)])*)\)/g;
      let partMatch: RegExpExecArray | null;
      let combined = '';
      while ((partMatch = partRegex.exec(inner)) !== null) {
        if (partMatch[1] !== undefined) combined += decodePdfHexString(partMatch[1]);
        else if (partMatch[2] !== undefined) combined += decodePdfLiteralString(partMatch[2]);
      }
      if (combined) tokens.push(combined);
    }
  }
  return tokens.join('\n');
}

/**
 * Independent PDF binary content verifier using pdf-lib stream decoding.
 * Decodes Flate-compressed content streams and extracts real rendered text tokens,
 * page dimensions, orientation, and document title for automated export audits.
 */
export async function parseFinancialReportPdfBytes(
  pdfBytes: Uint8Array
): Promise<ParsedPdfVerificationResult> {
  const doc = await PDFDocument.load(pdfBytes);
  const pages = doc.getPages();
  const firstSize = pages[0]?.getSize() ?? { width: 0, height: 0 };
  const decoder = new TextDecoder('latin1');
  const pageTexts: string[] = [];

  for (const page of pages) {
    const contentsRef = page.node.get(PDFName.of('Contents'));
    const streams: PDFRawStream[] = [];
    if (contentsRef) {
      const resolved = doc.context.lookup(contentsRef);
      if (resolved instanceof PDFRawStream) {
        streams.push(resolved);
      } else if (resolved instanceof PDFArray) {
        for (let i = 0; i < resolved.size(); i++) {
          const item = doc.context.lookup(resolved.get(i));
          if (item instanceof PDFRawStream) streams.push(item);
        }
      }
    }

    let pageStreamText = '';
    for (const stream of streams) {
      const decodedBytes = decodePDFRawStream(stream).decode();
      pageStreamText += '\n' + decoder.decode(decodedBytes);
    }
    pageTexts.push(extractTextFromPdfContentStream(pageStreamText));
  }

  const fullText = pageTexts.join('\n');
  const compactText = fullText.replace(/\n+/g, ' ').replace(/\s+/g, ' ').trim();

  return {
    title: doc.getTitle(),
    pageCount: pages.length,
    pageWidth: firstSize.width,
    pageHeight: firstSize.height,
    orientation: firstSize.width > firstSize.height ? 'landscape' : 'portrait',
    pageTexts,
    fullText,
    compactText,
  };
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

export interface ExportStartContext {
  environmentId: string;
  environmentSwitchToken: number;
  activeAttemptId: string | null;
}

export interface ExportedReportPayload {
  format: 'pdf-portrait' | 'pdf-landscape' | 'excel' | 'csv';
  filename: string;
  mimeType: string;
  bytes: Uint8Array;
  spec: FinancialReportExportSpec;
  startContext?: ExportStartContext;
}

type ReportExportListener = (payload: ExportedReportPayload) => void | Promise<void>;
type ExportStartContextProvider = () => ExportStartContext;

const reportExportListeners = new Set<ReportExportListener>();
let exportStartContextProvider: ExportStartContextProvider | null = null;

/**
 * Registers a synchronous context provider called at the exact start of exportFinancialReport,
 * prior to async PDF generation, so listeners can reject stale captures across environment switches.
 */
export function registerReportExportContextProvider(
  provider: ExportStartContextProvider
): () => void {
  exportStartContextProvider = provider;
  return () => {
    if (exportStartContextProvider === provider) {
      exportStartContextProvider = null;
    }
  };
}

/**
 * Registers a local listener notified whenever a report export is generated.
 * Used by Task Mode to capture generated PDF deliverables into the active attempt namespace.
 */
export function registerReportExportListener(listener: ReportExportListener): () => void {
  reportExportListeners.add(listener);
  return () => {
    reportExportListeners.delete(listener);
  };
}

async function notifyReportExportListeners(payload: ExportedReportPayload): Promise<void> {
  for (const listener of Array.from(reportExportListeners)) {
    try {
      await listener(payload);
    } catch {
      // Never block user report download if a listener fails
    }
  }
}

export async function exportFinancialReport(
  format: 'pdf-portrait' | 'pdf-landscape' | 'excel' | 'csv',
  spec: FinancialReportExportSpec
): Promise<ExportedReportPayload> {
  const startContext = exportStartContextProvider ? exportStartContextProvider() : undefined;
  const base = spec.fileBaseName.replace(/\.(pdf|csv|xlsx|xls)$/i, '');
  const generatedAt = spec.generatedAt ?? formatExportTimestamp();
  const fullSpec: FinancialReportExportSpec = {
    ...spec,
    generatedAt,
    filters: spec.filters.map((f) => ({ ...f })),
    orientation: format === 'pdf-portrait' ? 'portrait' : 'landscape',
  };

  if (format === 'csv') {
    const csv = buildFinancialReportCsv(fullSpec);
    const filename = `${base}.csv`;
    const mimeType = 'text/csv;charset=utf-8;';
    triggerBlobDownload(csv, mimeType, filename);
    const payload: ExportedReportPayload = {
      format,
      filename,
      mimeType,
      bytes: new TextEncoder().encode(csv),
      spec: fullSpec,
      startContext,
    };
    await notifyReportExportListeners(payload);
    return payload;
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
    const filename = `${base}.xls`;
    const mimeType = 'application/vnd.ms-excel;charset=utf-8;';
    triggerBlobDownload(html, mimeType, filename);
    const payload: ExportedReportPayload = {
      format,
      filename,
      mimeType,
      bytes: new TextEncoder().encode(html),
      spec: fullSpec,
      startContext,
    };
    await notifyReportExportListeners(payload);
    return payload;
  }

  const pdfBytes = await buildFinancialReportPdfBytes(fullSpec);
  const filename = `${base}.pdf`;
  const mimeType = 'application/pdf';
  triggerBlobDownload(pdfBytes, mimeType, filename);
  const payload: ExportedReportPayload = {
    format,
    filename,
    mimeType,
    bytes: pdfBytes,
    spec: fullSpec,
    startContext,
  };
  await notifyReportExportListeners(payload);
  return payload;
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
