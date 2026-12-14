import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { PDFDocument, PDFName, PDFRawStream } from 'pdf-lib';
import JSZip from 'jszip';
import { expect, test } from '@playwright/test';

function sha256(buf: Buffer): string {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function decodeAscii85(input: Uint8Array): Buffer {
  const str = Buffer.from(input).toString('latin1').replace(/\s+/g, '');
  const end = str.indexOf('~>');
  const body = end >= 0 ? str.slice(0, end) : str;
  const out: number[] = [];
  let i = 0;
  while (i < body.length) {
    if (body[i] === 'z') {
      out.push(0, 0, 0, 0);
      i += 1;
      continue;
    }
    const chunk = body.slice(i, i + 5);
    const pad = 5 - chunk.length;
    let val = 0;
    for (let j = 0; j < 5; j++) {
      const code = j < chunk.length ? chunk.charCodeAt(j) - 33 : 84; // 'u' = 117 - 33 = 84
      val = val * 85 + code;
    }
    const bytes = [(val >>> 24) & 0xff, (val >>> 16) & 0xff, (val >>> 8) & 0xff, val & 0xff];
    for (let j = 0; j < 4 - pad; j++) {
      out.push(bytes[j]);
    }
    i += chunk.length;
  }
  return Buffer.from(out);
}

/**
 * Extracts literal PDF text strings from all ASCII85Decode / FlateDecode / raw page content
 * streams inside an actual downloaded PDF binary so E2E tests verify the real PDF bytes
 * (not just UI preview metadata).
 */
async function extractPdfText(buf: Buffer): Promise<string> {
  const doc = await PDFDocument.load(buf);
  const chunks: string[] = [];
  for (const [, obj] of doc.context.enumerateIndirectObjects()) {
    if (obj instanceof PDFRawStream) {
      const filterStr = obj.dict.get(PDFName.of('Filter'))?.toString() ?? '';
      let decoded: Buffer = Buffer.from(obj.contents);
      try {
        if (filterStr.includes('ASCII85Decode')) {
          decoded = decodeAscii85(decoded);
        }
        if (filterStr.includes('FlateDecode')) {
          decoded = zlib.inflateSync(decoded);
        }
      } catch {
        continue;
      }
      const streamText = decoded.toString('latin1');
      // Extract standard PDF Tj literal strings: (text) Tj
      const literalMatches = streamText.matchAll(/\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*Tj/g);
      for (const m of literalMatches) {
        chunks.push(m[1].replace(/\\([()\\])/g, '$1'));
      }
      // Extract hex-encoded TJ / Tj strings if emitted by pdf-lib StandardFonts: <HEX> Tj
      const hexMatches = streamText.matchAll(/<([0-9A-Fa-f]+)>\s*Tj/g);
      for (const m of hexMatches) {
        chunks.push(Buffer.from(m[1], 'hex').toString('latin1'));
      }
      // Extract TJ arrays: [(abc) -10 (def)] TJ or [<HEX> -10 <HEX>] TJ
      const tjArrays = streamText.matchAll(/\[([^\]]+)\]\s*TJ/g);
      for (const arr of tjArrays) {
        const inner = arr[1];
        for (const lit of inner.matchAll(/\(([^()\\]*(?:\\.[^()\\]*)*)\)/g)) {
          chunks.push(lit[1].replace(/\\([()\\])/g, '$1'));
        }
        for (const hx of inner.matchAll(/<([0-9A-Fa-f]+)>/g)) {
          chunks.push(Buffer.from(hx[1], 'hex').toString('latin1'));
        }
      }
    }
  }
  return chunks.join(' ');
}

