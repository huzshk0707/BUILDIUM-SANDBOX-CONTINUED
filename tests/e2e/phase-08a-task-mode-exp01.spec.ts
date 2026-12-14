import { test, expect } from '@playwright/test';
import path from 'node:path';

const CC318_PDF_PATH = path.resolve(
  process.cwd(),
  'public/task-assets/EXP-01/CC-318.pdf'
);

test.describe('Phase 8A — Pam Accounting Task Mode & EXP-01 Vertical Slice', () => {
  test('completes EXP-01 end-to-end with verified CC-318.pdf attachment, reload persistence, mode isolation, PDF grading, and progress tracking', async ({
    page,
  }) => {
    // 1. Start in clean Live Mode and open Task Mode via bottom mode bar
    await page.goto('/__dev/reset');
    await page.waitForURL('**/rentals/rent-roll');

    await page.getByTestId('practice.mode-bar.toggle-task-mode').click();
    await page.waitForURL('**/task-mode');
    await expect(page.getByTestId('task-mode.hub-page')).toBeVisible();
    await expect(page.getByTestId('task-mode.hub.readiness-count')).toContainText(
      '1 executable · 95 planned (96 total)'
    );

    // Confirm learner inbox shows EXP-01 client brief without leaking private grading totals
    const exp01Card = page.getByTestId('task-mode.card.EXP-01');
    await expect(exp01Card).toBeVisible();
    await expect(exp01Card).toContainText(
      'Please record the attached CC-318 for Cedar Court Unit 1. Keep it unpaid and return the November 30 unpaid bills PDF for Cedar Court only.'
    );
    await expect(exp01Card).not.toContainText('$275');
    await expect(exp01Card).not.toContainText('31–60');

    // Confirm EXP-02 is indexed as Planned and unavailable
    await expect(page.getByTestId('task-mode.planned-row.EXP-02')).toContainText('Planned (Phase 8B)');

    // Verify Progress Dashboard starts at 0 attempted (no fabricated results)
    await page.getByTestId('task-mode.hub.tab.progress').click();
    await expect(page.getByTestId('task-mode.metric.attempted')).toHaveText('0');
    await expect(page.getByTestId('task-mode.metric.passed-solo')).toHaveText('0');
    await page.getByTestId('task-mode.hub.tab.inbox').click();

    // 2. Start EXP-01 -> launches isolated attempt namespace and opens Bills
    await page.getByTestId('task-mode.action.start.EXP-01').click();
    await page.waitForURL('**/accounting/bills/unpaid');
    await expect(page.getByTestId('task-mode.context-bar')).toBeVisible();
    await expect(page.getByTestId('task-mode.context-bar.task-id')).toHaveText('EXP-01');
    await expect(page.getByTestId('task-mode.drawer')).toBeVisible();

    // Close drawer to work inside the existing Buildium Bills screen
    await page.getByTestId('task-mode.drawer.close').click();

    // 3. Record CC-318 bill with original CC-318.pdf attached
    await page.getByTestId('accounting.bills.action.record-bill').click();
    await expect(page.getByTestId('accounting.bill-modal')).toBeVisible();

    await page.getByTestId('accounting.bill-modal.input.attachments').setInputFiles(CC318_PDF_PATH);
    await expect(page.getByTestId('accounting.bill-modal.staged-file.CC-318.pdf')).toBeVisible();

    await page.getByTestId('accounting.bill-modal.input.date').fill('11/18/2026');
    await page.getByTestId('accounting.bill-modal.input.due-date').fill('11/25/2026');
    await page.getByTestId('accounting.bill-modal.select.vendor').click();
    await page.getByRole('option', { name: 'Sample vendor' }).click();
    await page.getByTestId('accounting.bill-modal.input.ref-no').fill('CC-318');
    await page.getByTestId('accounting.bill-modal.input.memo').fill('Kitchen sink leak repair');

    await page.getByTestId('accounting.bill-modal.row.0.property').selectOption('prop-cedar-court');
    await page.getByTestId('accounting.bill-modal.row.0.unit').selectOption('unit-cedar-1');
    await page.getByTestId('accounting.bill-modal.row.0.account').selectOption('repairs');
    await page
      .getByTestId('accounting.bill-modal.row.0.description')
      .fill('Kitchen sink leak repair / Labor and fittings');
    await page.getByTestId('accounting.bill-modal.row.0.amount').fill('185.00');

    await page.getByTestId('accounting.bill-modal.action.save-view').click();
    await expect(page.getByTestId('accounting.bill-modal')).toBeHidden();

    // Confirm durable attachment SHA-256 on saved bill readback panel
    await expect(page.getByTestId('accounting.bills.saved-view-panel')).toBeVisible();
    await expect(page.getByTestId('accounting.bills.attachments.sha.CC-318.pdf')).toContainText(
      'b40ff4af1fab67b9'
    );

    // 4. Reload browser -> verify isolated Task Mode attempt and CC-318 bill persist
    await page.reload();
    await expect(page.getByTestId('task-mode.context-bar')).toBeVisible();
    await expect(page.getByTestId('task-mode.context-bar.task-id')).toHaveText('EXP-01');
    const attemptNamespace = await page
      .getByTestId('task-mode.context-bar')
      .getAttribute('data-attempt-namespace');
    expect(attemptNamespace).toMatch(/^task-attempt:/);

    // Filter bills to Cedar Court [TRAINING] to verify both CC-201 and CC-318 persist unpaid
    await page.getByTestId('accounting.bills.filter.property').click();
    await page.getByRole('option', { name: 'Cedar Court [TRAINING]' }).click();
    await expect(page.getByText('CC-318')).toBeVisible();
    await expect(page.getByText('CC-201')).toBeVisible();

    // 5. Switch to Live Mode -> verify CC-318 did NOT contaminate Live Mode
    await page.getByTestId('practice.mode-bar.toggle-live').click();
    await expect(page.getByTestId('task-mode.context-bar')).toBeHidden();
    await expect(page.getByTestId('practice.mode-bar')).toHaveAttribute(
      'data-active-environment',
      'live'
    );
    await expect(page.getByText('CC-318')).toHaveCount(0);

    // Return to Task Mode -> resume Attempt #1 seamlessly
    await page.getByTestId('practice.mode-bar.toggle-task-mode').click();
    await page.waitForURL('**/task-mode');
    await expect(page.getByTestId('task-mode.context-bar')).toHaveAttribute(
      'data-attempt-namespace',
      attemptNamespace!
    );

    // 6. Generate Cedar Court only Nov 30 Unpaid bills by property PDF
    await page.goto('/reports/unpaid-bills-by-property');
    await expect(page.getByTestId('task-mode.context-bar')).toBeVisible();

    await page.getByTestId('reports.unpaid-bills.select.property').selectOption('prop-cedar-court');
    await expect(page.getByTestId('reports.unpaid-bills.input.as-of-date')).toHaveValue('11/30/2026');
    await page.getByTestId('reports.common.action.run-report').click();

    const resultsTable = page.getByTestId('reports.unpaid-bills.results.table');
    await expect(resultsTable).toBeVisible();
    await expect(resultsTable).toContainText('CC-201');
    await expect(resultsTable).toContainText('CC-318');
    await expect(resultsTable).toContainText('$275.00');
    await expect(resultsTable).not.toContainText('MC-102');

    // Export Landscape PDF -> automatically captured into the active attempt namespace
    await page.getByTestId('reports.common.action.export').click();
    await page.getByTestId('reports.common.export-option.pdf-landscape').click();
    await expect(page.getByTestId('reports.export-modal')).toBeVisible();

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('reports.export-modal.preview.action.download').click(),
    ]);
    expect(download.suggestedFilename()).toBe('unpaid-bills-by-property.pdf');

    await expect(page.getByTestId('reports.export-modal.task-capture-notice')).toBeVisible();
    await page.getByTestId('reports.export-modal.action.close').click();

    // 7. Submit work and verify state-based + PDF content grading passes independently
    await page.getByTestId('task-mode.context-bar.open-submit').click();
    await expect(page.getByTestId('task-mode.drawer')).toBeVisible();
    await expect(page.getByTestId('task-mode.submit.artifact-list')).toContainText(
      'unpaid-bills-by-property.pdf'
    );

    await page
      .getByTestId('task-mode.submit.reply-input')
      .fill(
        'Hi Pam, I recorded invoice CC-318 ($185) for Cedar Court Unit 1 with the original invoice attached, kept it unpaid, and attached the Nov 30 Cedar Court unpaid bills PDF.'
      );
    await page.getByTestId('task-mode.submit.action.grade').click();

    await expect(page.getByTestId('task-mode.grading-results')).toHaveAttribute(
      'data-outcome',
      'passed_independently'
    );
    await expect(page.getByTestId('task-mode.grading-results.outcome')).toHaveText(
      'Passed Independently'
    );

    // 8. Verify Progress Dashboard records actual solo pass and builds reviewable draft
    await page.getByTestId('task-mode.drawer.close').click();
    await page.getByTestId('task-mode.context-bar.open-inbox').click();
    await page.waitForURL('**/task-mode');
    await page.getByTestId('task-mode.hub.tab.progress').click();

    await expect(page.getByTestId('task-mode.metric.attempted')).toHaveText('1');
    await expect(page.getByTestId('task-mode.metric.passed-solo')).toHaveText('1');
    await expect(page.getByTestId('task-mode.metric.with-help')).toHaveText('0');
    await expect(page.getByTestId('task-mode.progress.draft-text')).toContainText(
      'EXP-01 (Recording and managing expenses)'
    );
    await expect(page.getByTestId('task-mode.progress.draft-text')).toContainText(
      'Passed independently'
    );
  });

  test('rejects flawed EXP-01 submission, tracks optional hints, and supports clean retry preserving history', async ({
    page,
  }) => {
    await page.goto('/__dev/reset');
    await page.waitForURL('**/rentals/rent-roll');

    await page.getByTestId('practice.mode-bar.toggle-task-mode').click();
    await page.waitForURL('**/task-mode');
    await page.getByTestId('task-mode.action.start.EXP-01').click();
    await page.waitForURL('**/accounting/bills/unpaid');

    // Reveal an optional hint -> marks assisted usage
    await page.getByTestId('task-mode.hint.reveal.exp01-hint-1').click();
    await expect(page.getByTestId('task-mode.hint.body.exp01-hint-1')).toBeVisible();
    await expect(page.getByTestId('task-mode.context-bar.open-hints')).toContainText('Hints (1)');
    await page.getByTestId('task-mode.drawer.close').click();

    // Intentionally record wrong unit (Property level) and omit CC-318.pdf attachment
    await page.getByTestId('accounting.bills.action.record-bill').click();
    await page.getByTestId('accounting.bill-modal.input.date').fill('11/18/2026');
    await page.getByTestId('accounting.bill-modal.input.due-date').fill('11/25/2026');
    await page.getByTestId('accounting.bill-modal.select.vendor').click();
    await page.getByRole('option', { name: 'Sample vendor' }).click();
    await page.getByTestId('accounting.bill-modal.input.ref-no').fill('CC-318');
    await page.getByTestId('accounting.bill-modal.row.0.property').selectOption('prop-cedar-court');
    await page.getByTestId('accounting.bill-modal.row.0.unit').selectOption('property-level');
    await page.getByTestId('accounting.bill-modal.row.0.account').selectOption('repairs');
    await page.getByTestId('accounting.bill-modal.row.0.amount').fill('185.00');
    await page.getByTestId('accounting.bill-modal.action.save').click();

    // Intentionally export All properties PDF (cross-property contamination)
    await page.goto('/reports/unpaid-bills-by-property');
    await page.getByTestId('reports.unpaid-bills.select.property').selectOption('all');
    await page.getByTestId('reports.common.action.run-report').click();
    await page.getByTestId('reports.common.action.export').click();
    await page.getByTestId('reports.common.export-option.pdf-landscape').click();
    await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('reports.export-modal.preview.action.download').click(),
    ]);
    await expect(page.getByTestId('reports.export-modal.task-capture-notice')).toBeVisible();
    await page.getByTestId('reports.export-modal.action.close').click();

    // Submit -> grader must return Retry Needed and flag exact negative checks
    await page.getByTestId('task-mode.context-bar.open-submit').click();
    await page.getByTestId('task-mode.submit.reply-input').fill('Submitting first try.');
    await page.getByTestId('task-mode.submit.action.grade').click();

    await expect(page.getByTestId('task-mode.grading-results')).toHaveAttribute(
      'data-outcome',
      'retry'
    );
    await expect(page.getByTestId('task-mode.grading-check.exp01.bill-coding-and-amount')).toHaveAttribute(
      'data-passed',
      'false'
    );
    await expect(page.getByTestId('task-mode.grading-check.exp01.bill-invoice-attachment')).toHaveAttribute(
      'data-passed',
      'false'
    );
    await expect(page.getByTestId('task-mode.grading-check.exp01.report-pdf-scope-and-cutoff')).toHaveAttribute(
      'data-passed',
      'false'
    );

    const firstNamespace = await page
      .getByTestId('task-mode.context-bar')
      .getAttribute('data-attempt-namespace');

    // Start Clean Retry -> fresh namespace, Attempt #2, Hints (0), history preserved
    await page.getByTestId('task-mode.submit.action.clean-retry').click();
    await expect(page.getByTestId('task-mode.context-bar')).toContainText('Attempt #2');
    await expect(page.getByTestId('task-mode.context-bar.open-hints')).toContainText('Hints (0)');
    const secondNamespace = await page
      .getByTestId('task-mode.context-bar')
      .getAttribute('data-attempt-namespace');
    expect(secondNamespace).not.toBe(firstNamespace);

    // Check Progress Dashboard preserves both Attempt #1 (Retry needed) and Attempt #2 (In progress)
    await page.getByTestId('task-mode.drawer.close').click();
    await page.getByTestId('task-mode.context-bar.open-inbox').click();
    await page.waitForURL('**/task-mode');
    await page.getByTestId('task-mode.hub.tab.progress').click();
    await expect(page.getByText('Recorded Attempt History (2)')).toBeVisible();
  });
});
