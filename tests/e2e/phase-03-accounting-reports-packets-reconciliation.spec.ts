import fs from 'node:fs';
import { expect, test } from '@playwright/test';

test.describe('Phase 3 — Accounting, Banking, Reports, Batched Packets, Owner Portal & Reconciliation', () => {
  test('full Phase 3 end-to-end verification: bills & check pay, multi-property aging, November close, PDF/ZIP owner packets, Owner Portal isolation, manual reconciliation, settings & practice mode', async ({
    page,
  }) => {
    test.setTimeout(120_000);

    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => {
      consoleErrors.push(err.message);
    });

    // -------------------------------------------------------------------------
    // 1. Clean reset
    // -------------------------------------------------------------------------
    await page.goto('/__dev/reset');
    await expect(page).toHaveURL(/\/rentals\/rent-roll$/);

    // -------------------------------------------------------------------------
    // 2. Record MC-101 ($150, 11/8/2026, due 11/15/2026) and pay ONLY MC-101 by check (11/12/2026)
    // -------------------------------------------------------------------------
    await page.goto('/accounting/bills/unpaid');
    await expect(page.getByTestId('accounting.bills.table.row.bill-1')).toBeVisible();

    await page.getByTestId('accounting.bills.action.record-bill').click();
    await expect(page.getByTestId('accounting.bill-modal')).toBeVisible();

    await page.getByTestId('accounting.bill-modal.input.date').fill('11/8/2026');
    await page.getByTestId('accounting.bill-modal.input.due-date').fill('11/15/2026');
    await page.getByTestId('accounting.bill-modal.select.vendor').click();
    await page.getByRole('option', { name: 'Sample vendor' }).click();
    await page.getByTestId('accounting.bill-modal.input.ref-no').fill('MC-101');
    await page.getByTestId('accounting.bill-modal.input.memo').fill('Buildium training sample - paid repair');
    await page.getByTestId('accounting.bill-modal.row.0.property').selectOption('prop-sample');
    await page.getByTestId('accounting.bill-modal.row.0.account').selectOption('repairs');
    await page.getByTestId('accounting.bill-modal.row.0.description').fill('Practice repair - pay by check');
    await page.getByTestId('accounting.bill-modal.row.0.amount').fill('150.00');
    await page.getByTestId('accounting.bill-modal.action.save').click();

    await expect(page.getByTestId('accounting.bill-modal')).toBeHidden();
    await expect(page.getByTestId('accounting.bills.table')).toContainText('MC-101');
    await expect(page.getByTestId('accounting.bills.table')).toContainText('MC-102');

    // Pay bills -> by check
    await page.getByTestId('accounting.bills.action.pay-bills').click();
    await page.getByTestId('accounting.bills.action.pay-bills.by-check').click();
    await expect(page).toHaveURL(/\/accounting\/bills\/pay-by-check$/);
    await expect(page.getByTestId('accounting.pay-bills.page')).toBeVisible();

    // Select ONLY MC-101, set Pay Date 11/12/2026
    await page.getByTestId('accounting.pay-bills.checkbox.MC-101').click();
    await page.getByTestId('accounting.pay-bills.pay-date.MC-101').fill('11/12/2026');
    await expect(page.getByTestId('accounting.pay-bills.footer.total')).toContainText('$150.00');

    await page.getByTestId('accounting.pay-bills.action.prepare-payment').click();
    await expect(page.getByTestId('accounting.pay-bills.prepare-modal')).toBeVisible();
    // Queue check(s) for printing must default to unchecked
    await expect(page.getByTestId('accounting.pay-bills.prepare-modal.queue-print')).not.toBeChecked();
    await page.getByTestId('accounting.pay-bills.prepare-modal.confirm').click();

    // Redirects to Bills; MC-102 remains in Unpaid bills, MC-101 moves to Paid bills
    await expect(page).toHaveURL(/\/accounting\/bills\/unpaid$/);
    await expect(page.getByTestId('accounting.bills.table')).toContainText('MC-102');
    await expect(page.getByTestId('accounting.bills.table')).not.toContainText('MC-101');

    await page.getByTestId('accounting.bills.tab.paid').click();
    await expect(page.getByTestId('accounting.bills.paid.table')).toContainText('MC-101');
    await expect(page.getByTestId('accounting.bills.paid.table')).toContainText('PAID');

    // Filter Paid bills by Reference number
    await page.getByTestId('accounting.bills.paid.filter.add-option').click();
    await page.getByTestId('accounting.bills.paid.filter.option.ref-no').click();
    await page.getByTestId('accounting.bills.paid.filter.ref-no').fill('MC-101');
    await expect(page.getByTestId('accounting.bills.paid.row.MC-101')).toBeVisible();

    // Verify $150 check posted to Trust account & persists across reload
    await page.goto('/accounting/banking/acct-trust/transactions');
    await expect(page.getByTestId('accounting.bank-detail.table')).toContainText('$150.00');
    await page.reload();
    await expect(page.getByTestId('accounting.bank-detail.table')).toContainText('$150.00');

    // -------------------------------------------------------------------------
    // 3. Record CC-201 ($90, 10/10/2026, due 10/20/2026, Cedar Court) via Save & View
    //    Create private property group & verify two-property aging ($75 + $90 = $165.00)
    // -------------------------------------------------------------------------
    await page.goto('/accounting/bills/unpaid');
    await page.getByTestId('accounting.bills.action.record-bill').click();
    await page.getByTestId('accounting.bill-modal.input.date').fill('10/10/2026');
    await page.getByTestId('accounting.bill-modal.input.due-date').fill('10/20/2026');
    await page.getByTestId('accounting.bill-modal.select.vendor').click();
    await page.getByRole('option', { name: 'Sample vendor' }).click();
    await page.getByTestId('accounting.bill-modal.input.ref-no').fill('CC-201');
    await page.getByTestId('accounting.bill-modal.input.memo').fill('Cedar Court October repair');
    await page.getByTestId('accounting.bill-modal.row.0.property').selectOption('prop-cedar-court');
    await page.getByTestId('accounting.bill-modal.row.0.account').selectOption('repairs');
    await page.getByTestId('accounting.bill-modal.row.0.description').fill('Cedar Court maintenance');
    await page.getByTestId('accounting.bill-modal.row.0.amount').fill('90.00');
    await page.getByTestId('accounting.bill-modal.action.save-view').click();

    await expect(page.getByTestId('accounting.bills.saved-view-panel')).toBeVisible();
    await expect(page.getByTestId('accounting.bills.saved-view-panel')).toContainText('CC-201');

    // Open Unpaid bills by property, create private group November Aging [TRAINING], verify $75 + $90 = $165.00
    await page.goto('/reports/unpaid-bills-by-property');
    await page.getByTestId('reports.unpaid-bills.action.manage-groups').click();
    await expect(page.getByTestId('reports.property-groups.modal')).toBeVisible();
    await page.getByTestId('reports.property-groups.input.name').fill('November Aging [TRAINING]');
    await page.getByTestId('reports.property-groups.action.save').click();
    await expect(page.getByTestId('reports.property-groups.modal')).toBeHidden();

    await page.getByTestId('reports.common.action.run-report').click();
    const unpaidTable = page.getByTestId('reports.unpaid-bills.results.table');
    await expect(unpaidTable).toContainText('MC-102');
    await expect(unpaidTable).toContainText('CC-201');
    await expect(unpaidTable).not.toContainText('MC-101');
    await expect(unpaidTable).toContainText('165.00');

    await page.getByTestId('reports.unpaid-bills.results.tab.summary').click();
    const summaryTable = page.getByTestId('reports.unpaid-bills.results.table');
    await expect(summaryTable).toContainText('Sample property');
    await expect(summaryTable).toContainText('Cedar Court [TRAINING]');
    await expect(summaryTable).toContainText('75.00');
    await expect(summaryTable).toContainText('90.00');
    await expect(summaryTable).toContainText('165.00');

    // -------------------------------------------------------------------------
    // 4. November Financial Close Suite (Income Statement Detailed, Balance Sheet,
    //    Cash Flow Statement, Income Statement by Unit, Rental Owner Statement)
    // -------------------------------------------------------------------------
    await page.goto('/reports/income-statement-detailed');
    await page.getByTestId('reports.common.action.run-report').click();
    await expect(page.getByTestId('reports.income-detailed.row.net-income')).toContainText('$2,095.95');
    await expect(page.getByTestId('reports.income-detailed.training-delta')).toContainText('$600.00');

    await page.getByTestId('reports.income-detailed.radio.accrual').click();
    await page.getByTestId('reports.common.action.run-report').click();
    await expect(page.getByTestId('reports.income-detailed.row.net-income')).toContainText('$3,265.00');

    await page.goto('/reports/balance-sheet');
    await page.getByTestId('reports.common.action.run-report').click();
    await expect(page.getByTestId('reports.balance-sheet.row.total-assets')).toContainText('$22,885.95');
    await expect(page.getByTestId('reports.balance-sheet.row.total-liabilities-equity')).toContainText('$22,885.95');

    await page.goto('/reports/cash-flow-statement');
    await page.getByTestId('reports.cash-flow.select.date-range').click();
    await page.getByRole('option', { name: 'Last Month' }).click();
    await page.getByTestId('reports.common.action.run-report').click();
    await expect(page.getByTestId('reports.cash-flow.results.table')).toContainText('8,745.95');

    await page.goto('/reports/income-statement-by-unit');
    await page.getByTestId('reports.income-by-unit.select.unit').selectOption('property-level');
    await page.getByTestId('reports.income-by-unit.select.account').selectOption('repairs');
    await page.getByTestId('reports.income-by-unit.radio.accrual').click();
    await page.getByTestId('reports.common.action.run-report').click();
    await expect(page.getByTestId('reports.income-by-unit.row.total-expense')).toContainText('$225.00');

    await page.getByTestId('reports.income-by-unit.radio.cash').click();
    await page.getByTestId('reports.common.action.run-report').click();
    await expect(page.getByTestId('reports.income-by-unit.row.total-expense')).toContainText('$754.05');

    await page.goto('/reports/rental-owner-statement');
    await page.getByTestId('reports.common.action.run-report').click();
    await expect(page.getByTestId('reports.owner-statement.ending-cash')).toContainText('$8,745.95');
    await expect(page.getByTestId('reports.owner-statement.available')).toContainText('$6,020.95');

    // -------------------------------------------------------------------------
    // 5. Batched Reports 6-Step Wizard + Real %PDF-1.4 & .zip Byte Verification
    // -------------------------------------------------------------------------
    await page.goto('/reports/batched');
    await page.getByTestId('reports.batched.action.create').click();
    await page.getByTestId('reports.batched.action.create-new').click();
    await expect(page.getByTestId('reports.batched.wizard')).toBeVisible();

    // Step 1 (Sample property default) -> Step 2 -> Step 3 -> Step 4 (attach MC-101) -> Step 5 -> Step 6 (Separate PDFs)
    await page.getByTestId('reports.batched.wizard.action.next').click();
    await page.getByTestId('reports.batched.wizard.action.next').click();
    await page.getByTestId('reports.batched.wizard.action.next').click();
    await page.getByTestId('reports.batched.wizard.attach-mc101').click();
    await expect(page.getByTestId('reports.batched.wizard.attachment.MC-101-TRAINING-INVOICE.pdf')).toBeVisible();
    await page.getByTestId('reports.batched.wizard.action.next').click();
    await page.getByTestId('reports.batched.wizard.action.next').click();
    await page.getByTestId('reports.batched.wizard.mode.separate').click();
    await page.getByTestId('reports.batched.wizard.action.generate').click();
    await expect(page.getByTestId('reports.batched.wizard')).toBeHidden();
    await expect(page.getByTestId('reports.batched.status-banner')).toBeVisible();
    const sampleBatchRow = page.locator('tr[data-property-ids="prop-sample"]').first();
    await expect(sampleBatchRow).toBeVisible();
    await sampleBatchRow.locator('[data-testid$=".preview"]').click();
    await expect(page.getByTestId('reports.batched.preview-modal')).toBeVisible();
    await expect(page.getByTestId('reports.batched.preview-modal')).toContainText('MC-101');

    // Verify genuine %PDF-1.4 download bytes
    const [pdfDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('reports.batched.preview.action.download-pdf').click(),
    ]);
    const pdfPath = await pdfDownload.path();
    expect(pdfPath).toBeTruthy();
    const pdfBytes = fs.readFileSync(pdfPath!);
    expect(pdfBytes.subarray(0, 8).toString('latin1')).toBe('%PDF-1.4');

    // Verify genuine PKZIP (.zip) download bytes
    const [zipDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('reports.batched.preview.action.download-zip').click(),
    ]);
    const zipPath = await zipDownload.path();
    expect(zipPath).toBeTruthy();
    const zipBytes = fs.readFileSync(zipPath!);
    expect(zipBytes[0]).toBe(0x50);
    expect(zipBytes[1]).toBe(0x4b);
    expect(zipBytes[2]).toBe(0x03);
    expect(zipBytes[3]).toBe(0x04);

    await page.getByTestId('reports.batched.preview.action.close').click();

    // -------------------------------------------------------------------------
    // 6. Create Cedar Court Packet -> Share Locally to Packet Test Owner ->
    //    Verify Staff Owner Files -> Switch to Rental Owner Portal -> Verify Isolation
    // -------------------------------------------------------------------------
    await page.getByTestId('reports.batched.action.create').click();
    await page.getByTestId('reports.batched.action.create-new').click();
    await expect(page.getByTestId('reports.batched.wizard')).toBeVisible();
    // Uncheck Sample property, check Cedar Court [TRAINING]
    await page.getByTestId('reports.batched.wizard.property.prop-sample').click();
    await page.getByTestId('reports.batched.wizard.property.prop-cedar-court').click();
    await page.getByTestId('reports.batched.wizard.action.next').click();
    await page.getByTestId('reports.batched.wizard.action.next').click();
    await page.getByTestId('reports.batched.wizard.action.next').click();
    await page.getByTestId('reports.batched.wizard.action.next').click();
    await page.getByTestId('reports.batched.wizard.action.next').click();
    await page.getByTestId('reports.batched.wizard.action.generate').click();

    // Wait for async PDF/ZIP generation & IndexedDB persistence before opening the Cedar Court batch
    await expect(page.getByTestId('reports.batched.wizard')).toBeHidden();
    const cedarBatchRow = page.locator('tr[data-property-ids="prop-cedar-court"]').first();
    await expect(cedarBatchRow).toBeVisible();
    await cedarBatchRow.locator('[data-testid$=".preview"]').click();
    await expect(page.getByTestId('reports.batched.preview-modal')).toBeVisible();
    await expect(page.getByTestId('reports.batched.preview-modal')).toContainText(
      'Cedar Court [TRAINING]'
    );
    await page.getByTestId('reports.batched.preview.action.share').click();
    await expect(page.getByTestId('reports.batched.share-modal')).toBeVisible();
    await page.getByTestId('reports.batched.share.action.next').click();
    await page.getByTestId('reports.batched.share.action.confirm').click();
    await expect(page.getByTestId('reports.batched.share-modal')).toBeHidden();
    await expect(page.getByTestId('reports.batched.status-banner')).toContainText('shared locally');

    // Verify staff owner detail Files -> Shared Reports readback (actual delivered row, not empty state)
    await page.goto('/rentals/rental-owners/owner-packet-test');
    const staffOwnerFilesTable = page.getByTestId('rentals.owner-detail.files-table');
    await expect(staffOwnerFilesTable).toContainText('Shared Reports');
    await expect(staffOwnerFilesTable).toContainText('Cedar-Court-TRAINING');
    await expect(staffOwnerFilesTable).not.toContainText('Sample property');

    // Switch to Rental Owner Portal via confirmation modal
    await page.getByTestId('rentals.owner-detail.action.sign-in-owner').click();
    await expect(page.getByTestId('owner-portal.role-switch-modal')).toBeVisible();
    await page.getByTestId('owner-portal.role-switch.confirm').click();

    // Verify strict isolation in Owner Portal Financials (ONLY Cedar Court, NEVER Sample property)
    await expect(page).toHaveURL(/\/owner-portal\/financials$/);
    await expect(page.getByTestId('owner-portal.shell')).toBeVisible();
    await expect(page.getByTestId('owner-portal.financials.select.property')).toContainText(
      'Cedar Court [TRAINING]'
    );
    await expect(page.getByTestId('owner-portal.financials.select.property')).not.toContainText(
      'Sample property'
    );

    // Open Owner Portal Documents -> verify shared PDF delivery, reload persistence, and real PDF download
    await page.getByTestId('owner-portal.nav.documents').click();
    await expect(page).toHaveURL(/\/owner-portal\/documents$/);
    const docsTable = page.getByTestId('owner-portal.documents.table');
    await expect(docsTable).toContainText('Shared Reports');
    await expect(docsTable).toContainText('Cedar-Court-TRAINING');
    await expect(docsTable).not.toContainText('Sample property');

    await page.reload();
    await expect(page.getByTestId('owner-portal.documents.table')).toContainText('Shared Reports');
    const [ownerPdfDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('[data-testid^="owner-portal.documents.download."]').first().click(),
    ]);
    const ownerPdfPath = await ownerPdfDownload.path();
    expect(ownerPdfPath).toBeTruthy();
    const ownerPdfBytes = fs.readFileSync(ownerPdfPath!);
    expect(ownerPdfBytes.subarray(0, 8).toString('latin1')).toBe('%PDF-1.4');

    // Return to Staff View
    await page.getByTestId('owner-portal.action.return-staff').click();
    await expect(page).toHaveURL(/\/reports\/batched$/);
    await expect(page.getByTestId('nav.sidebar.accounting')).toBeVisible();

    // -------------------------------------------------------------------------
    // 7. Manual Reconciliation Full Lesson 9 Flow
    // -------------------------------------------------------------------------
    await page.goto('/accounting/banking');
    await page.getByTestId('accounting.banking.action.add-bank-account').click();
    await expect(page.getByTestId('accounting.banking.add-account-modal')).toBeVisible();
    await page
      .getByTestId('accounting.banking.add-account.input.name')
      .fill('Reconciliation Practice [TRAINING]');
    await page.getByTestId('accounting.banking.add-account.action.save').click();

    // Automatically lands on the newly created bank account register
    await expect(page).toHaveURL(/\/accounting\/banking\/acct-bank-reconciliation-practice-training\/transactions$/);

    // Record 12/1 $1,000 Opening Balance Equity deposit
    await page.getByTestId('accounting.bank-detail.action.record-other').click();
    await page.getByTestId('accounting.bank-detail.action.record-other.deposit').click();
    await page.getByTestId('accounting.other-deposit.input.date').fill('12/1/2026');
    await page.getByTestId('accounting.other-deposit.input.amount').fill('1000');
    await page.getByTestId('accounting.other-deposit.select.account').selectOption('Opening Balance Equity');
    await page.getByTestId('accounting.other-deposit.input.memo').fill('Opening balance');
    await page.getByTestId('accounting.other-deposit.action.save').click();

    // Reconcile 12/1 opening $1,000
    await page.getByTestId('accounting.bank-detail.tab.reconciliations').click();
    await page.getByTestId('accounting.reconciliations.action.reconcile-manually').click();
    await page.getByTestId('accounting.reconcile-manual.input.date').fill('12/1/2026');
    await page.getByTestId('accounting.reconcile-manual.input.checks').fill('0');
    await page.getByTestId('accounting.reconcile-manual.input.deposits').fill('1000');
    await page.getByTestId('accounting.reconcile-manual.input.ending-balance').fill('1000');
    await page.getByTestId('accounting.reconcile-manual.action.start').click();
    await page.locator('[data-testid^="accounting.reconcile-manual.deposit-checkbox."]').first().click();
    await expect(page.getByTestId('accounting.reconcile-manual.difference-panel')).toContainText(
      'You did it!'
    );
    await page.getByTestId('accounting.reconcile-manual.action.finish').click();
    await expect(page.getByTestId('accounting.reconciliations.completed-detail')).toBeVisible();

    // Back to Transactions -> record 12/3 $750 Other Income, 12/4 Check 9001 $150, 12/7 Check 9002 $50
    await page.getByTestId('accounting.bank-detail.tab.transactions').click();
    await page.getByTestId('accounting.bank-detail.action.record-other').click();
    await page.getByTestId('accounting.bank-detail.action.record-other.deposit').click();
    await page.getByTestId('accounting.other-deposit.input.date').fill('12/3/2026');
    await page.getByTestId('accounting.other-deposit.input.amount').fill('750');
    await page.getByTestId('accounting.other-deposit.select.account').selectOption('Other Income');
    await page.getByTestId('accounting.other-deposit.input.memo').fill('December practice deposit');
    await page.getByTestId('accounting.other-deposit.action.save').click();

    await page.getByTestId('accounting.bank-detail.action.record-check').click();
    await page.getByTestId('accounting.record-check.input.date').fill('12/4/2026');
    await page.getByTestId('accounting.record-check.input.num').fill('9001');
    await page.getByTestId('accounting.record-check.input.amount').fill('150');
    await page.getByTestId('accounting.record-check.input.memo').fill('Cleared check 9001');
    await page.getByTestId('accounting.record-check.action.save').click();

    await page.getByTestId('accounting.bank-detail.action.record-check').click();
    await page.getByTestId('accounting.record-check.input.date').fill('12/7/2026');
    await page.getByTestId('accounting.record-check.input.num').fill('9002');
    await page.getByTestId('accounting.record-check.input.amount').fill('50');
    await page.getByTestId('accounting.record-check.input.memo').fill('Outstanding check 9002');
    await page.getByTestId('accounting.record-check.action.save').click();

    await expect(page.getByTestId('accounting.bank-detail.table')).toContainText('$1,550.00');

    // Reconcile 12/8/2026 ($1,600 ending, clear $750 + 9001, leave 9002 uncleared)
    await page.getByTestId('accounting.bank-detail.tab.reconciliations').click();
    await page.getByTestId('accounting.reconciliations.action.reconcile-manually').click();
    await page.getByTestId('accounting.reconcile-manual.input.date').fill('12/8/2026');
    await page.getByTestId('accounting.reconcile-manual.input.checks').fill('150');
    await page.getByTestId('accounting.reconcile-manual.input.deposits').fill('750');
    await page.getByTestId('accounting.reconcile-manual.input.ending-balance').fill('1600');
    await page.getByTestId('accounting.reconcile-manual.action.start').click();

    await page.getByTestId('accounting.reconcile-manual.checkbox.9001').click();
    await page.locator('[data-testid^="accounting.reconcile-manual.deposit-checkbox."]').first().click();
    await expect(page.getByTestId('accounting.reconcile-manual.difference-panel')).toContainText(
      'You did it!'
    );
    await page.getByTestId('accounting.reconcile-manual.action.finish').click();

    // Verify Completed 7-metric strip ($1,600 ending, $50 uncleared checks, $1,550 book balance) + 9002 uncleared
    await expect(page.getByTestId('accounting.reconciliations.completed.metric-ending-balance')).toContainText(
      '$1,600.00'
    );
    await expect(page.getByTestId('accounting.reconciliations.completed.metric-uncleared-checks')).toContainText(
      '$50.00'
    );
    await expect(page.getByTestId('accounting.reconciliations.completed.metric-book-balance')).toContainText(
      '$1,550.00'
    );
    await expect(page.getByTestId('accounting.reconciliations.completed.uncleared-table')).toContainText(
      '9002'
    );

    // Verify R badge on Transactions tab & persistence after reload
    await page.getByTestId('accounting.bank-detail.tab.transactions').click();
    await expect(page.getByTestId('accounting.bank-detail.table')).toContainText('R');
    await page.reload();
    await expect(page.getByTestId('accounting.bank-detail.table')).toContainText('$1,550.00');

    // -------------------------------------------------------------------------
    // 8. Report Settings + Analytics Hub + Practice Mode Phase 3 Lesson Launch
    // -------------------------------------------------------------------------
    await page.goto('/reports/settings');
    await page.getByTestId('reports.settings.radio.custom').click();
    await page.getByTestId('reports.settings.input.line-1').fill('Buildium Training Property Group');
    await page.getByTestId('reports.settings.action.save').click();
    await expect(page.getByTestId('reports.settings.saved-notice')).toBeVisible();
    await page.reload();
    await expect(page.getByTestId('reports.settings.input.line-1')).toHaveValue(
      'Buildium Training Property Group'
    );

    await page.goto('/analytics-hub');
    await expect(page.getByRole('heading', { name: 'Analytics Hub' })).toBeVisible();

    // Launch Practice Mode and start one of the new Phase 3 lessons
    await page.getByTestId('practice.mode-bar.toggle-practice').click();
    await expect(page.getByTestId('practice.catalog.modal')).toBeVisible();
    await page.getByTestId('practice.catalog.tab.accounting').click();
    const payBillLessonCard = page.getByTestId('practice.catalog.lesson.accounting-pay-bill-by-check');
    await expect(payBillLessonCard).toBeVisible();
    await payBillLessonCard.getByTestId('practice.catalog.action.start-lesson').click();
    await expect(page).toHaveURL(/\/accounting\/bills\/unpaid$/);
    await page.getByTestId('practice.mode-bar.toggle-live').click();

    // -------------------------------------------------------------------------
    // 9. Clean up persisted state via /__dev/reset and assert zero console errors
    // -------------------------------------------------------------------------
    await page.goto('/__dev/reset');
    await expect(page).toHaveURL(/\/rentals\/rent-roll$/);
    expect(consoleErrors).toEqual([]);
  });
});