test.describe('Phase 3.1 — Accounting Integrity, Immutability, Real PDF Merging & Owner Document Isolation', () => {
  test('mandatory $150 -> pay $50 -> pay $100 partial vendor bill payment workflow with AP, Cash/Accrual, bank register, historical cutoff & reload', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const consoleErrors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') consoleErrors.push(m.text());
    });
    page.on('pageerror', (e) => consoleErrors.push(e.message));

    await page.goto('/__dev/reset');
    await expect(page).toHaveURL(/\/rentals\/rent-roll$/);

    // 1. Record a $150 bill (PARTIAL-150) dated 11/8/2026 due 11/15/2026
    await page.goto('/accounting/bills/unpaid');
    await page.getByTestId('accounting.bills.action.record-bill').click();
    await page.getByTestId('accounting.bill-modal.input.date').fill('11/8/2026');
    await page.getByTestId('accounting.bill-modal.input.due-date').fill('11/15/2026');
    await page.getByTestId('accounting.bill-modal.select.vendor').click();
    await page.getByRole('option', { name: 'Sample vendor' }).click();
    await page.getByTestId('accounting.bill-modal.input.ref-no').fill('PARTIAL-150');
    await page.getByTestId('accounting.bill-modal.input.memo').fill('Partial payment test bill');
    await page.getByTestId('accounting.bill-modal.row.0.property').selectOption('prop-sample');
    await page.getByTestId('accounting.bill-modal.row.0.account').selectOption('repairs');
    await page.getByTestId('accounting.bill-modal.row.0.description').fill('Two-step check payment');
    await page.getByTestId('accounting.bill-modal.row.0.amount').fill('150.00');
    await page.getByTestId('accounting.bill-modal.action.save').click();
    await expect(page.getByTestId('accounting.bills.table')).toContainText('PARTIAL-150');

    // 2. Pay $50 partially on 11/12/2026 — first test invalid overpayment validation ($200 rejected)
    await page.goto('/accounting/bills/pay-by-check');
    await page.getByTestId('accounting.pay-bills.checkbox.PARTIAL-150').click();
    await page.getByTestId('accounting.pay-bills.amount.PARTIAL-150').fill('200.00');
    await expect(page.getByTestId('accounting.pay-bills.amount-error.PARTIAL-150')).toBeVisible();
    await expect(page.getByTestId('accounting.pay-bills.action.prepare-payment')).toBeDisabled();

    // Correct to $50.00 partial payment on 11/12/2026
    await page.getByTestId('accounting.pay-bills.amount.PARTIAL-150').fill('50.00');
    await page.getByTestId('accounting.pay-bills.pay-date.PARTIAL-150').fill('11/12/2026');
    await expect(page.getByTestId('accounting.pay-bills.footer.total')).toContainText('$50.00');

    await page.getByTestId('accounting.pay-bills.action.prepare-payment').click();
    await page.getByTestId('accounting.pay-bills.prepare-modal.check-number').fill('7001');
    await page.getByTestId('accounting.pay-bills.prepare-modal.confirm').click();

    // 3. Verify bill remains in Unpaid bills as PARTIALLY PAID with $100.00 remaining
    await expect(page).toHaveURL(/\/accounting\/bills\/unpaid$/);
    await expect(page.getByTestId('accounting.bills.table')).toContainText('PARTIAL-150');
    await expect(page.getByTestId('accounting.bills.table')).toContainText('PARTIALLY PAID');
    await expect(page.getByTestId('accounting.bills.table')).toContainText('$100.00');

    // Reload and confirm Partially paid status persists
    await page.reload();
    await expect(page.getByTestId('accounting.bills.table')).toContainText('PARTIALLY PAID');
    await expect(page.getByTestId('accounting.bills.table')).toContainText('$100.00');

    // Verify Unpaid Bills report shows $100 remaining (+ $75 MC-102 = $175)
    await page.goto('/reports/unpaid-bills-by-property');
    await page.getByTestId('reports.common.action.run-report').click();
    await expect(page.getByTestId('reports.unpaid-bills.results.table')).toContainText('PARTIAL-150');
    await expect(page.getByTestId('reports.unpaid-bills.results.table')).toContainText('100.00');

    // Verify Income Statement Detailed: Cash live expense $50 vs Accrual live expense $225 ($150 + $75)
    await page.goto('/reports/income-statement-detailed');
    await page.getByTestId('reports.common.action.run-report').click();
    await expect(page.getByTestId('reports.income-detailed.training-delta')).toContainText('$50.00');
    await page.getByTestId('reports.income-detailed.radio.accrual').click();
    await page.getByTestId('reports.common.action.run-report').click();
    await expect(page.getByTestId('reports.income-detailed.training-delta')).toContainText('$225.00');

    // Verify Trust account register has $50 check
    await page.goto('/accounting/banking/acct-trust/transactions');
    await expect(page.getByTestId('accounting.bank-detail.table')).toContainText('7001');
    await expect(page.getByTestId('accounting.bank-detail.table')).toContainText('$50.00');

    // 4. Pay remaining $100.00 on 11/20/2026
    await page.goto('/accounting/bills/pay-by-check');
    await expect(page.getByTestId('accounting.pay-bills.remaining.PARTIAL-150')).toContainText('$100.00');
    await page.getByTestId('accounting.pay-bills.checkbox.PARTIAL-150').click();
    await expect(page.getByTestId('accounting.pay-bills.amount.PARTIAL-150')).toHaveValue('100.00');
    await page.getByTestId('accounting.pay-bills.pay-date.PARTIAL-150').fill('11/20/2026');
    await page.getByTestId('accounting.pay-bills.action.prepare-payment').click();
    await page.getByTestId('accounting.pay-bills.prepare-modal.check-number').fill('7002');
    await page.getByTestId('accounting.pay-bills.prepare-modal.confirm').click();

    // 5. Verify bill moved to Paid bills showing 2 payments totaling $150.00, and disappears from Unpaid bills
    await expect(page).toHaveURL(/\/accounting\/bills\/unpaid$/);
    await expect(page.getByTestId('accounting.bills.table')).not.toContainText('PARTIAL-150');
    await page.getByTestId('accounting.bills.tab.paid').click();
    await expect(page.getByTestId('accounting.bills.paid.table')).toContainText('PARTIAL-150');
    await expect(page.getByTestId('accounting.bills.paid.table')).toContainText('2 payments');

    // Verify Trust bank register contains BOTH checks (7001 for $50 and 7002 for $100) after reload
    await page.goto('/accounting/banking/acct-trust/transactions');
    await page.reload();
    await expect(page.getByTestId('accounting.bank-detail.table')).toContainText('7001');
    await expect(page.getByTestId('accounting.bank-detail.table')).toContainText('7002');

    // Verify historical Unpaid Bills cutoff (11/15/2026 between payments) shows $100.00 remaining
    await page.goto('/reports/unpaid-bills-by-property');
    await page.getByTestId('reports.unpaid-bills.input.as-of-date').fill('11/15/2026');
    await page.getByTestId('reports.common.action.run-report').click();
    await expect(page.getByTestId('reports.unpaid-bills.results.table')).toContainText('PARTIAL-150');
    await expect(page.getByTestId('reports.unpaid-bills.results.table')).toContainText('100.00');

    await page.goto('/__dev/reset');
    expect(consoleErrors).toEqual([]);
  });

  test('real PDF upload validation, 6-page November packet parsing, immutable SHA-256 across mutations & reload, and strict two-owner PDF isolation', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const consoleErrors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') consoleErrors.push(m.text());
    });
    page.on('pageerror', (e) => consoleErrors.push(e.message));

    await page.goto('/__dev/reset');
    await expect(page).toHaveURL(/\/rentals\/rent-roll$/);

    // 1. Open Batched Reports wizard for Sample property -> test real file upload rejection + valid MC-101 PDF upload
    await page.goto('/reports/batched');
    await page.getByTestId('reports.batched.action.create').click();
    await page.getByTestId('reports.batched.action.create-new').click();
    await page.getByTestId('reports.batched.wizard.action.next').click(); // Step 2
    await page.getByTestId('reports.batched.wizard.action.next').click(); // Step 3
    await page.getByTestId('reports.batched.wizard.action.next').click(); // Step 4

    // Reject a non-PDF text upload cleanly
    const fileInput = page.getByTestId('reports.batched.wizard.file-input');
    await fileInput.setInputFiles({
      name: 'invalid-notes.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('Not a PDF'),
    });
    await expect(page.getByTestId('reports.batched.wizard.attachment-error')).toContainText(
      'Unsupported file format'
    );

    // Upload the REAL bundled sanitized MC-101 PDF from public/samples/
    const sampleInvoicePath = path.resolve(
      process.cwd(),
      'public/samples/MC-101-TRAINING-INVOICE.pdf'
    );
    await fileInput.setInputFiles(sampleInvoicePath);
    await expect(
      page.getByTestId('reports.batched.wizard.attachment.MC-101-TRAINING-INVOICE.pdf')
    ).toBeVisible();

    await page.getByTestId('reports.batched.wizard.action.next').click(); // Step 5
    await page.getByTestId('reports.batched.wizard.action.next').click(); // Step 6
    await page.getByTestId('reports.batched.wizard.action.generate').click();

    await expect(page.getByTestId('reports.batched.status-banner')).toContainText('6 pages');

    // Download the generated PDF & ZIP and verify with independent pdf-lib + JSZip parsers
    await page.locator('[data-testid$=".preview"]').first().click();
    await expect(page.getByTestId('reports.batched.preview.page-count')).toContainText('6 pages');

    const [pdfDownload1] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('reports.batched.preview.action.download-pdf').click(),
    ]);
    const pdfBuf1 = fs.readFileSync((await pdfDownload1.path())!);
    const hashBeforeMutation = sha256(pdfBuf1);
    const parsedPdf1 = await PDFDocument.load(pdfBuf1);
    expect(parsedPdf1.getPageCount()).toBe(6);
    expect(Math.round(parsedPdf1.getPage(5).getSize().width)).toBe(612);
    expect(Math.round(parsedPdf1.getPage(5).getSize().height)).toBe(792);

    const [zipDownload1] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('reports.batched.preview.action.download-zip').click(),
    ]);
    const zipBuf1 = fs.readFileSync((await zipDownload1.path())!);
    const zipHashBeforeMutation = sha256(zipBuf1);
    const parsedZip1 = await JSZip.loadAsync(zipBuf1);
    expect(Object.keys(parsedZip1.files)).toContain('Sample-property-Owner-Packet.pdf');

    await page.getByTestId('reports.batched.preview.action.close').click();

    // 2. Mutate BOTH live accounting transactions (new vendor bill) AND Report Settings,
    //    then reload page -> verify EXISTING batch PDF & ZIP hashes are BIT-IDENTICAL!
    await page.goto('/accounting/bills/unpaid');
    await page.getByTestId('accounting.bills.action.record-bill').click();
    await page.getByTestId('accounting.bill-modal.input.date').fill('11/18/2026');
    await page.getByTestId('accounting.bill-modal.input.due-date').fill('11/25/2026');
    await page.getByTestId('accounting.bill-modal.select.vendor').click();
    await page.getByRole('option', { name: 'Sample vendor' }).click();
    await page.getByTestId('accounting.bill-modal.input.ref-no').fill('POST-GEN-999');
    await page.getByTestId('accounting.bill-modal.input.memo').fill('Post-generation accounting mutation');
    await page.getByTestId('accounting.bill-modal.row.0.property').selectOption('prop-sample');
    await page.getByTestId('accounting.bill-modal.row.0.account').selectOption('repairs');
    await page.getByTestId('accounting.bill-modal.row.0.description').fill('Late mutation bill');
    await page.getByTestId('accounting.bill-modal.row.0.amount').fill('444.00');
    await page.getByTestId('accounting.bill-modal.action.save').click();

    await page.goto('/reports/settings');
    await page.getByTestId('reports.settings.radio.custom').click();
    await page.getByTestId('reports.settings.input.line-1').fill('Mutated Company Name LLC');
    await page.getByTestId('reports.settings.action.save').click();

    await page.goto('/reports/batched');
    await page.reload();
    await page.locator('[data-testid$=".preview"]').first().click();
    const [pdfDownloadAfterMutation] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('reports.batched.preview.action.download-pdf').click(),
    ]);
    const pdfBufAfterMutation = fs.readFileSync((await pdfDownloadAfterMutation.path())!);
    expect(sha256(pdfBufAfterMutation)).toBe(hashBeforeMutation);

    const [zipDownloadAfterMutation] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('reports.batched.preview.action.download-zip').click(),
    ]);
    const zipBufAfterMutation = fs.readFileSync((await zipDownloadAfterMutation.path())!);
    expect(sha256(zipBufAfterMutation)).toBe(zipHashBeforeMutation);
    await page.getByTestId('reports.batched.preview.action.close').click();

    // 3. Multi-property / two-owner isolation test:
    //    Generate ONE batch containing BOTH Sample property + Cedar Court [TRAINING] with MC-101 attached to Sample property
    await page.getByTestId('reports.batched.action.create').click();
    await page.getByTestId('reports.batched.action.create-new').click();
    // Sample property is checked by default; also check Cedar Court [TRAINING]
    await page.getByTestId('reports.batched.wizard.property.prop-cedar-court').click();
    await page.getByTestId('reports.batched.wizard.action.next').click(); // Step 2
    await page.getByTestId('reports.batched.wizard.action.next').click(); // Step 3
    await page.getByTestId('reports.batched.wizard.action.next').click(); // Step 4
    await page.getByTestId('reports.batched.wizard.attach-mc101').click(); // Attached to Sample property
    await page.getByTestId('reports.batched.wizard.action.next').click(); // Step 5
    await page.getByTestId('reports.batched.wizard.action.next').click(); // Step 6
    await page.getByTestId('reports.batched.wizard.action.generate').click();
    await expect(page.getByTestId('reports.batched.wizard')).toBeHidden();
    await expect(page.getByTestId('reports.batched.table')).toContainText('Cedar Court [TRAINING]');

    // Share with Packet Test Owner [TRAINING] (Cedar Court) and Seeded test owner (Sample property)
    await page.locator('[data-testid$=".preview"]').first().click();
    await page.getByTestId('reports.batched.preview.action.share').click();
    await expect(page.getByTestId('reports.batched.share-modal')).toBeVisible();
    await expect(page.getByTestId('reports.batched.share.owner.owner-packet-test')).toBeChecked();
    await expect(page.getByTestId('reports.batched.share.owner.owner-sample-seeded')).toBeChecked();
    await page.getByTestId('reports.batched.share.action.next').click();
    await page.getByTestId('reports.batched.share.action.confirm').click();
    await expect(page.getByTestId('reports.batched.share-modal')).toBeHidden();

    // Switch to Packet Test Owner [TRAINING] -> download PDF -> parse with pdf-lib -> ONLY 3 pages (Cedar Court only, NO Sample property, NO MC-101)
    await page.goto('/rentals/rental-owners/owner-packet-test');
    await page.getByTestId('rentals.owner-detail.action.sign-in-owner').click();
    await page.getByTestId('owner-portal.role-switch.confirm').click();
    await page.getByTestId('owner-portal.nav.documents').click();

    await page.locator('[data-testid^="owner-portal.documents.open."]').first().click();
    await expect(page.getByTestId('reports.batched.preview-modal')).toContainText('Cedar Court [TRAINING]');
    await expect(page.getByTestId('reports.batched.preview-modal')).not.toContainText('Sample property');
    await expect(page.getByTestId('reports.batched.preview-modal')).not.toContainText('MC-101');

    const [cedarOwnerPdfDl] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('reports.batched.preview.action.download-pdf').click(),
    ]);
    const cedarOwnerBuf = fs.readFileSync((await cedarOwnerPdfDl.path())!);
    const cedarOwnerPdf = await PDFDocument.load(cedarOwnerBuf);
    expect(cedarOwnerPdf.getPageCount()).toBe(3);
    const cedarPdfText = await extractPdfText(cedarOwnerBuf);
    expect(cedarPdfText).toContain('Cedar Court [TRAINING]');
    expect(cedarPdfText).not.toContain('Sample property');
    expect(cedarPdfText).not.toContain('MC-101');
    await page.getByTestId('reports.batched.preview.action.close').click();
    await page.getByTestId('owner-portal.action.return-staff').click();

    // Switch to Seeded test owner -> download PDF -> parse with pdf-lib + extract real PDF text -> ONLY 6 pages (Sample property + MC-101, NO Cedar Court)
    await page.goto('/rentals/rental-owners/owner-sample-seeded');
    await page.getByTestId('rentals.owner-detail.action.sign-in-owner').click();
    await page.getByTestId('owner-portal.role-switch.confirm').click();
    await page.getByTestId('owner-portal.nav.documents').click();

    await page.locator('[data-testid^="owner-portal.documents.open."]').first().click();
    await expect(page.getByTestId('reports.batched.preview-modal')).toContainText('Sample property');
    await expect(page.getByTestId('reports.batched.preview-modal')).toContainText('MC-101');
    await expect(page.getByTestId('reports.batched.preview-modal')).not.toContainText('Cedar Court');

    const [sampleOwnerPdfDl] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('reports.batched.preview.action.download-pdf').click(),
    ]);
    const sampleOwnerBuf = fs.readFileSync((await sampleOwnerPdfDl.path())!);
    const sampleOwnerPdf = await PDFDocument.load(sampleOwnerBuf);
    expect(sampleOwnerPdf.getPageCount()).toBe(6);
    const samplePdfText = await extractPdfText(sampleOwnerBuf);
    expect(samplePdfText).toContain('Sample property');
    expect(samplePdfText).toContain('MC-101');
    expect(samplePdfText).not.toContain('Cedar Court');
    await page.getByTestId('reports.batched.preview.action.close').click();
    await page.getByTestId('owner-portal.action.return-staff').click();

    // 4. Phase 3.2 Missing Artifact Fail-Closed Check: clear IndexedDB artifact store, reload,
    //    and confirm preview surfaces explicit "Document unavailable" error instead of regenerating!
    await page.goto('/reports/batched');
    await page.evaluate(
      () =>
        new Promise<void>((resolve, reject) => {
          const req = indexedDB.open('buildium-training-sandbox-blobs-v1', 1);
          req.onsuccess = () => {
            const db = req.result;
            const tx = db.transaction('artifacts', 'readwrite');
            tx.objectStore('artifacts').clear();
            tx.oncomplete = () => {
              db.close();
              resolve();
            };
            tx.onerror = () => reject(tx.error);
          };
          req.onerror = () => reject(req.error);
        })
    );
    await page.reload();
    await page.locator('[data-testid$=".preview"]').first().click();
    await expect(page.getByTestId('reports.batched.preview.unavailable-error')).toBeVisible();
    await expect(page.getByTestId('reports.batched.preview.unavailable-error')).toContainText(
      'Document unavailable'
    );
    await expect(page.getByTestId('reports.batched.preview.action.share')).toBeDisabled();
    await page.getByTestId('reports.batched.preview.action.close').click();

    await page.goto('/__dev/reset');
    expect(consoleErrors).toEqual([]);
  });
});
