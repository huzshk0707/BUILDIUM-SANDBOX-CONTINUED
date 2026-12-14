import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import JSZip from 'jszip';
import type {
  BankTransaction,
  BatchedPerReportFilter,
  BatchedPropertyArtifact,
  BatchedReportAttachment,
  BatchedReportItem,
  ImmutablePdfPageSnapshot,
  Lease,
  Property,
  RentalOwner,
  ReportSettingsState,
  SharedOwnerFile,
  Unit,
  Vendor,
  VendorBill,
} from '../types/domain';
import { getMc101InvoiceBytes, MC101_INVOICE_FILENAME } from '../data/mc101InvoiceBytes';
import {
  computeSha256Hex,
  deleteArtifactBytes,
  loadAndVerifyArtifactBytes,
  loadArtifactBytes,
  saveArtifactBytes,
  type VerifiedArtifactResult,
} from './documentBlobStore';
import {
  computeIncomeStatementDetailed,
  computeRentalOwnerStatement,
  getOwnerAuthorizedBatchProperties,
} from './trainingAccounting';

export interface PdfPageContent {
  title: string;
  subtitle?: string;
  headerCompany: string;
  lines: string[];
  footerNote?: string;
  isEmbeddedAttachment?: boolean;
  attachmentName?: string;
}

export interface BatchBuildContext {
  properties: Property[];
  units: Unit[];
  leases: Lease[];
  vendorBills: VendorBill[];
  vendors: Vendor[];
  bankTransactions: BankTransaction[];
  reportSettings: ReportSettingsState;
}

const MAX_ATTACHMENT_BYTES = 12 * 1024 * 1024; // 12 MB (matching Buildium Step 4)

function sanitizeWinAnsi(text: string): string {
  return text.replace(/[^\x20-\x7E]/g, ' ');
}

