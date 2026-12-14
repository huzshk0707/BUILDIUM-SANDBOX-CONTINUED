import { expect, test } from '@playwright/test';

test.describe('Golden Path 1 — Tenant Payment Lifecycle (Live Mode)', () => {
  test('enter charge, receive full payoff payment, inspect receipt, record deposit, verify delinquent tenants cleared', async ({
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

    // Step 2: Navigate via sidebar Rentals flyout -> Rent roll, verify seeded leases, then open TRAINING-05 lease ledger
    await page.getByTestId('nav.sidebar.rentals').hover();
    await page.getByTestId('nav.flyout.rentals.rent-roll').click();
    await expect(page).toHaveURL(/\/rentals\/rent-roll$/);
    await expect(page.getByTestId('rentals.rent-roll.table.row.lease-a.lease-link')).toBeVisible();

    await page.goto('/rentals/leases/lease-training-05/financials/ledger');
    await expect(page).toHaveURL(/\/rentals\/leases\/lease-training-05\/financials\/ledger$/);
    await expect(page.getByTestId('rentals.ledger.balance.current')).toHaveText('$450.00');

    // Step 3: Enter a $900.00 rent charge
    await page.getByTestId('rentals.ledger.action.enter-charge').click();
    await expect(page).toHaveURL(/\/rentals\/leases\/lease-training-05\/financials\/charges\/new$/);

    const chargeDateInput = page.getByTestId('rentals.charge-form.input.date');
    await chargeDateInput.fill('11/2/2026');

    const chargeAmountInput = page.getByTestId('rentals.charge-form.input.amount');
    await chargeAmountInput.fill('$900.00');
    await chargeAmountInput.blur();

    await page.getByTestId('rentals.charge-form.input.memo').fill('E2E extra rent charge');
    await expect(page.getByTestId('rentals.charge-form.summary.total')).toHaveText('$900.00');
    await page.getByTestId('rentals.charge-form.action.save').click();

    // Step 4: Verify ledger balance updated from $450.00 to $1,350.00
    await expect(page).toHaveURL(/\/rentals\/leases\/lease-training-05\/financials\/ledger$/);
    await expect(page.getByTestId('rentals.ledger.balance.current')).toHaveText('$1,350.00');
    await expect(page.getByTestId('rentals.ledger.table')).toContainText('E2E extra rent charge');

    // Step 5: Receive a $1,350.00 check payment to clear full balance
    await page.getByTestId('rentals.ledger.action.receive-payment').click();
    await expect(page).toHaveURL(/\/rentals\/leases\/lease-training-05\/financials\/payments\/new$/);

    await page.getByTestId('rentals.payment-form.input.date').fill('11/6/2026');
    const paymentAmountInput = page.getByTestId('rentals.payment-form.input.amount');
    await paymentAmountInput.fill('$1,350.00');
    await paymentAmountInput.blur();

    await page.getByTestId('rentals.payment-form.input.check-number').fill('5002');
    await page.getByTestId('rentals.payment-form.input.memo').fill('E2E full payoff check');
    await expect(page.getByTestId('rentals.payment-form.summary.total')).toHaveText('$1,350.00');
    await page.getByTestId('rentals.payment-form.action.save').click();

    // Step 6: Verify balance is cleared to $0.00 and new payment appears on ledger
    await expect(page).toHaveURL(/\/rentals\/leases\/lease-training-05\/financials\/ledger$/);
    await expect(page.getByTestId('rentals.ledger.balance.current')).toHaveText('$0.00');
    const ledgerTable = page.getByTestId('rentals.ledger.table');
    await expect(ledgerTable).toContainText('E2E full payoff check');
    await expect(ledgerTable).toContainText('($1,350.00)');

    // Step 7: Open Transaction detail overlay for the new payment and verify fields
    await ledgerTable.locator('tbody tr', { hasText: 'E2E full payoff check' }).click();
    await expect(page.getByTestId('rentals.tx-detail.field.amount')).toHaveText('$1,350.00');
    await expect(page.getByTestId('rentals.tx-detail.field.method')).toHaveText('Check');
    await expect(page.getByTestId('rentals.tx-detail.field.received-from')).toHaveText(
      'Practice tenant'
    );
    await expect(page.getByTestId('rentals.tx-detail.field.memo')).toHaveText(
      'E2E full payoff check'
    );
    await page.getByTestId('rentals.tx-detail.action.done').click();
    await expect(page.getByTestId('rentals.tx-detail.overlay')).toBeHidden();

    // Step 8: Navigate via Accounting -> Banking -> Trust account
    await page.getByTestId('nav.sidebar.accounting').hover();
    await page.getByTestId('nav.flyout.accounting.banking').click();
    await expect(page).toHaveURL(/\/accounting\/banking$/);

    await page.getByTestId('accounting.banking.account.trust-account').click();
    await expect(page).toHaveURL(/\/accounting\/banking\/acct-trust\/transactions$/);

    // Step 9: Record deposit for all undeposited payments ($750.00 + $1,350.00 = $2,100.00)
    await page.getByTestId('accounting.bank-detail.action.record-deposit').click();
    await expect(page.getByTestId('accounting.deposit-modal')).toBeVisible();

    const undepositedTable = page.getByTestId('accounting.deposit-modal.table.undeposited');
    await expect(undepositedTable).toContainText('$750.00');
    await expect(undepositedTable).toContainText('$1,350.00');

    const selectAllCheckbox = page.getByLabel('Select all undeposited payments');
    if (!(await selectAllCheckbox.isChecked())) {
      await selectAllCheckbox.check();
    }

    await expect(page.getByTestId('accounting.deposit-modal.summary.total')).toHaveText(
      '$2,100.00'
    );
    await page.getByTestId('accounting.deposit-modal.action.save').click();

    await expect(page.getByTestId('accounting.deposit-modal')).toBeHidden();
    await expect(page.getByTestId('accounting.bank-detail.toast.success')).toBeVisible();
    const bankTable = page.getByTestId('accounting.bank-detail.table');
    await expect(bankTable).toContainText('DEPS');
    await expect(bankTable).toContainText('$2,100.00');

    // Step 10: Run Delinquent tenants report and confirm cleared balance removes TRAINING-05
    await page.goto('/reports/delinquent-tenants');
    await page.getByTestId('reports.common.action.run-report').click();
    await expect(page.getByTestId('reports.delinquent.results.row.training-05')).toHaveCount(0);
    await expect(page.getByText('No delinquent tenants match the selected criteria.')).toBeVisible();

    // Step 11: Clean up persisted sandbox state via /__dev/reset
    await page.goto('/__dev/reset');
    await expect(page).toHaveURL(/\/rentals\/rent-roll$/);
    expect(consoleErrors).toEqual([]);
  });
});
