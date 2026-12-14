import { expect, test } from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

const SCREENSHOT_DIR = path.resolve(process.cwd(), 'docs/screenshots/phase-07');

test.describe('Phase 7 — Complete Accounting Foundations & Remaining Accounting Screens', () => {
  test.beforeAll(async () => {
    await fs.mkdir(SCREENSHOT_DIR, { recursive: true });
  });

  test('Foundation A: durable bill attachments persist across reload, download verified bytes, and never mutate bill financials', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    await page.goto('/__dev/reset');
    await expect(page).toHaveURL(/\/rentals\/rent-roll$/);

    await page.goto('/accounting/bills/unpaid');
    await expect(page.getByTestId('accounting.bills.action.record-bill')).toBeVisible();

    // Open Record Bill modal and attach a real file before saving
    await page.getByTestId('accounting.bills.action.record-bill').click();
    await expect(page.getByTestId('accounting.bill-modal')).toBeVisible();

    const invoiceBytes = Buffer.from('PHASE7 VENDOR INVOICE #P7-BILL-101 — AMOUNT $275.00\n');
    const expectedSha = crypto.createHash('sha256').update(invoiceBytes).digest('hex');

    await page.getByTestId('accounting.bill-modal.input.attachments').setInputFiles({
      name: 'PHASE7-INV-101.txt',
      mimeType: 'text/plain',
      buffer: invoiceBytes,
    });
    await expect(
      page.getByTestId('accounting.bill-modal.staged-file.PHASE7-INV-101.txt')
    ).toBeVisible();

    // Fill required bill fields
    await page.getByTestId('accounting.bill-modal.select.vendor').click();
    await page.getByRole('option', { name: 'Sample vendor' }).click();

    await page.getByTestId('accounting.bill-modal.input.ref-no').fill('P7-REF-101');
    await page.getByTestId('accounting.bill-modal.input.memo').fill('Phase 7 durable invoice test');
    await page.getByTestId('accounting.bill-modal.row.0.property').selectOption('prop-sample');
    await page.getByTestId('accounting.bill-modal.row.0.account').selectOption('repairs');
    await page.getByTestId('accounting.bill-modal.row.0.description').fill('Phase 7 invoice with attachment');
    await page.getByTestId('accounting.bill-modal.row.0.amount').fill('275.00');
    await page.getByTestId('accounting.bill-modal.row.0.amount').blur();

    await page.getByTestId('accounting.bill-modal.action.save-view').click();
    await expect(page.getByTestId('accounting.bill-modal')).toBeHidden();

    // Verify bill details & durable attachment panel opened automatically
    const panel = page.getByTestId('accounting.bills.saved-view-panel');
    await expect(panel).toBeVisible();
    await expect(page.getByTestId('accounting.bills.saved-view-panel.total')).toHaveText('$275.00');
    await expect(page.getByTestId('accounting.bills.saved-view-panel.remaining')).toHaveText('$275.00');
    await expect(page.getByTestId('accounting.bills.attachments.item.PHASE7-INV-101.txt')).toBeVisible();
    await expect(page.getByTestId('accounting.bills.attachments.sha.PHASE7-INV-101.txt')).toContainText(
      expectedSha.slice(0, 12)
    );

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '01-bill-attachments-panel.png'),
      fullPage: false,
    });

    // Reload browser and confirm bill attachment survives durably in IndexedDB
    await page.reload();
    await expect(page.getByTestId('accounting.bills.action.record-bill')).toBeVisible();

    const billRowButton = page.locator('button', { hasText: 'P7-REF-101' }).first();
    await expect(billRowButton).toBeVisible();
    await billRowButton.click();

    await expect(page.getByTestId('accounting.bills.attachments.item.PHASE7-INV-101.txt')).toBeVisible();

    // Trigger real verified binary download and compare exact bytes
    const downloadPromise = page.waitForEvent('download');
    await page.getByTestId('accounting.bills.attachments.download.PHASE7-INV-101.txt').click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe('PHASE7-INV-101.txt');
    const downloadedPath = await download.path();
    expect(downloadedPath).toBeTruthy();
    const downloadedBytes = await fs.readFile(downloadedPath!);
    expect(Buffer.compare(downloadedBytes, invoiceBytes)).toBe(0);

    // Attach a second file onto existing bill and confirm bill totals are untouched
    const receiptBytes = Buffer.from('PHASE7 SUPPORTING RECEIPT #P7-RCP-102\n');
    await page.getByTestId('accounting.bills.attachments.input.file').setInputFiles({
      name: 'PHASE7-RCP-102.txt',
      mimeType: 'text/plain',
      buffer: receiptBytes,
    });
    await expect(page.getByTestId('accounting.bills.attachments.item.PHASE7-RCP-102.txt')).toBeVisible();
    await expect(page.getByTestId('accounting.bills.saved-view-panel.total')).toHaveText('$275.00');
    await expect(page.getByTestId('accounting.bills.saved-view-panel.remaining')).toHaveText('$275.00');

    // Remove second attachment and confirm financial totals remain completely unchanged
    await page.getByTestId('accounting.bills.attachments.remove.PHASE7-RCP-102.txt').click();
    await expect(page.getByTestId('accounting.bills.attachments.item.PHASE7-RCP-102.txt')).toHaveCount(0);
    await expect(page.getByTestId('accounting.bills.saved-view-panel.total')).toHaveText('$275.00');
    await expect(page.getByTestId('accounting.bills.saved-view-panel.remaining')).toHaveText('$275.00');

    expect(consoleErrors).toEqual([]);
  });

  test('Foundation B: Rent Roll and Delinquent Tenants produce real downloadable PDF and CSV exports with active filters and totals', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    await page.goto('/__dev/reset');
    await expect(page).toHaveURL(/\/rentals\/rent-roll$/);

    // 1. Rent Roll real PDF + CSV downloads
    await page.goto('/reports/rent-roll');
    await page.getByTestId('reports.common.input.report-message').fill('Phase 7 Rent Roll Export Check');
    await page.getByTestId('reports.common.action.run-report').click();
    await expect(page.getByTestId('reports.rent-roll.results.table')).toBeVisible();

    // Download CSV
    await page.getByTestId('reports.common.action.export').click();
    const csvDownloadPromise = page.waitForEvent('download');
    await page.getByRole('menuitem', { name: /CSV/i }).click();
    const csvDownload = await csvDownloadPromise;
    expect(csvDownload.suggestedFilename()).toMatch(/\.csv$/i);
    const csvText = await fs.readFile((await csvDownload.path())!, 'utf8');
    expect(csvText).toContain('Rent roll');
    expect(csvText).toContain('Phase 7 Rent Roll Export Check');
    expect(csvText).toContain('Generated');
    expect(csvText).toContain('Total');

    // Download real PDF
    await page.getByTestId('reports.common.action.export').click();
    const pdfDownloadPromise = page.waitForEvent('download');
    await page.getByRole('menuitem', { name: /PDF.*Portrait/i }).click();
    const pdfDownload = await pdfDownloadPromise;
    expect(pdfDownload.suggestedFilename()).toMatch(/\.pdf$/i);
    const pdfBuf = await fs.readFile((await pdfDownload.path())!);
    expect(pdfBuf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    expect(pdfBuf.byteLength).toBeGreaterThan(800);

    // 2. Delinquent Tenants CSV export
    await page.goto('/reports/delinquent-tenants');
    await page.getByTestId('reports.common.action.run-report').click();
    await expect(page.getByTestId('reports.delinquent.results.row.training-05')).toBeVisible();

    await page.getByTestId('reports.common.action.export').click();
    const delinqCsvPromise = page.waitForEvent('download');
    await page.getByRole('menuitem', { name: /CSV/i }).click();
    const delinqCsv = await delinqCsvPromise;
    const delinqText = await fs.readFile((await delinqCsv.path())!, 'utf8');
    expect(delinqText).toContain('Delinquent tenants');
    expect(delinqText).toContain('450.00');

    expect(consoleErrors).toEqual([]);
  });

  test('Foundation C: charge-level AR allocation tracks multi-month open charges, FIFO partial receipts, and ledger status', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    await page.goto('/__dev/reset');
    await expect(page).toHaveURL(/\/rentals\/rent-roll$/);

    await page.goto('/rentals/leases/lease-training-05/financials/ledger');
    await expect(page.getByTestId('rentals.ledger.balance.current')).toHaveText('$450.00');
    await expect(page.getByTestId('rentals.ledger.ar-summary')).toContainText('Partially paid');

    // Enter a second charge for December ($600.00)
    await page.getByTestId('rentals.ledger.action.enter-charge').click();
    await page.getByTestId('rentals.charge-form.input.date').fill('12/1/2026');
    await page.getByTestId('rentals.charge-form.input.amount').fill('$600.00');
    await page.getByTestId('rentals.charge-form.input.amount').blur();
    await page.getByTestId('rentals.charge-form.input.memo').fill('December supplemental rent');
    await page.getByTestId('rentals.charge-form.action.save').click();

    await expect(page.getByTestId('rentals.ledger.balance.current')).toHaveText('$1,050.00');
    await expect(page.getByTestId('rentals.ledger.ar-summary')).toContainText('Open charges (2)');

    // Receive $700.00 payment -> FIFO clears $450.00 Nov balance + $250.00 of Dec charge, leaving $350.00 on Dec
    await page.getByTestId('rentals.ledger.action.receive-payment').click();
    await expect(page.getByTestId('rentals.payment-form.charge-allocations')).toBeVisible();

    await page.getByTestId('rentals.payment-form.input.date').fill('12/5/2026');
    await page.getByTestId('rentals.payment-form.input.amount').fill('$700.00');
    await page.getByTestId('rentals.payment-form.input.amount').blur();
    await page.getByTestId('rentals.payment-form.input.check-number').fill('7070');
    await page.getByTestId('rentals.payment-form.input.memo').fill('Phase 7 multi-charge FIFO payment');
    await expect(page.getByTestId('rentals.payment-form.charge-total')).toHaveText('$700.00');
    await page.getByTestId('rentals.payment-form.action.save').click();

    await expect(page).toHaveURL(/\/rentals\/leases\/lease-training-05\/financials\/ledger$/);
    await expect(page.getByTestId('rentals.ledger.balance.current')).toHaveText('$350.00');
    await expect(page.getByTestId('rentals.ledger.ar-summary')).toContainText('Open charges (1)');
    await expect(page.getByTestId('rentals.ledger.ar-summary')).toContainText('December supplemental rent');
    await expect(page.getByTestId('rentals.ledger.ar-summary')).toContainText('$350.00');

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '02-charge-level-ar-ledger.png'),
      fullPage: false,
    });

    expect(consoleErrors).toEqual([]);
  });

  test('Remaining 10 Accounting screens: General Ledger, Chart of Accounts, Consolidated Cash Flow, Unpaid Bills by Vendor, and honest previews render cleanly', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    await page.goto('/__dev/reset');
    await expect(page).toHaveURL(/\/rentals\/rent-roll$/);

    // 1. General Ledger (Sandbox-only)
    await page.goto('/accounting/general-ledger');
    await expect(page.getByTestId('accounting.general-ledger.page')).toBeVisible();
    await expect(page.getByTestId('accounting.general-ledger.summary.balance-status')).toContainText('Balanced');
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '03-general-ledger.png'),
      fullPage: false,
    });

    // Export GL CSV
    const glCsvPromise = page.waitForEvent('download');
    await page.getByTestId('accounting.general-ledger.export-csv').click();
    const glCsv = await glCsvPromise;
    const glText = await fs.readFile((await glCsv.path())!, 'utf8');
    expect(glText).toContain('General ledger');

    // 2. Chart of Accounts (Sandbox-only)
    await page.goto('/accounting/chart-of-accounts');
    await expect(page.getByTestId('accounting.chart-of-accounts.page')).toBeVisible();
    await expect(page.getByTestId('accounting.chart-of-accounts.table')).toContainText('Accounts Receivable');
    await expect(page.getByTestId('accounting.chart-of-accounts.table')).toContainText('Accounts Payable');
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '04-chart-of-accounts.png'),
      fullPage: false,
    });

    // 3. Cash Flow Statement Consolidated (Sandbox-only)
    await page.goto('/reports/cash-flow-statement-consolidated');
    await expect(page.getByTestId('reports.cash-flow-consolidated.page')).toBeVisible();
    await page.getByTestId('reports.common.action.run-report').click();
    await expect(page.getByTestId('reports.cash-flow-consolidated.table')).toBeVisible();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '05-cash-flow-consolidated.png'),
      fullPage: false,
    });

    // 4. Unpaid Bills by Vendor (Sandbox-only)
    await page.goto('/reports/unpaid-bills-by-vendor');
    await expect(page.getByTestId('reports.unpaid-bills-by-vendor.page')).toBeVisible();
    await page.getByTestId('reports.common.action.run-report').click();
    await expect(page.getByTestId('reports.unpaid-bills-by-vendor.table')).toBeVisible();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '06-unpaid-bills-by-vendor.png'),
      fullPage: false,
    });

    // 5-10. Honest overview / preview / offline boundary accounting routes
    const previewChecks: Array<{ route: string; testId: string }> = [
      { route: '/accounting/financials', testId: 'accounting.financials.page' },
      { route: '/accounting/company-financials', testId: 'accounting.company-financials.page' },
      { route: '/accounting/recurring-transactions', testId: 'accounting.recurring-transactions.page' },
      { route: '/accounting/eft-approvals', testId: 'accounting.eft-approvals.page' },
      { route: '/accounting/budgets', testId: 'accounting.budgets.page' },
      { route: '/accounting/1099-tax-filings', testId: 'accounting.1099-tax-filings.page' },
    ];

    for (const check of previewChecks) {
      await page.goto(check.route);
      await expect(page.getByTestId(check.testId)).toBeVisible();
    }

    // Final reset
    await page.goto('/__dev/reset');
    await expect(page).toHaveURL(/\/rentals\/rent-roll$/);
    expect(consoleErrors).toEqual([]);
  });
});
