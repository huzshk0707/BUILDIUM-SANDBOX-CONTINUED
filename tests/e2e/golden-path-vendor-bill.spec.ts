import { expect, test } from '@playwright/test';

test.describe('Golden Path 2 — Vendor Bill Lifecycle & PDF Export (Live Mode)', () => {
  test('record bill, verify unpaid bills, run unpaid bills report, test empty vendor, export PDF preview and print', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => {
      consoleErrors.push(err.message);
    });

    // Step 1: Reset sandbox state to clean seed via /__dev/reset
    await page.goto('/__dev/reset');
    await expect(page).toHaveURL(/\/rentals\/rent-roll$/);

    // Step 2: Navigate via Accounting -> Bills and confirm seed bill MC-102 is present
    await page.getByTestId('nav.sidebar.accounting').hover();
    await page.getByTestId('nav.flyout.accounting.bills').click();
    await expect(page).toHaveURL(/\/accounting\/bills\/unpaid$/);
    await expect(page.getByTestId('accounting.bills.table.row.bill-1')).toBeVisible();
    await expect(page.getByTestId('accounting.bills.table.row.bill-1.overdue-badge')).toHaveText(
      'OVERDUE'
    );

    // Step 3: Record a second vendor bill ($75.00, MC-103) for Sample vendor
    await page.getByTestId('accounting.bills.action.record-bill').click();
    await expect(page.getByTestId('accounting.bill-modal')).toBeVisible();

    await page.getByTestId('accounting.bill-modal.input.date').fill('11/10/2026');
    await page.getByTestId('accounting.bill-modal.input.due-date').fill('11/25/2026');

    const vendorInput = page.getByTestId('accounting.bill-modal.select.vendor');
    await vendorInput.click();
    await page.getByRole('option', { name: 'Sample vendor' }).click();

    await page.getByTestId('accounting.bill-modal.input.ref-no').fill('MC-103');
    await page.getByTestId('accounting.bill-modal.input.memo').fill('E2E HVAC filter service');

    await page.getByTestId('accounting.bill-modal.row.0.property').selectOption('prop-sample');
    await page.getByTestId('accounting.bill-modal.row.0.account').selectOption('repairs');
    await page.getByTestId('accounting.bill-modal.row.0.description').fill('Filter replacement');
    await page.getByTestId('accounting.bill-modal.row.0.amount').fill('75.00');

    await expect(page.getByTestId('accounting.bill-modal.summary.total')).toHaveText(
      'Total bill amount: $75.00'
    );
    await page.getByTestId('accounting.bill-modal.action.save').click();

    // Step 4: Verify Unpaid bills now lists 2 matches ($75.00 + $75.00) with OVERDUE badges
    await expect(page.getByTestId('accounting.bill-modal')).toBeHidden();
    await expect(page.getByTestId('accounting.bills.header.match-count')).toHaveText('2 matches');
    const billsTable = page.getByTestId('accounting.bills.table');
    await expect(billsTable).toContainText('MC-102');
    await expect(billsTable).toContainText('MC-103');
    await expect(billsTable).toContainText('$75.00');
    await expect(billsTable.locator('tbody tr', { hasText: 'MC-103' })).toContainText('OVERDUE');

    // Step 5: Navigate via Reports -> search "Unpaid bills" -> open Unpaid bills by property
    await page.getByTestId('nav.sidebar.reports').click();
    await expect(page).toHaveURL(/\/reports$/);

    await page.getByTestId('reports.catalog.input.search').fill('Unpaid bills');
    await page.getByTestId('reports.catalog.item.unpaid-bills-by-property').click();
    await expect(page).toHaveURL(/\/reports\/unpaid-bills-by-property$/);

    // Step 6: Run report for default Sample vendor as of 11/30/2026 -> assert 2 rows & $150.00 Grand total
    await page.getByTestId('reports.common.action.run-report').click();
    const reportTable = page.getByTestId('reports.unpaid-bills.results.table');
    await expect(reportTable).toBeVisible();
    await expect(reportTable).toContainText('MC-102');
    await expect(reportTable).toContainText('MC-103');
    await expect(reportTable).toContainText('150.00');

    // Step 7: Switch vendor to Buildium and re-run -> assert no-results banner
    await page.getByTestId('reports.unpaid-bills.select.vendor').click();
    await page.getByTestId('reports.unpaid-bills.select.vendor.option-buildium').click();
    await page.getByTestId('reports.common.action.run-report').click();
    await expect(page.getByTestId('reports.unpaid-bills.alert.no-results')).toBeVisible();

    // Step 8: Switch vendor back to Sample vendor and re-run -> assert 2 rows & $150.00 return
    await page.getByTestId('reports.unpaid-bills.select.vendor').click();
    await page.getByTestId('reports.unpaid-bills.select.vendor.option-sample-vendor').click();
    await page.getByTestId('reports.common.action.run-report').click();
    await expect(reportTable).toBeVisible();
    await expect(reportTable).toContainText('MC-102');
    await expect(reportTable).toContainText('MC-103');
    await expect(reportTable).toContainText('150.00');

    // Step 9: Mock window.print(), open Export -> PDF - Portrait (.pdf), verify preview, trigger print, cancel
    await page.evaluate(() => {
      (window as unknown as { __printCalls: number }).__printCalls = 0;
      window.print = () => {
        (window as unknown as { __printCalls: number }).__printCalls += 1;
      };
    });

    await page.getByTestId('reports.common.action.export').click();
    await page.getByTestId('reports.common.export-option.pdf-portrait').click();

    const exportModal = page.getByTestId('reports.export-modal');
    await expect(exportModal).toBeVisible();
    const previewPage = page.getByTestId('reports.export-modal.preview.page');
    await expect(previewPage).toBeVisible();
    await expect(previewPage).toContainText('MC-102');
    await expect(previewPage).toContainText('MC-103');
    await expect(previewPage).toContainText('150.00');

    await page.getByTestId('reports.export-modal.action.export').click();
    const printCalls = await page.evaluate(
      () => (window as unknown as { __printCalls: number }).__printCalls
    );
    expect(printCalls).toBe(1);

    await page.getByTestId('reports.export-modal.action.cancel').click();
    await expect(exportModal).toBeHidden();

    // Step 10: Clean up persisted sandbox state via /__dev/reset
    await page.goto('/__dev/reset');
    await expect(page).toHaveURL(/\/rentals\/rent-roll$/);
    expect(consoleErrors).toEqual([]);
  });
});
