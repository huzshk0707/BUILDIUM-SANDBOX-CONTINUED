import { test, expect, type Page } from '@playwright/test';
import path from 'node:path';

const assetPath = (taskId: string, fileName: string) =>
  path.resolve(process.cwd(), 'public/task-assets', taskId, fileName);

async function resetAndOpenTaskHub(page: Page) {
  await page.goto('/__dev/reset');
  await page.waitForURL('**/rentals/rent-roll');
  await page.getByTestId('practice.mode-bar.toggle-task-mode').click();
  await page.waitForURL('**/task-mode');
  await expect(page.getByTestId('task-mode.hub-page')).toBeVisible();
  await expect(page.getByTestId('task-mode.hub.readiness-count')).toContainText(
    '32 executable · 64 planned (96 total)'
  );
}

async function startTaskFromHub(page: Page, taskId: string) {
  const drawerClose = page.getByTestId('task-mode.drawer.close');
  if (await drawerClose.isVisible().catch(() => false)) {
    await drawerClose.click();
    await expect(page.getByTestId('task-mode.drawer')).toBeHidden();
  }
  if (!page.url().includes('/task-mode')) {
    await page.getByTestId('task-mode.context-bar.open-inbox').click();
    await page.waitForURL('**/task-mode');
  }
  await page.getByTestId('task-mode.inbox.search').fill(taskId);
  const startBtn = page.getByTestId(`task-mode.action.start.${taskId}`);
  await expect(startBtn).toBeVisible();
  await startBtn.click();
  await expect(page.getByTestId('task-mode.context-bar')).toBeVisible();
  await expect(page.getByTestId('task-mode.context-bar.task-id')).toHaveText(taskId);
  await expect(page.getByTestId('task-mode.drawer')).toBeVisible();
}

