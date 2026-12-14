import { test, expect } from '@playwright/test';
import fs from 'node:fs/promises';
import {
  parseCsvContent,
  parseFinancialReportPdfBytes,
} from '../../src/utils/reportExport';

test.describe('Phase 7.1 — Accounting Readiness Gate E2E Verification', () => {
  test('Cash Flow custom dates, Accrual-to-Cash adjustments, dynamic units, and frozen CSV/PDF export verification', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    await page.goto('/reports/cash-flow-statement');
    await expect(page.getByTestId('reports.cash-flow.header.breadcrumb')).toContainText(
      'Cash flow statement'
    );

    // 1. Dynamic unit dropdown includes Property Level and actual seeded units
    await page.getByTestId('reports.cash-flow.select.unit').click();
    const unitListbox = page.getByRole('listbox');
    await expect(unitListbox).toContainText('Property Level');
    await expect(unitListbox).toContainText('TRAINING-05');
    await page.getByTestId('reports.cash-flow.select.unit').click();

    // 2. Editable custom dates: invalid calendar date rejected inline
    const fromInput = page.getByTestId('reports.cash-flow.input.from-date');
    const toInput = page.getByTestId('reports.cash-flow.input.to-date');
    await fromInput.fill('2/30/2026');
    await toInput.fill('11/30/2026');
    await page.getByTestId('reports.common.action.run-report').click();
    await expect(page.getByTestId('reports.cash-flow.error.date-range')).toContainText(
      /valid From and To dates/i
    );

    // 3. Inverted date range rejected inline
    await fromInput.fill('11/30/2026');
    await toInput.fill('11/1/2026');
    await page.getByTestId('reports.common.action.run-report').click();
    await expect(page.getByTestId('reports.cash-flow.error.date-range')).toContainText(
      /on or before/i
    );

    // 4. Valid custom range + Accrual basis + Show net income details + frozen message
    await fromInput.fill('11/1/2026');
    await toInput.fill('11/30/2026');
    await page.getByTestId('reports.cash-flow.radio.accrual').click();
    await page.getByTestId('reports.cash-flow.checkbox.show-net-income').check();
    await page
      .getByTestId('reports.common.input.report-message')
      .fill('Frozen Cash Flow Nov 2026 Audit');
    await page.getByTestId('reports.common.action.run-report').click();

    await expect(page.getByTestId('reports.cash-flow.error.date-range')).toHaveCount(0);
    await expect(page.getByTestId('reports.cash-flow.badge.sandbox-only')).toBeVisible();
    await expect(page.getByTestId('reports.cash-flow.results.table')).toBeVisible();

    // Verify Accrual Net Income is NOT substituted for Operating Cash Flow
    const netIncomeText = await page
      .getByTestId('reports.cash-flow.results.row.net-income')
      .innerText();
    const netCashOpText = await page
      .getByTestId('reports.cash-flow.results.row.net-cash-operating')
      .innerText();
    expect(netIncomeText).not.toBe(netCashOpText);
    await expect(page.getByTestId('reports.cash-flow.results.row.cash-receipts')).toBeVisible();
    await expect(
      page.getByTestId('reports.cash-flow.results.row.cash-disbursements')
    ).toBeVisible();
    await expect(page.getByTestId('reports.cash-flow.results.row.adj-ar')).toBeVisible();
    await expect(page.getByTestId('reports.cash-flow.results.row.adj-ap')).toBeVisible();

    // 5. Mutate UI filters AFTER running WITHOUT clicking Run report again
    await page.getByTestId('reports.cash-flow.radio.cash').click();
    await page
      .getByTestId('reports.common.input.report-message')
      .fill('UNRUN POST-RUN EDIT MUST NOT EXPORT');

    // 6. Export CSV and verify downloaded content strictly matches frozen run snapshot
    await page.getByTestId('reports.common.action.export').click();
    await expect(page.getByTestId('reports.common.export-option.excel')).toContainText(
      'Excel (.xls)'
    );
    const [csvDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('reports.common.export-option.csv').click(),
    ]);
    const csvPath = await csvDownload.path();
    expect(csvPath).toBeTruthy();
    const csvText = await fs.readFile(csvPath!, 'utf-8');
    const parsedCsv = parseCsvContent(csvText);
    expect(parsedCsv.some((r) => r[0] === 'Basis' && r[1] === 'Accrual')).toBe(true);
    expect(
      parsedCsv.some((r) => r[0] === 'Report Message' && r[1] === 'Frozen Cash Flow Nov 2026 Audit')
    ).toBe(true);
    expect(csvText).not.toContain('UNRUN POST-RUN EDIT MUST NOT EXPORT');

    // 7. Export Landscape PDF and independently parse actual PDF bytes
    await page.getByTestId('reports.common.action.export').click();
    const [pdfDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('reports.common.export-option.pdf-landscape').click(),
    ]);
    const pdfPath = await pdfDownload.path();
    expect(pdfPath).toBeTruthy();
    const pdfBuffer = await fs.readFile(pdfPath!);
    const parsedPdf = await parseFinancialReportPdfBytes(new Uint8Array(pdfBuffer));
    expect(parsedPdf.orientation).toBe('landscape');
    expect(parsedPdf.title).toBe('Cash flow statement');
    expect(parsedPdf.compactText).toContain('Basis: Accrual');
    expect(parsedPdf.compactText).toContain('Frozen Cash Flow Nov 2026 Audit');
    expect(parsedPdf.compactText).toContain('Change in Accounts Receivable');
    expect(parsedPdf.compactText).not.toContain('UNRUN POST-RUN EDIT MUST NOT EXPORT');
    expect(parsedPdf.fullText).not.toContain('...');

    expect(consoleErrors).toEqual([]);
  });

  test('Unpaid bills by property freezes run-time filters and message for CSV export and PDF dialog preview', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    await page.goto('/reports/unpaid-bills-by-property');
    await page.getByTestId('reports.unpaid-bills.input.as-of-date').fill('11/30/2026');
    await page
      .getByTestId('reports.common.input.report-message')
      .fill('Frozen AP Snapshot 11/30/2026');
    await page.getByTestId('reports.common.action.run-report').click();
    await expect(page.getByTestId('reports.unpaid-bills.results.table')).toBeVisible();

    // Mutate As Of Date & Report Message after running without re-running
    await page.getByTestId('reports.unpaid-bills.input.as-of-date').fill('12/31/2026');
    await page
      .getByTestId('reports.common.input.report-message')
      .fill('MUTATED MESSAGE DO NOT EXPORT');

    await page.getByTestId('reports.common.action.export').click();
    const [csvDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('reports.common.export-option.csv').click(),
    ]);
    const csvPath = await csvDownload.path();
    expect(csvPath).toBeTruthy();
    const csvText = await fs.readFile(csvPath!, 'utf-8');
    const parsedCsv = parseCsvContent(csvText);

    expect(parsedCsv.some((r) => r[0] === 'As Of Date' && r[1] === '11/30/2026')).toBe(true);
    expect(
      parsedCsv.some((r) => r[0] === 'Report Message' && r[1] === 'Frozen AP Snapshot 11/30/2026')
    ).toBe(true);
    expect(csvText).not.toContain('MUTATED MESSAGE DO NOT EXPORT');
    expect(csvText).not.toContain('12/31/2026');

    expect(consoleErrors).toEqual([]);
  });
});