function escapePdfText(text: string): string {
  return sanitizeWinAnsi(text)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function formatMoney(val: number): string {
  const sign = val < 0 ? '-' : '';
  return `${sign}$${Math.abs(val).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function resolveHeaderCompany(reportSettings: ReportSettingsState): string {
  if (reportSettings.mode === 'custom') {
    const joined = reportSettings.lines.filter(Boolean).join(' | ');
    if (joined) return joined;
  }
  return reportSettings.accountName || 'Buildium Training Sandbox';
}

export function resolveReportFilter(
  batch: BatchedReportItem,
  slug: string
): BatchedPerReportFilter {
  const custom = batch.reportConfigs?.[slug];
  if (custom) return custom;
  return {
    dateRange: 'Last Month',
    fromDate: batch.fromDate,
    toDate: batch.toDate,
    basis: batch.basis,
    includeTransactionDetails: batch.includeTransactionDetails,
    displayBy: 'Date',
    reportMessage: '',
  };
}

/**
 * Synchronous lightweight `%PDF-1.4` generator preserved for individual report exports
 * and existing unit tests.
 */
export function generatePdfBytes(pages: PdfPageContent[]): Uint8Array {
  const safePages: PdfPageContent[] =
    pages.length > 0
      ? pages
      : [
          {
            title: 'Buildium Training Sandbox Report',
            headerCompany: 'Buildium Training Sandbox',
            lines: ['No pages supplied.'],
          },
        ];

  const encoder = new TextEncoder();
  const objects: string[] = [];

  objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  const pageObjStart = 4;
  const kidRefs: string[] = [];
  for (let i = 0; i < safePages.length; i++) {
    kidRefs.push(`${pageObjStart + i * 2} 0 R`);
  }
  objects.push(
    `2 0 obj\n<< /Type /Pages /Kids [${kidRefs.join(' ')}] /Count ${safePages.length} >>\nendobj\n`
  );
  objects.push(
    '3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n'
  );

  for (let i = 0; i < safePages.length; i++) {
    const page = safePages[i];
    const pageObjNum = pageObjStart + i * 2;
    const contentObjNum = pageObjNum + 1;

    const ops: string[] = [];
    ops.push('BT', '/F1 9 Tf', '48 756 Td', `(${escapePdfText(page.headerCompany)}) Tj`, 'ET');
    ops.push('BT', '/F1 15 Tf', '48 732 Td', `(${escapePdfText(page.title)}) Tj`, 'ET');
    if (page.subtitle) {
      ops.push('BT', '/F1 10 Tf', '48 714 Td', `(${escapePdfText(page.subtitle)}) Tj`, 'ET');
    }
    ops.push('0.75 w 48 704 m 564 704 l S');

    let y = 684;
    for (const rawLine of page.lines) {
      if (y < 58) break;
      ops.push(
        'BT',
        '/F1 9.5 Tf',
        `48 ${y} Td`,
        `(${escapePdfText(rawLine.slice(0, 96))}) Tj`,
        'ET'
      );
      y -= 14;
    }

    const footer =
      page.footerNote ||
      `Buildium Training Sandbox (Independent Training Simulator) - Page ${i + 1} of ${safePages.length}`;
    ops.push('0.5 w 48 44 m 564 44 l S');
    ops.push('BT', '/F1 8 Tf', '48 30 Td', `(${escapePdfText(footer)}) Tj`, 'ET');

    const streamStr = ops.join('\n') + '\n';
    const streamLen = encoder.encode(streamStr).length;

    objects.push(
      `${pageObjNum} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentObjNum} 0 R >>\nendobj\n`
    );
    objects.push(
      `${contentObjNum} 0 obj\n<< /Length ${streamLen} >>\nstream\n${streamStr}endstream\nendobj\n`
    );
  }

  const header = '%PDF-1.4\n';
  const chunks: Uint8Array[] = [encoder.encode(header)];
  let offset = chunks[0].length;
  const xrefOffsets: number[] = [0];

  for (const obj of objects) {
    xrefOffsets.push(offset);
    const bytes = encoder.encode(obj);
    chunks.push(bytes);
    offset += bytes.length;
  }

  const xrefStart = offset;
  let xref = `xref\n0 ${objects.length + 1}\n`;
  xref += '0000000000 65535 f \n';
  for (let i = 1; i < xrefOffsets.length; i++) {
    xref += `${String(xrefOffsets[i]).padStart(10, '0')} 00000 n \n`;
  }

  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  chunks.push(encoder.encode(xref + trailer));

  const totalLen = chunks.reduce((s, c) => s + c.length, 0);
  const out = new Uint8Array(totalLen);
  let pos = 0;
  for (const chunk of chunks) {
    out.set(chunk, pos);
    pos += chunk.length;
  }
  return out;
}

/**
 * IEEE 802.3 CRC-32 checksum used by synchronous ZIP helper.
 */
const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export interface ZipFileEntry {
  name: string;
  data: Uint8Array;
}

export function generateZipBytes(entries: ZipFileEntry[]): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const data = entry.data;
    const checksum = crc32(data);

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0x5981, true);
    lv.setUint32(14, checksum, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, data);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5981, true);
    cv.setUint32(16, checksum, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + data.length;
  }

  const centralDirStart = offset;
  const centralDirSize = centralParts.reduce((s, c) => s + c.length, 0);

  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralDirSize, true);
  ev.setUint32(16, centralDirStart, true);
  ev.setUint16(20, 0, true);

  const all = [...localParts, ...centralParts, eocd];
  const totalLen = all.reduce((s, a) => s + a.length, 0);
  const out = new Uint8Array(totalLen);
  let pos = 0;
  for (const part of all) {
    out.set(part, pos);
    pos += part.length;
  }
  return out;
}

/**
 * Strictly validates an uploaded attachment file before accepting it into a batched report.
 * Only genuine, parseable PDF files up to 12 MB are accepted (matching Buildium Step 4).
 */
export async function validatePdfAttachmentBytes(
  fileName: string,
  bytes: Uint8Array
): Promise<
  | { valid: true; pageCount: number; sizeBytes: number }
  | { valid: false; error: string }
> {
  if (!fileName.toLowerCase().endsWith('.pdf')) {
    return {
      valid: false,
      error: `Unsupported file format "${fileName}". Only .pdf files are supported for batched report attachments.`,
    };
  }
  if (!bytes || bytes.length === 0) {
    return {
      valid: false,
      error: `File "${fileName}" is empty and cannot be attached.`,
    };
  }
  if (bytes.length > MAX_ATTACHMENT_BYTES) {
    return {
      valid: false,
      error: `File "${fileName}" exceeds the 12 MB maximum attachment size.`,
    };
  }

  try {
    const parsed = await PDFDocument.load(bytes, { ignoreEncryption: false });
    const pageCount = parsed.getPageCount();
    if (pageCount < 1) {
      return {
        valid: false,
        error: `PDF file "${fileName}" contains 0 pages.`,
      };
    }
    return {
      valid: true,
      pageCount,
      sizeBytes: bytes.length,
    };
  } catch {
    return {
      valid: false,
      error: `Invalid or corrupted PDF file "${fileName}". Upload a valid unencrypted .pdf document.`,
    };
  }
}

/**
 * Resolves the REAL binary PDF bytes for an attachment (from IndexedDB/memory store or the
 * genuine bundled sanitized MC-101 training invoice PDF from BUILDIUM-TUTORIAL).
 */
export async function resolveAttachmentPdfBytes(
  attachment: BatchedReportAttachment,
  namespace?: string
): Promise<Uint8Array | null> {
  if (attachment.artifactId) {
    const stored = await loadArtifactBytes(attachment.artifactId, namespace);
    if (stored && stored.length > 0) {
      return stored;
    }
  }
  if (attachment.kind === 'mc101-invoice' || attachment.name === MC101_INVOICE_FILENAME) {
    return getMc101InvoiceBytes();
  }
  return null;
}

/**
 * Builds structured report pages for a single property and a single report slug,
 * respecting that report's independent filter settings.
 */
export function buildSingleReportPagesForProperty(
  batch: BatchedReportItem,
  propId: string,
  slug: string,
  context: BatchBuildContext
): PdfPageContent[] {
  const headerCompany = resolveHeaderCompany(context.reportSettings);
  const logoBanner = context.reportSettings.showLogo ? '[LOGO] ' : '';
  const effectiveHeader = `${logoBanner}${headerCompany}`;
  const cfg = resolveReportFilter(batch, slug);
  const pages: PdfPageContent[] = [];

  if (slug === 'rental-owner-statement') {
    const stmt = computeRentalOwnerStatement(
      context.properties,
      context.units,
      context.leases,
      context.vendorBills,
      context.vendors,
      context.bankTransactions,
      {
        propertyId: propId,
        fromDate: cfg.fromDate,
        toDate: cfg.toDate,
        basis: cfg.basis,
      }
    );

    const summaryLines = [
      `Property: ${stmt.propertyName}`,
      `Rental Owner: ${stmt.ownerName}`,
      `Period: ${stmt.fromDate} - ${stmt.toDate} (${stmt.basis} basis)`,
      ...(cfg.reportMessage ? [`Message: ${cfg.reportMessage}`] : []),
      '',
      'CASH SUMMARY:',
      `  Beginning cash balance: ${formatMoney(stmt.beginningCash)}`,
      `  + Additions (Income): ${formatMoney(stmt.additions)}`,
      `  - Subtractions (Expenses): ${formatMoney(stmt.subtractions)}`,
      `  Ending cash balance: ${formatMoney(stmt.endingCash)}`,
      '',
      'ADJUSTMENTS & AVAILABLE FUNDS:',
      `  Tenant security deposits held: ${formatMoney(stmt.securityDepositsHeld)}`,
      `  Property reserve: ${formatMoney(stmt.propertyReserve)}`,
      `  Unpaid bills as of ${stmt.toDate}: ${formatMoney(stmt.unpaidBillsAsOfEnd)}`,
      `  Total adjustments: ${formatMoney(stmt.totalAdjustments)}`,
      `  Available for payment: ${formatMoney(stmt.availableForPayment)}`,
    ];

    pages.push({
      title: 'Rental owner statement',
      subtitle: `${stmt.propertyName} | ${stmt.fromDate} - ${stmt.toDate} | ${stmt.basis} basis`,
      headerCompany: effectiveHeader,
      lines: summaryLines,
    });

    if (cfg.includeTransactionDetails) {
      const incomeTxs = stmt.transactions.filter((t) => t.section === 'income');
      const expenseTxs = stmt.transactions.filter((t) => t.section === 'expense');

      if (incomeTxs.length > 0 || expenseTxs.length > 0) {
        // Page 2: Additions / Income Transactions
        pages.push({
          title: 'Rental owner statement - Additions (Income)',
          subtitle: `${stmt.propertyName} | ${stmt.fromDate} - ${stmt.toDate} | Display by ${cfg.displayBy ?? 'Date'}`,
          headerCompany: effectiveHeader,
          lines:
            incomeTxs.length === 0
              ? ['No income additions recorded during this period.']
              : [
                  ...incomeTxs.map(
                    (t) =>
                      `${t.date} | ${t.accountName} | ${t.unitLabel} | ${t.memo} | +${formatMoney(t.amount)}`
                  ),
                  '',
                  `Total Additions: ${formatMoney(stmt.additions)}`,
                ],
        });

        // Page 3: Subtractions / Expense Transactions
        pages.push({
          title: 'Rental owner statement - Subtractions (Expenses)',
          subtitle: `${stmt.propertyName} | ${stmt.fromDate} - ${stmt.toDate} | Display by ${cfg.displayBy ?? 'Date'}`,
          headerCompany: effectiveHeader,
          lines:
            expenseTxs.length === 0
              ? ['No expense subtractions recorded during this period.']
              : [
                  ...expenseTxs.map(
                    (t) =>
                      `${t.date} | ${t.accountName} | ${t.unitLabel} | ${t.memo} | -${formatMoney(t.amount)}`
                  ),
                  '',
                  `Total Subtractions: ${formatMoney(stmt.subtractions)}`,
                ],
        });

        // Page 4: Adjustments, Reserves & Unpaid Bills Schedule (reproducing the documented 4-page Rental Owner Statement)
        pages.push({
          title: 'Rental owner statement - Reserves, Deposits & Payables',
          subtitle: `${stmt.propertyName} | As of ${stmt.toDate}`,
          headerCompany: effectiveHeader,
          lines: [
            `Ending Cash Balance: ${formatMoney(stmt.endingCash)}`,
            `Less Security Deposits Held: ${formatMoney(stmt.securityDepositsHeld)}`,
            `Less Property Reserve: ${formatMoney(stmt.propertyReserve)}`,
            `Less Unpaid Vendor Bills as of ${stmt.toDate}: ${formatMoney(stmt.unpaidBillsAsOfEnd)}`,
            '',
            `Total Adjustments: ${formatMoney(stmt.totalAdjustments)}`,
            `Available for Payment: ${formatMoney(stmt.availableForPayment)}`,
          ],
        });
      } else {
        // Concise 2-page layout when property has zero transactions (never force blank pages)
        pages.push({
          title: 'Rental owner statement - Transaction details',
          subtitle: `${stmt.propertyName} | ${stmt.fromDate} - ${stmt.toDate}`,
          headerCompany: effectiveHeader,
          lines: ['No cash transactions recorded during this period.'],
        });
      }
    }
  } else if (slug === 'income-statement-detailed') {
    const pnl = computeIncomeStatementDetailed(
      context.properties,
      context.units,
      context.leases,
      context.vendorBills,
      context.vendors,
      context.bankTransactions,
      {
        propertyId: propId,
        fromDate: cfg.fromDate,
        toDate: cfg.toDate,
        basis: cfg.basis,
      }
    );

    const lines: string[] = [
      `Property: ${pnl.propertyLabel}`,
      `Period: ${pnl.fromDate} - ${pnl.toDate} (${pnl.basis} basis)`,
      ...(cfg.reportMessage ? [`Message: ${cfg.reportMessage}`] : []),
      '',
      'INCOME:',
    ];
    if (pnl.incomeGroups.length === 0) {
      lines.push('  No income transactions recorded.');
    } else {
      for (const grp of pnl.incomeGroups) {
        lines.push(`  ${grp.accountName}: ${formatMoney(grp.total)}`);
        for (const l of grp.lines) {
          lines.push(`    ${l.date}  ${l.unitLabel}  ${l.memo}  ${formatMoney(l.amount)}`);
        }
      }
    }
    lines.push(`Total Income: ${formatMoney(pnl.totalIncome)}`);
    lines.push('');
    lines.push('EXPENSES:');
    if (pnl.expenseGroups.length === 0) {
      lines.push('  No expense transactions recorded.');
    } else {
      for (const grp of pnl.expenseGroups) {
        lines.push(`  ${grp.accountName}: ${formatMoney(grp.total)}`);
        for (const l of grp.lines) {
          lines.push(`    ${l.date}  ${l.unitLabel}  ${l.memo}  ${formatMoney(l.amount)}`);
        }
      }
    }
    lines.push(`Total Expense: ${formatMoney(pnl.totalExpense)}`);
    lines.push(`Net Income: ${formatMoney(pnl.netIncome)}`);

    pages.push({
      title: 'Income statement detailed',
      subtitle: `${pnl.propertyLabel} | ${pnl.fromDate} - ${pnl.toDate} | ${pnl.basis} basis`,
      headerCompany: effectiveHeader,
      lines,
    });
  }

  return pages;
}

/**
 * Draws structured report pages onto a pdf-lib PDFDocument (landscape 792x612 matching Buildium reports).
 */
async function appendReportPagesToPdfDoc(
  doc: PDFDocument,
  pages: PdfPageContent[]
): Promise<void> {
  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  for (const pageData of pages) {
    const page = doc.addPage([792, 612]);
    const { width, height } = page.getSize();

    // Header company
    page.drawText(sanitizeWinAnsi(pageData.headerCompany), {
      x: 42,
      y: height - 36,
      size: 9.5,
      font: fontBold,
      color: rgb(0.36, 0.41, 0.45),
    });

    // Report title
    page.drawText(sanitizeWinAnsi(pageData.title), {
      x: 42,
      y: height - 58,
      size: 16,
      font: fontBold,
      color: rgb(0.06, 0.15, 0.22),
    });

    if (pageData.subtitle) {
      page.drawText(sanitizeWinAnsi(pageData.subtitle), {
        x: 42,
        y: height - 76,
        size: 10,
        font: fontRegular,
        color: rgb(0.36, 0.41, 0.45),
      });
    }

    page.drawLine({
      start: { x: 42, y: height - 86 },
      end: { x: width - 42, y: height - 86 },
      thickness: 0.75,
      color: rgb(0.84, 0.87, 0.9),
    });

    let y = height - 106;
    for (const rawLine of pageData.lines) {
      if (y < 46) break;
      if (rawLine === '') {
        y -= 8;
        continue;
      }
      const isTotal =
        rawLine.trim().startsWith('Total') ||
        rawLine.trim().startsWith('Net Income') ||
        rawLine.trim().startsWith('Ending cash') ||
        rawLine.trim().startsWith('Available for') ||
        rawLine.trim().endsWith(':');
      page.drawText(sanitizeWinAnsi(rawLine.slice(0, 118)), {
        x: 42,
        y,
        size: isTotal ? 10 : 9.5,
        font: isTotal ? fontBold : fontRegular,
        color: isTotal ? rgb(0.08, 0.16, 0.23) : rgb(0.16, 0.2, 0.24),
      });
      y -= 14;
    }

    const footer =
      pageData.footerNote ||
      'Buildium Training Sandbox (Independent Training Simulator) - Immutable Generated Report';
    page.drawLine({
      start: { x: 42, y: 34 },
      end: { x: width - 42, y: 34 },
      thickness: 0.5,
      color: rgb(0.86, 0.89, 0.92),
    });
    page.drawText(sanitizeWinAnsi(footer), {
      x: 42,
      y: 20,
      size: 8,
      font: fontRegular,
      color: rgb(0.45, 0.5, 0.55),
    });
  }
}

/**
 * Appends genuine uploaded PDF pages from `attachment` directly into `targetDoc` via pdf-lib `copyPages`.
 * NEVER replaces the uploaded PDF with a fabricated summary page.
 */
async function appendRealAttachmentPages(
  targetDoc: PDFDocument,
  attachment: BatchedReportAttachment,
  previewPages: ImmutablePdfPageSnapshot[],
  headerCompany: string,
  propertyName: string,
  namespace?: string
): Promise<number> {
  const attBytes = await resolveAttachmentPdfBytes(attachment, namespace);
  if (!attBytes) {
    throw new Error(`Attachment "${attachment.name}" binary bytes could not be loaded.`);
  }
  const srcPdf = await PDFDocument.load(attBytes);
  const indices = srcPdf.getPageIndices();
  const copied = await targetDoc.copyPages(srcPdf, indices);
  for (let i = 0; i < copied.length; i++) {
    targetDoc.addPage(copied[i]);
    previewPages.push({
      title: attachment.name,
      subtitle: `Embedded PDF Attachment (${propertyName}) · Page ${i + 1} of ${copied.length}`,
      headerCompany,
      lines: [
        `Genuine PDF attachment embedded directly in packet (${attBytes.length.toLocaleString()} bytes, ${copied.length} page${copied.length === 1 ? '' : 's'}).`,
        `Placement: ${attachment.placement === 'beginning' ? 'Beginning of batch' : 'End of batch'}`,
        `Property: ${propertyName}`,
      ],
      isEmbeddedAttachment: true,
      attachmentName: attachment.name,
    });
  }
  return copied.length;
}

async function savePdf14Bytes(doc: PDFDocument): Promise<Uint8Array> {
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

/**
 * Generates a single property's complete immutable PDF packet with genuine merged PDF attachments.
 */
export async function buildPropertyPacketArtifactAsync(
  batch: BatchedReportItem,
  propId: string,
  context: BatchBuildContext,
  namespace?: string
): Promise<{
  artifact: BatchedPropertyArtifact;
  pdfBytes: Uint8Array;
  separateReportEntries: Array<{ fileName: string; bytes: Uint8Array }>;
}> {
  const prop = context.properties.find((p) => p.id === propId);
  const propName = prop?.name ?? propId;
  const safeProp = propName.replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '');
  const headerCompany = resolveHeaderCompany(context.reportSettings);

  const mergedPdf = await PDFDocument.create();
  mergedPdf.setTitle(`${propName} Owner Packet`);
  mergedPdf.setProducer('Buildium Training Sandbox (pdf-lib)');

  const previewPages: ImmutablePdfPageSnapshot[] = [];
  const attachmentNames: string[] = [];
  const separateReportEntries: Array<{ fileName: string; bytes: Uint8Array }> = [];

  const beginningAttachments = batch.attachments.filter(
    (a) => a.propertyId === propId && a.placement === 'beginning'
  );
  const endingAttachments = batch.attachments.filter(
    (a) => a.propertyId === propId && a.placement === 'end'
  );

  // 1) Beginning attachments (real PDF pages copied verbatim!)
  for (const att of beginningAttachments) {
    await appendRealAttachmentPages(mergedPdf, att, previewPages, headerCompany, propName, namespace);
    attachmentNames.push(att.name);
    const rawBytes = await resolveAttachmentPdfBytes(att, namespace);
    if (rawBytes) {
      separateReportEntries.push({ fileName: att.name, bytes: rawBytes });
    }
  }

  // 2) Selected reports in chosen order (each with its own independent filter settings)
  for (const slug of batch.reportSlugs) {
    const reportPages = buildSingleReportPagesForProperty(batch, propId, slug, context);
    await appendReportPagesToPdfDoc(mergedPdf, reportPages);
    previewPages.push(...reportPages);

    // Also build individual report PDF for 'separate' ZIP export mode
    const singleDoc = await PDFDocument.create();
    await appendReportPagesToPdfDoc(singleDoc, reportPages);
    const singleBytes = await savePdf14Bytes(singleDoc);
    separateReportEntries.push({
      fileName: `${slug}.pdf`,
      bytes: singleBytes,
    });
  }

  // 3) Ending attachments (real PDF pages copied verbatim!)
  for (const att of endingAttachments) {
    await appendRealAttachmentPages(mergedPdf, att, previewPages, headerCompany, propName, namespace);
    attachmentNames.push(att.name);
    const rawBytes = await resolveAttachmentPdfBytes(att, namespace);
    if (rawBytes) {
      separateReportEntries.push({ fileName: att.name, bytes: rawBytes });
    }
  }

  const pdfBytes = await savePdf14Bytes(mergedPdf);
  const sha256 = await computeSha256Hex(pdfBytes);
  const pdfArtifactId = `artifact-batch-${batch.id}-prop-${propId}`;
  await saveArtifactBytes(pdfArtifactId, pdfBytes, namespace);

  const fileName = `${safeProp}-Owner-Packet.pdf`;
  return {
    artifact: {
      propertyId: propId,
      propertyName: propName,
      pdfArtifactId,
      fileName,
      pageCount: mergedPdf.getPageCount(),
      sha256,
      sizeBytes: pdfBytes.length,
      reportSlugs: [...batch.reportSlugs],
      attachmentNames,
      previewPages,
    },
    pdfBytes,
    separateReportEntries,
  };
}

/**
 * Generates and durably persists an IMMUTABLE batched report (per-property PDFs, master PDF, and master ZIP).
 * Atomic rollback: if ANY IndexedDB artifact write fails, all partial artifacts written during this
 * batch are cleaned up and the error is rethrown so the batch is NEVER marked Ready.
 * Subsequent store transactions or Report Settings edits NEVER alter these persisted bytes.
 */
export async function generateAndPersistImmutableBatch(
  draft: BatchedReportItem,
  context: BatchBuildContext,
  namespace?: string
): Promise<BatchedReportItem> {
  const writtenArtifactIds: string[] = [];

  try {
    const masterPdf = await PDFDocument.create();
    masterPdf.setTitle(draft.fileName);
    masterPdf.setProducer('Buildium Training Sandbox (pdf-lib)');

    const zip = new JSZip();
    const propertyArtifacts: Record<string, BatchedPropertyArtifact> = {};

    for (const propId of draft.propertyIds) {
      const built = await buildPropertyPacketArtifactAsync(draft, propId, context, namespace);
      writtenArtifactIds.push(built.artifact.pdfArtifactId);
      propertyArtifacts[propId] = built.artifact;

      // Copy pages into master consolidated preview PDF
      const propDoc = await PDFDocument.load(built.pdfBytes);
      const copied = await masterPdf.copyPages(propDoc, propDoc.getPageIndices());
      for (const page of copied) {
        masterPdf.addPage(page);
      }

      if (draft.exportMode === 'consolidated') {
        // Buildium: "Organize reports into one PDF per property."
        zip.file(built.artifact.fileName, built.pdfBytes);
      } else {
        // Buildium: "Organize reports into folders by property."
        const folderName = built.artifact.propertyName
          .replace(/[^a-zA-Z0-9 _-]+/g, '')
          .trim()
          .replace(/\s+/g, '-');
        const folder = zip.folder(folderName || propId);
        for (const entry of built.separateReportEntries) {
          folder?.file(entry.fileName, entry.bytes);
        }
      }
    }

    const masterPdfBytes = await savePdf14Bytes(masterPdf);
    const masterZipBytes = await zip.generateAsync({ type: 'uint8array' });
    const masterSha256 = await computeSha256Hex(masterPdfBytes);
    const masterZipSha256 = await computeSha256Hex(masterZipBytes);

    const pdfArtifactId = `artifact-batch-${draft.id}-master-pdf`;
    const zipArtifactId = `artifact-batch-${draft.id}-master-zip`;

    await saveArtifactBytes(pdfArtifactId, masterPdfBytes, namespace);
    writtenArtifactIds.push(pdfArtifactId);

    await saveArtifactBytes(zipArtifactId, masterZipBytes, namespace);
    writtenArtifactIds.push(zipArtifactId);

    return {
      ...draft,
      status: 'Ready',
      pageCount: masterPdf.getPageCount(),
      pdfArtifactId,
      zipArtifactId,
      pdfSha256: masterSha256,
      zipSha256: masterZipSha256,
      sizeBytes: masterPdfBytes.length,
      propertyArtifacts,
    };
  } catch (err) {
    // Clean up any partial artifacts written before failure so no orphan blobs remain
    for (const id of writtenArtifactIds) {
      await deleteArtifactBytes(id, namespace);
    }
    throw err;
  }
}

export interface BuiltOwnerSharedArtifact {
  batchId: string;
  ownerId: string;
  artifactId: string;
  sha256: string;
  fileName: string;
  pageCount: number;
  sizeBytes: number;
  authorizedPropertyIds: string[];
  previewPages: ImmutablePdfPageSnapshot[];
}

/**
 * Creates a strictly property-scoped, IMMUTABLE owner artifact for sharing.
 */
export async function buildOwnerScopedSharedArtifact(
  batch: BatchedReportItem,
  owner: RentalOwner,
  existingSharedFile?: SharedOwnerFile,
  namespace?: string
): Promise<BuiltOwnerSharedArtifact | null> {
  const authorizedPropertyIds = getOwnerAuthorizedBatchProperties(owner, batch);
  if (authorizedPropertyIds.length === 0) {
    return null;
  }

  // Repeated-sharing protection: never overwrite an existing historical shared artifact
  if (
    existingSharedFile &&
    existingSharedFile.batchId === batch.id &&
    existingSharedFile.ownerId === owner.id &&
    existingSharedFile.artifactId &&
    existingSharedFile.sha256
  ) {
    const verifiedExisting = await loadAndVerifyArtifactBytes(
      existingSharedFile.artifactId,
      existingSharedFile.sha256,
      existingSharedFile.fileName,
      namespace
    );
    if (!verifiedExisting.ok) {
      return null;
    }
    return {
      batchId: batch.id,
      ownerId: owner.id,
      artifactId: existingSharedFile.artifactId,
      sha256: existingSharedFile.sha256,
      fileName: existingSharedFile.fileName,
      pageCount: existingSharedFile.pageCount,
      sizeBytes: verifiedExisting.bytes.length,
      authorizedPropertyIds:
        existingSharedFile.authorizedPropertyIds && existingSharedFile.authorizedPropertyIds.length > 0
          ? [...existingSharedFile.authorizedPropertyIds]
          : authorizedPropertyIds,
      previewPages: existingSharedFile.previewPages ?? [],
    };
  }

  const ownerDoc = await PDFDocument.create();
  ownerDoc.setProducer('Buildium Training Sandbox (pdf-lib)');
  const previewPages: ImmutablePdfPageSnapshot[] = [];
  const fileNames: string[] = [];
  let singleVerifiedBytes: Uint8Array | null = null;
  let singleVerifiedSha256: string | null = null;

  for (const propId of authorizedPropertyIds) {
    const propArtifact = batch.propertyArtifacts?.[propId];
    if (!propArtifact) {
      // Missing required property artifact — fail closed
      return null;
    }

    const verifiedProp = await loadAndVerifyArtifactBytes(
      propArtifact.pdfArtifactId,
      propArtifact.sha256,
      propArtifact.fileName,
      namespace
    );
    if (!verifiedProp.ok) {
      // Source property artifact missing or hash-mismatched — fail closed
      return null;
    }

    const srcDoc = await PDFDocument.load(verifiedProp.bytes);
    const copied = await ownerDoc.copyPages(srcDoc, srcDoc.getPageIndices());
    for (const p of copied) {
      ownerDoc.addPage(p);
    }
    previewPages.push(...propArtifact.previewPages);
    fileNames.push(propArtifact.fileName);

    if (authorizedPropertyIds.length === 1) {
      singleVerifiedBytes = verifiedProp.bytes;
      singleVerifiedSha256 = verifiedProp.sha256;
    }
  }

  if (ownerDoc.getPageCount() === 0) {
    return null;
  }

  let finalBytes: Uint8Array;
  let finalSha256: string;
  if (authorizedPropertyIds.length === 1 && singleVerifiedBytes && singleVerifiedSha256) {
    finalBytes = singleVerifiedBytes;
    finalSha256 = singleVerifiedSha256;
  } else {
    finalBytes = await savePdf14Bytes(ownerDoc);
    finalSha256 = await computeSha256Hex(finalBytes);
  }

  const artifactId = `artifact-shared-${batch.id}-${owner.id}`;
  // Durable write — throws ArtifactPersistenceError if IndexedDB write fails
  await saveArtifactBytes(artifactId, finalBytes, namespace);

  const fileName =
    fileNames.length === 1
      ? fileNames[0]
      : `${owner.name.replace(/[^a-zA-Z0-9]+/g, '-')}-Owner-Packet.pdf`;

  return {
    batchId: batch.id,
    ownerId: owner.id,
    artifactId,
    sha256: finalSha256,
    fileName,
    pageCount: ownerDoc.getPageCount(),
    sizeBytes: finalBytes.length,
    authorizedPropertyIds,
    previewPages,
  };
}

/**
 * Loads and verifies the persisted IMMUTABLE PDF bytes for a generated batch.
 */
export async function loadVerifiedBatchPdfBytes(
  batch: BatchedReportItem,
  namespace?: string
): Promise<VerifiedArtifactResult> {
  const verified = await loadAndVerifyArtifactBytes(
    batch.pdfArtifactId,
    batch.pdfSha256,
    batch.fileName,
    namespace
  );
  if (!verified.ok) return verified;

  try {
    await PDFDocument.load(verified.bytes);
  } catch {
    return {
      ok: false,
      reason: 'corrupted',
      error: `Document unavailable: stored PDF bytes for "${batch.fileName}" are corrupted and cannot be parsed.`,
    };
  }
  return verified;
}

/**
 * Loads and verifies the persisted IMMUTABLE ZIP bytes for a generated batch.
 */
export async function loadVerifiedBatchZipBytes(
  batch: BatchedReportItem,
  namespace?: string
): Promise<VerifiedArtifactResult> {
  const zipName = batch.fileName.replace(/\.pdf$/i, '.zip');
  const verified = await loadAndVerifyArtifactBytes(
    batch.zipArtifactId,
    batch.zipSha256,
    zipName,
    namespace
  );
  if (!verified.ok) return verified;

  try {
    await JSZip.loadAsync(verified.bytes);
  } catch {
    return {
      ok: false,
      reason: 'corrupted',
      error: `Document unavailable: stored ZIP archive "${zipName}" is corrupted and cannot be opened.`,
    };
  }
  return verified;
}

/**
 * Loads and verifies the persisted IMMUTABLE owner-scoped PDF bytes for a SharedOwnerFile.
 */
export async function loadVerifiedSharedOwnerPdfBytes(
  file: SharedOwnerFile,
  namespace?: string
): Promise<VerifiedArtifactResult> {
  const verified = await loadAndVerifyArtifactBytes(
    file.artifactId,
    file.sha256,
    file.fileName,
    namespace
  );
  if (!verified.ok) return verified;

  try {
    await PDFDocument.load(verified.bytes);
  } catch {
    return {
      ok: false,
      reason: 'corrupted',
      error: `Document unavailable: stored owner PDF "${file.fileName}" is corrupted and cannot be parsed.`,
    };
  }
  return verified;
}

/**
 * Loads the persisted IMMUTABLE PDF bytes for a generated batch after SHA-256 verification.
 * Returns null if missing, corrupted, or hash-mismatched (never regenerates from live store).
 */
export async function loadImmutableBatchPdfBytes(
  batch: BatchedReportItem
): Promise<Uint8Array | null> {
  const res = await loadVerifiedBatchPdfBytes(batch);
  return res.ok ? res.bytes : null;
}

/**
 * Loads the persisted IMMUTABLE ZIP bytes for a generated batch after SHA-256 verification.
 * Returns null if missing, corrupted, or hash-mismatched (never regenerates from live store).
 */
export async function loadImmutableBatchZipBytes(
  batch: BatchedReportItem
): Promise<Uint8Array | null> {
  const res = await loadVerifiedBatchZipBytes(batch);
  return res.ok ? res.bytes : null;
}

/**
 * Loads the persisted IMMUTABLE owner-scoped PDF bytes for a SharedOwnerFile after SHA-256 verification.
 * Returns null if missing, corrupted, or hash-mismatched (never regenerates from live store).
 */
export async function loadImmutableSharedOwnerPdfBytes(
  file: SharedOwnerFile
): Promise<Uint8Array | null> {
  const res = await loadVerifiedSharedOwnerPdfBytes(file);
  return res.ok ? res.bytes : null;
}

/**
 * Backward-compatible synchronous helpers preserved for existing unit tests and presets.
 */
export function buildBatchedReportPages(
  batch: BatchedReportItem,
  context: BatchBuildContext
): PdfPageContent[] {
  const headerCompany = resolveHeaderCompany(context.reportSettings);
  const pages: PdfPageContent[] = [];

  for (const propId of batch.propertyIds) {
    const prop = context.properties.find((p) => p.id === propId);
    const propName = prop?.name ?? propId;

    for (const att of batch.attachments.filter(
      (a) => a.propertyId === propId && a.placement === 'beginning'
    )) {
      pages.push({
        title: att.name,
        subtitle: `Attached Document (${propName})`,
        headerCompany,
        lines: [
          att.summary ||
            (att.kind === 'mc101-invoice'
              ? 'TRAINING SAMPLE / NOT PAYABLE — Repair Invoice MC-101 ($150.00)'
              : `Attached PDF document: ${att.name}`),
        ],
        isEmbeddedAttachment: true,
        attachmentName: att.name,
      });
    }

    for (const slug of batch.reportSlugs) {
      pages.push(...buildSingleReportPagesForProperty(batch, propId, slug, context));
    }

    for (const att of batch.attachments.filter(
      (a) => a.propertyId === propId && a.placement === 'end'
    )) {
      pages.push({
        title: att.name,
        subtitle: `Attached Document (${propName})`,
        headerCompany,
        lines: [
          att.summary ||
            (att.kind === 'mc101-invoice'
              ? 'TRAINING SAMPLE / NOT PAYABLE — Repair Invoice MC-101 ($150.00)'
              : `Attached PDF document: ${att.name}`),
        ],
        isEmbeddedAttachment: true,
        attachmentName: att.name,
      });
    }
  }

  return pages;
}

export function buildBatchedReportPdfBytes(
  batch: BatchedReportItem,
  context: BatchBuildContext
): Uint8Array {
  const pages = buildBatchedReportPages(batch, context);
  return generatePdfBytes(pages);
}

export function buildBatchedReportZipBytes(
  batch: BatchedReportItem,
  context: BatchBuildContext
): Uint8Array {
  if (batch.exportMode === 'consolidated') {
    const pdfBytes = buildBatchedReportPdfBytes(batch, context);
    return generateZipBytes([{ name: batch.fileName, data: pdfBytes }]);
  }

  const entries: ZipFileEntry[] = [];
  for (const propId of batch.propertyIds) {
    const prop = context.properties.find((p) => p.id === propId);
    const safeProp = (prop?.name ?? propId).replace(/[^a-zA-Z0-9]+/g, '-');
    const singleBatch: BatchedReportItem = { ...batch, propertyIds: [propId] };
    const pdfBytes = buildBatchedReportPdfBytes(singleBatch, context);
    entries.push({
      name: `${safeProp}-Owner-Packet.pdf`,
      data: pdfBytes,
    });
  }
  return generateZipBytes(entries);
}

export function downloadBinaryFile(
  bytes: Uint8Array,
  filename: string,
  mimeType: string
): void {
  const buffer = bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength
  ) as ArrayBuffer;
  const blob = new Blob([buffer], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