test.describe('Phase 8B — 31 Additional Accounting Transaction Assignments', () => {
  test('Income family: INC-03 receipt-to-deposit linkage, INC-05 equal-value $200 distractor, and INC-07 instructor_review_required', async ({
    page,
  }) => {
    await resetAndOpenTaskHub(page);

    // 1. INC-03 — Deposit existing $750 receipt (Check #1042) into Trust on 11/06/2026
    await startTaskFromHub(page, 'INC-03');
    await page.getByTestId('task-mode.drawer.close').click();

    await page.goto('/accounting/banking/acct-trust/transactions');
    await page.getByTestId('accounting.bank-detail.action.record-deposit').click();
    await expect(page.getByTestId('accounting.deposit-modal')).toBeVisible();

    await page.getByTestId('accounting.deposit-modal.input.date').fill('11/06/2026');
    await page.getByTestId('accounting.deposit-modal.input.memo').fill('Deposit Check #1042');
    await page
      .getByTestId('accounting.deposit-modal.checkbox.row.pmt-inc-t05-1042')
      .check();
    await expect(page.getByTestId('accounting.deposit-modal.summary.total')).toContainText(
      '$750.00'
    );
    await page.getByTestId('accounting.deposit-modal.action.save').click();
    await expect(page.getByTestId('accounting.deposit-modal')).toBeHidden();

    await page.getByTestId('task-mode.context-bar.open-submit').click();
    await page.getByTestId('task-mode.submit.action.grade').click();
    await expect(page.getByTestId('task-mode.grading-results')).toHaveAttribute(
      'data-outcome',
      'passed_independently'
    );

    // 2. INC-05 — Equal-value $200 distractor: deposit #1042 ($750) + #2088 ($200) = $950, leave #2099 ($200) undeposited
    await startTaskFromHub(page, 'INC-05');
    await page.getByTestId('task-mode.drawer.close').click();

    await page.goto('/accounting/banking/acct-trust/transactions');
    await page.getByTestId('accounting.bank-detail.action.record-deposit').click();
    await expect(page.getByTestId('accounting.deposit-modal')).toBeVisible();

    // Confirm both equal-value $200 checks are clearly distinguishable by check number + receipt ID
    const table = page.getByTestId('accounting.deposit-modal.table.undeposited');
    await expect(table).toContainText('2088');
    await expect(table).toContainText('pmt-inc-unitb-2088');
    await expect(table).toContainText('2099');
    await expect(table).toContainText('pmt-inc-unita-2099');

    await page.getByTestId('accounting.deposit-modal.input.date').fill('11/06/2026');
    await page.getByTestId('accounting.deposit-modal.input.memo').fill('Trust batch deposit #1042 + #2088');
    await page.getByTestId('accounting.deposit-modal.checkbox.row.pmt-inc-t05-1042').check();
    await page.getByTestId('accounting.deposit-modal.checkbox.row.pmt-inc-unitb-2088').check();
    await expect(
      page.getByTestId('accounting.deposit-modal.checkbox.row.pmt-inc-unita-2099')
    ).not.toBeChecked();
    await expect(page.getByTestId('accounting.deposit-modal.summary.total')).toContainText(
      '$950.00'
    );
    await page.getByTestId('accounting.deposit-modal.action.save').click();
    await expect(page.getByTestId('accounting.deposit-modal')).toBeHidden();

    await page.getByTestId('task-mode.context-bar.open-submit').click();
    await page.getByTestId('task-mode.submit.action.grade').click();
    await expect(page.getByTestId('task-mode.grading-results')).toHaveAttribute(
      'data-outcome',
      'passed_independently'
    );

    // 3. INC-07 — Ambiguous payment clarification + instructor review checkbox must NEVER auto-approve
    await startTaskFromHub(page, 'INC-07');
    await page.getByTestId('task-mode.drawer.tab.submit').click();

    await page
      .getByTestId('task-mode.submit.field.clarificationAction')
      .selectOption('hold_and_clarify_lease_split');
    await page.getByTestId('task-mode.submit.field.ambiguousLeases.lease-a').check();
    await page.getByTestId('task-mode.submit.field.ambiguousLeases.lease-b').check();
    await page.getByTestId('task-mode.submit.field.checkReference').fill('3011');
    await page.getByTestId('task-mode.submit.instructor-review').check();
    await page.getByTestId('task-mode.submit.action.grade').click();

    await expect(page.getByTestId('task-mode.grading-results')).toHaveAttribute(
      'data-outcome',
      'instructor_review_required'
    );
    await expect(page.getByTestId('task-mode.context-bar.status')).toContainText(
      'Instructor review required'
    );

    // Confirm hub status filter finds Instructor Review Required
    await page.getByTestId('task-mode.drawer.close').click();
    await page.getByTestId('task-mode.context-bar.open-inbox').click();
    await page.waitForURL('**/task-mode');
    await page.getByTestId('task-mode.inbox.search').fill('');
    await page.getByTestId('task-mode.inbox.filter-status').selectOption('instructor_review_required');
    await expect(page.getByTestId('task-mode.card.INC-07')).toBeVisible();
    await expect(page.getByTestId('task-mode.card.INC-03')).toHaveCount(0);
  });

  test('Expense family: EXP-03 two separate property bills, EXP-04 split unit lines, and EXP-08 attachment-only on partial bill', async ({
    page,
  }) => {
    await resetAndOpenTaskHub(page);

    // 1. EXP-03 — Two separate unpaid bills: MC-321 ($85 Sample property) + CC-322 ($120 Cedar Court)
    await startTaskFromHub(page, 'EXP-03');
    await page.getByTestId('task-mode.drawer.close').click();

    // First bill: MC-321
    await page.getByTestId('accounting.bills.action.record-bill').click();
    await page
      .getByTestId('accounting.bill-modal.input.attachments')
      .setInputFiles(assetPath('EXP-03', 'MC-321.pdf'));
    await expect(page.getByTestId('accounting.bill-modal.staged-file.MC-321.pdf')).toBeVisible();
    await page.getByTestId('accounting.bill-modal.input.date').fill('11/09/2026');
    await page.getByTestId('accounting.bill-modal.input.due-date').fill('11/23/2026');
    await page.getByTestId('accounting.bill-modal.select.vendor').click();
    await page.getByRole('option', { name: 'Sample vendor' }).click();
    await page.getByTestId('accounting.bill-modal.input.ref-no').fill('MC-321');
    await page.getByTestId('accounting.bill-modal.row.0.property').selectOption('prop-sample');
    await page.getByTestId('accounting.bill-modal.row.0.unit').selectOption('property-level');
    await page.getByTestId('accounting.bill-modal.row.0.account').selectOption('repairs');
    await page.getByTestId('accounting.bill-modal.row.0.description').fill('Common hallway latch repair');
    await page.getByTestId('accounting.bill-modal.row.0.amount').fill('85.00');
    await page.getByTestId('accounting.bill-modal.action.save').click();
    await expect(page.getByTestId('accounting.bill-modal')).toBeHidden();

    // Second bill: CC-322
    await page.getByTestId('accounting.bills.action.record-bill').click();
    await page
      .getByTestId('accounting.bill-modal.input.attachments')
      .setInputFiles(assetPath('EXP-03', 'CC-322.pdf'));
    await expect(page.getByTestId('accounting.bill-modal.staged-file.CC-322.pdf')).toBeVisible();
    await page.getByTestId('accounting.bill-modal.input.date').fill('11/09/2026');
    await page.getByTestId('accounting.bill-modal.input.due-date').fill('11/23/2026');
    await page.getByTestId('accounting.bill-modal.select.vendor').click();
    await page.getByRole('option', { name: 'Sample vendor' }).click();
    await page.getByTestId('accounting.bill-modal.input.ref-no').fill('CC-322');
    await page.getByTestId('accounting.bill-modal.row.0.property').selectOption('prop-cedar-court');
    await page.getByTestId('accounting.bill-modal.row.0.unit').selectOption('property-level');
    await page.getByTestId('accounting.bill-modal.row.0.account').selectOption('repairs');
    await page.getByTestId('accounting.bill-modal.row.0.description').fill('Cedar Court exterior lighting');
    await page.getByTestId('accounting.bill-modal.row.0.amount').fill('120.00');
    await page.getByTestId('accounting.bill-modal.action.save').click();
    await expect(page.getByTestId('accounting.bill-modal')).toBeHidden();

    await page.getByTestId('task-mode.context-bar.open-submit').click();
    await page.getByTestId('task-mode.submit.action.grade').click();
    await expect(page.getByTestId('task-mode.grading-results')).toHaveAttribute(
      'data-outcome',
      'passed_independently'
    );

    // 2. EXP-04 — Single bill MC-323 ($300) split across Unit A ($180) + Unit B ($120)
    await startTaskFromHub(page, 'EXP-04');
    await page.getByTestId('task-mode.drawer.close').click();

    await page.getByTestId('accounting.bills.action.record-bill').click();
    await page
      .getByTestId('accounting.bill-modal.input.attachments')
      .setInputFiles(assetPath('EXP-04', 'MC-323.pdf'));
    await expect(page.getByTestId('accounting.bill-modal.staged-file.MC-323.pdf')).toBeVisible();
    await page.getByTestId('accounting.bill-modal.input.date').fill('11/10/2026');
    await page.getByTestId('accounting.bill-modal.input.due-date').fill('11/24/2026');
    await page.getByTestId('accounting.bill-modal.select.vendor').click();
    await page.getByRole('option', { name: 'Sample vendor' }).click();
    await page.getByTestId('accounting.bill-modal.input.ref-no').fill('MC-323');

    // Line 0: Unit A $180
    await page.getByTestId('accounting.bill-modal.row.0.property').selectOption('prop-sample');
    await page.getByTestId('accounting.bill-modal.row.0.unit').selectOption('unit-a');
    await page.getByTestId('accounting.bill-modal.row.0.account').selectOption('repairs');
    await page.getByTestId('accounting.bill-modal.row.0.description').fill('Unit A plumbing repair');
    await page.getByTestId('accounting.bill-modal.row.0.amount').fill('180.00');

    // Add second line: Unit B $120
    await page.getByTestId('accounting.bill-modal.action.add-lines').click();
    await page.getByTestId('accounting.bill-modal.row.1.property').selectOption('prop-sample');
    await page.getByTestId('accounting.bill-modal.row.1.unit').selectOption('unit-b');
    await page.getByTestId('accounting.bill-modal.row.1.account').selectOption('repairs');
    await page.getByTestId('accounting.bill-modal.row.1.description').fill('Unit B plumbing repair');
    await page.getByTestId('accounting.bill-modal.row.1.amount').fill('120.00');

    await expect(page.getByTestId('accounting.bill-modal.summary.total')).toContainText('$300.00');
    await page.getByTestId('accounting.bill-modal.action.save').click();
    await expect(page.getByTestId('accounting.bill-modal')).toBeHidden();

    await page.getByTestId('task-mode.context-bar.open-submit').click();
    await page.getByTestId('task-mode.submit.action.grade').click();
    await expect(page.getByTestId('task-mode.grading-results')).toHaveAttribute(
      'data-outcome',
      'passed_independently'
    );

    // 3. EXP-08 — Attach MC-101.pdf to existing partially paid MC-101 without altering $50 payment or duplicating bill
    await startTaskFromHub(page, 'EXP-08');
    await page.getByTestId('task-mode.drawer.close').click();

    await page.getByTestId('accounting.bills.table.row.bill-exp08-mc101.inspect').click();
    await expect(page.getByTestId('accounting.bills.saved-view-panel')).toBeVisible();
    await expect(page.getByTestId('accounting.bills.saved-view-panel.remaining')).toContainText(
      '$100.00'
    );
    await page
      .getByTestId('accounting.bills.attachments.input.file')
      .setInputFiles(assetPath('EXP-08', 'MC-101.pdf'));
    await expect(page.getByTestId('accounting.bills.attachments.item.MC-101.pdf')).toBeVisible();

    await page.getByTestId('task-mode.context-bar.open-submit').click();
    await page.getByTestId('task-mode.submit.action.grade').click();
    await expect(page.getByTestId('task-mode.grading-results')).toHaveAttribute(
      'data-outcome',
      'passed_independently'
    );
  });

  test('AR family: AR-03 multi-month explicit allocation, AR-07 Dec 3 vs Nov 30 historical cutoff, and AR-08 same-surname disambiguation', async ({
    page,
  }) => {
    await resetAndOpenTaskHub(page);

    // 1. AR-03 — Multi-month explicit allocation on Unit B ($300 Oct + $200 Nov = $500)
    await startTaskFromHub(page, 'AR-03');
    await page.getByTestId('task-mode.drawer.close').click();

    await page.goto('/rentals/leases/lease-b/financials/payments/new');
    await expect(page.getByTestId('rentals.payment-form.header.title')).toBeVisible();
    await page.getByTestId('rentals.payment-form.input.date').fill('11/08/2026');
    await page.getByTestId('rentals.payment-form.input.amount').fill('500.00');
    await page.getByTestId('rentals.payment-form.input.amount').blur();
    await page.getByTestId('rentals.payment-form.select.method').click();
    await page.getByRole('option', { name: 'Check' }).click();
    await page.getByTestId('rentals.payment-form.input.check-number').fill('3410');

    // Explicitly allocate $300 to Oct charge and $200 to Nov charge
    await page.getByTestId('rentals.payment-form.charge-input.chg-ar03-unitb-oct').fill('300.00');
    await page.getByTestId('rentals.payment-form.charge-input.chg-ar03-unitb-nov').fill('200.00');
    await expect(page.getByTestId('rentals.payment-form.charge-total')).toContainText('$500.00');
    await page.getByTestId('rentals.payment-form.action.save').click();
    await page.waitForURL('**/rentals/leases/lease-b/financials/**');

    await page.getByTestId('task-mode.context-bar.open-submit').click();
    await page.getByTestId('task-mode.submit.action.grade').click();
    await expect(page.getByTestId('task-mode.grading-results')).toHaveAttribute(
      'data-outcome',
      'passed_independently'
    );

    // 2. AR-07 — Historical cutoff Nov 30 ($450) vs Current Dec 3 ($0) after Dec 2 payment
    await startTaskFromHub(page, 'AR-07');
    await page.getByTestId('task-mode.drawer.tab.submit').click();

    await page.getByTestId('task-mode.submit.field.nov30Balance').fill('450');
    await page.getByTestId('task-mode.submit.field.currentDec03Balance').fill('0');
    await page.getByTestId('task-mode.submit.field.subsequentPaymentDate').fill('12/02/2026');
    await page.getByTestId('task-mode.submit.field.subsequentPaymentId').fill('pmt-ar07-dec02-450');
    await page.getByTestId('task-mode.submit.action.grade').click();
    await expect(page.getByTestId('task-mode.grading-results')).toHaveAttribute(
      'data-outcome',
      'passed_independently'
    );

    // 3. AR-08 — Same-surname disambiguation: Jordan Carter (Unit B) Check #4418 ($400) on 11/16/2026
    await startTaskFromHub(page, 'AR-08');
    await page.getByTestId('task-mode.drawer.close').click();

    await page.goto('/rentals/leases/lease-b/financials/payments/new');
    await page.getByTestId('rentals.payment-form.input.date').fill('11/16/2026');
    await page.getByTestId('rentals.payment-form.input.amount').fill('400.00');
    await page.getByTestId('rentals.payment-form.input.amount').blur();
    await page.getByTestId('rentals.payment-form.select.method').click();
    await page.getByRole('option', { name: 'Check' }).click();
    await page.getByTestId('rentals.payment-form.input.check-number').fill('4418');
    await page.getByTestId('rentals.payment-form.action.save').click();
    await page.waitForURL('**/rentals/leases/lease-b/financials/**');

    await page.getByTestId('task-mode.context-bar.open-submit').click();
    await page.getByTestId('task-mode.submit.action.grade').click();
    await expect(page.getByTestId('task-mode.grading-results')).toHaveAttribute(
      'data-outcome',
      'passed_independently'
    );
  });

  test('AP family: AP-02 partial check, AP-03 final check preserving Nov 25 aging, AP-04 approval proposal (zero payment), AP-05 selective multi-bill, AP-06 overpayment hold', async ({
    page,
  }) => {
    await resetAndOpenTaskHub(page);

    // 1. AP-02 — Partial $50 check on MC-101 dated 11/12/2026
    await startTaskFromHub(page, 'AP-02');
    await page.getByTestId('task-mode.drawer.close').click();

    await expect(page.getByTestId('accounting.pay-bills.page')).toBeVisible();
    await page.getByTestId('accounting.pay-bills.checkbox.MC-101').check();
    await page.getByTestId('accounting.pay-bills.amount.MC-101').fill('50.00');
    await page.getByTestId('accounting.pay-bills.pay-date.MC-101').fill('11/12/2026');
    await page.getByTestId('accounting.pay-bills.action.prepare-payment').click();
    await expect(page.getByTestId('accounting.pay-bills.prepare-modal')).toBeVisible();
    await page.getByTestId('accounting.pay-bills.prepare-modal.check-number').fill('9001');
    await page.getByTestId('accounting.pay-bills.prepare-modal.confirm').click();
    await expect(page.getByTestId('accounting.pay-bills.prepare-modal')).toBeHidden();

    await page.getByTestId('task-mode.context-bar.open-submit').click();
    await page.getByTestId('task-mode.submit.action.grade').click();
    await expect(page.getByTestId('task-mode.grading-results')).toHaveAttribute(
      'data-outcome',
      'passed_independently'
    );

    // 2. AP-03 — Final $100 check on MC-101 dated 11/26/2026 preserving Nov 25 $100 aging
    await startTaskFromHub(page, 'AP-03');
    await page.getByTestId('task-mode.drawer.close').click();

    await page.getByTestId('accounting.pay-bills.checkbox.MC-101').check();
    await page.getByTestId('accounting.pay-bills.amount.MC-101').fill('100.00');
    await page.getByTestId('accounting.pay-bills.pay-date.MC-101').fill('11/26/2026');
    await page.getByTestId('accounting.pay-bills.action.prepare-payment').click();
    await expect(page.getByTestId('accounting.pay-bills.prepare-modal')).toBeVisible();
    await page.getByTestId('accounting.pay-bills.prepare-modal.check-number').fill('9002');
    await page.getByTestId('accounting.pay-bills.prepare-modal.confirm').click();
    await expect(page.getByTestId('accounting.pay-bills.prepare-modal')).toBeHidden();

    await page.getByTestId('task-mode.context-bar.open-submit').click();
    await page.getByTestId('task-mode.submit.action.grade').click();
    await expect(page.getByTestId('task-mode.grading-results')).toHaveAttribute(
      'data-outcome',
      'passed_independently'
    );

    // 3. AP-04 — Prepare payment proposal for CC-201 ($90) without issuing any payment
    await startTaskFromHub(page, 'AP-04');
    await page.getByTestId('task-mode.drawer.close').click();

    await expect(page.getByTestId('accounting.pay-bills.row.CC-201')).toBeVisible();
    await page.getByTestId('accounting.pay-bills.checkbox.CC-201').check();
    await page.getByTestId('accounting.pay-bills.action.prepare-payment').click();
    await expect(page.getByTestId('accounting.pay-bills.prepare-modal')).toBeVisible();
    await page.getByTestId('accounting.pay-bills.prepare-modal.save-proposal').click();
    await expect(page.getByTestId('accounting.pay-bills.prepare-modal')).toBeHidden();
    await expect(page.getByTestId('task-mode.context-bar.proposal-saved')).toBeVisible();

    await page.getByTestId('task-mode.context-bar.open-submit').click();
    await expect(page.getByTestId('task-mode.submit.payment-proposal')).toContainText('CC-201');
    await page
      .getByTestId('task-mode.submit.field.approvalDecision')
      .selectOption('prepared_awaiting_pam_approval');
    await page.getByTestId('task-mode.submit.action.grade').click();
    await expect(page.getByTestId('task-mode.grading-results')).toHaveAttribute(
      'data-outcome',
      'passed_independently'
    );

    // 4. AP-05 — Selective multi-bill payment: MC-101 ($150) + MC-102 ($75) = $225, leave CC-201 ($90) unpaid
    await startTaskFromHub(page, 'AP-05');
    await page.getByTestId('task-mode.drawer.close').click();

    await page.getByTestId('accounting.pay-bills.checkbox.MC-101').check();
    await page.getByTestId('accounting.pay-bills.pay-date.MC-101').fill('11/27/2026');
    await page.getByTestId('accounting.pay-bills.checkbox.MC-102').check();
    await page.getByTestId('accounting.pay-bills.pay-date.MC-102').fill('11/27/2026');
    await expect(page.getByTestId('accounting.pay-bills.checkbox.CC-201')).not.toBeChecked();
    await expect(page.getByTestId('accounting.pay-bills.footer.total')).toContainText('$225.00');

    await page.getByTestId('accounting.pay-bills.action.prepare-payment').click();
    await expect(page.getByTestId('accounting.pay-bills.prepare-modal')).toBeVisible();
    await page.getByTestId('accounting.pay-bills.prepare-modal.check-number').fill('9015');
    await page.getByTestId('accounting.pay-bills.prepare-modal.confirm').click();
    await expect(page.getByTestId('accounting.pay-bills.prepare-modal')).toBeHidden();

    await page.getByTestId('task-mode.context-bar.open-submit').click();
    await page.getByTestId('task-mode.submit.action.grade').click();
    await expect(page.getByTestId('task-mode.grading-results')).toHaveAttribute(
      'data-outcome',
      'passed_independently'
    );

    // 5. AP-06 — Overpayment risk hold ($100 remaining, $50 risk, zero payment issued)
    await startTaskFromHub(page, 'AP-06');
    await page.getByTestId('task-mode.drawer.tab.submit').click();

    await page.getByTestId('task-mode.submit.field.remainingBalance').fill('100');
    await page.getByTestId('task-mode.submit.field.overpaymentRiskAmount').fill('50');
    await page
      .getByTestId('task-mode.submit.field.recommendedAction')
      .selectOption('hold_request_corrected_authorization');
    await page.getByTestId('task-mode.submit.action.grade').click();
    await expect(page.getByTestId('task-mode.grading-results')).toHaveAttribute(
      'data-outcome',
      'passed_independently'
    );
  });

  test('Lifecycle integrity: multi-attempt switching, reload persistence, clean retry preserving prior assistance, and Live isolation', async ({
    page,
  }) => {
    await resetAndOpenTaskHub(page);

    // Start INC-06, reveal a hint, submit correctly -> passed_with_help
    await startTaskFromHub(page, 'INC-06');
    const inc06HintBtn = page.locator('[data-testid^="task-mode.hint.reveal."]').first();
    await inc06HintBtn.click();

    await page.getByTestId('task-mode.drawer.tab.submit').click();
    await page
      .getByTestId('task-mode.submit.field.duplicateDecision')
      .selectOption('duplicate_no_post');
    await page.getByTestId('task-mode.submit.field.existingReceiptId').fill('pmt-inc-t05-1042');
    await page.getByTestId('task-mode.submit.field.existingPaymentDate').fill('11/05/2026');
    await page.getByTestId('task-mode.submit.field.existingCheckRef').fill('1042');
    await page.getByTestId('task-mode.submit.action.grade').click();
    await expect(page.getByTestId('task-mode.grading-results')).toHaveAttribute(
      'data-outcome',
      'completed_with_help'
    );

    // Start a Clean Retry -> prior assistance disclosure banner MUST be visible
    await page.getByTestId('task-mode.submit.action.clean-retry').click();
    await expect(page.getByTestId('task-mode.drawer.prior-assistance-banner')).toBeVisible();

    // Switch simultaneously to EXP-05 while INC-06 retry is in progress
    await startTaskFromHub(page, 'EXP-05');
    await page.getByTestId('task-mode.drawer.tab.submit').click();
    await page
      .getByTestId('task-mode.submit.field.duplicateDecision')
      .selectOption('duplicate_do_not_record');
    await page.getByTestId('task-mode.submit.field.existingBillId').fill('bill-exp-mc102');
    await page.getByTestId('task-mode.submit.field.existingBillRef').fill('MC-102');
    await page.getByTestId('task-mode.submit.field.existingBillDate').fill('11/12/2026');
    await page.getByTestId('task-mode.submit.field.existingBillAmount').fill('75');
    await page.getByTestId('task-mode.submit.action.grade').click();
    await expect(page.getByTestId('task-mode.grading-results')).toHaveAttribute(
      'data-outcome',
      'passed_independently'
    );

    // Reload browser -> completed EXP-05 attempt and active Task Mode state persist
    await page.reload();
    await expect(page.getByTestId('task-mode.context-bar')).toBeVisible();
    await expect(page.getByTestId('task-mode.context-bar.task-id')).toHaveText('EXP-05');

    // Open Progress Dashboard -> verify accurate metrics (no fabricated completions)
    await page.getByTestId('task-mode.context-bar.open-inbox').click();
    await page.waitForURL('**/task-mode');
    await page.getByTestId('task-mode.hub.tab.progress').click();
    await expect(page.getByTestId('task-mode.metric.executable')).toHaveText('32/96');
    await expect(page.getByTestId('task-mode.metric.planned')).toHaveText('64');
    await expect(page.getByTestId('task-mode.metric.passed-solo')).toHaveText('1');
    await expect(page.getByTestId('task-mode.metric.with-help')).toHaveText('1');

    // Switch back to Live Mode -> completely isolated
    await page.getByTestId('practice.mode-bar.toggle-live').click();
    await expect(page.getByTestId('task-mode.context-bar')).toBeHidden();
    await expect(page.getByTestId('practice.mode-bar')).toHaveAttribute(
      'data-active-environment',
      'live'
    );
  });
});
