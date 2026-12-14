import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  allocatePaymentAcrossLineItems,
  computeBillStatus,
  getBillPaidAmount,
  getBillPayments,
  getBillRemainingBalance,
  migrateVendorBill,
  validateBillPaymentRequest,
} from './billPayments';
import {
  computeBalanceSheet,
  computeIncomeStatementDetailed,
  computeUnpaidBillsAsOf,
} from './trainingAccounting';
import { createSeedSnapshot } from '../data/seed';
import type { BankTransaction, VendorBill } from '../types/domain';

function makeSampleBill150(): VendorBill {
  return {
    id: 'bill-partial-mc101',
    date: '11/8/2026',
    dueDate: '11/15/2026',
    vendorId: 'vnd-sample',
    referenceNumber: 'MC-101-PARTIAL',
    memo: 'Partial payment verification bill',
    applyMarkups: false,
    status: 'Overdue',
    hasAlert: false,
    lineItems: [
      {
        id: 'li-1',
        propertyId: 'prop-sample',
        unitId: '',
        accountId: 'repairs',
        description: 'Part A repair',
        amount: 100,
      },
      {
        id: 'li-2',
        propertyId: 'prop-sample',
        unitId: '',
        accountId: 'repairs',
        description: 'Part B materials',
        amount: 50,
      },
    ],
    totalAmount: 150,
    payments: [],
  };
}

describe('billPayments — Mandatory $150 -> pay $50 -> pay $100 partial payment lifecycle', () => {
  it('handles $50 partial payment on 11/12 and $100 final payment on 11/20 with full AP/Cash/Accrual/Balance Sheet integrity', () => {
    const seed = createSeedSnapshot();
    const bill = makeSampleBill150();

    // Before any payment (dueDate 11/15/2026 is before SANDBOX_NOW 12/9/2026 -> Overdue)
    assert.equal(getBillPaidAmount(bill), 0);
    assert.equal(getBillRemainingBalance(bill), 150);
    assert.equal(computeBillStatus(bill), 'Overdue');

    // Step 1: Pay $50 on 11/12/2026
    const req1 = validateBillPaymentRequest(
      [{ billId: bill.id, amount: 50, payDate: '11/12/2026' }],
      [bill]
    );
    assert.equal(req1.errors.length, 0);
    assert.equal(req1.validPayments.length, 1);

    const alloc1 = allocatePaymentAcrossLineItems(bill, 50);
    assert.equal(alloc1.length, 2);
    assert.equal(Math.round(alloc1.reduce((s, a) => s + a.amount, 0) * 100) / 100, 50);

    const afterPay50: VendorBill = {
      ...bill,
      payments: [
        {
          id: 'bpay-1',
          billId: bill.id,
          date: '11/12/2026',
          amount: 50,
          bankAccountId: 'acct-trust',
          bankTransactionId: 'bt-pay-50',
          checkNumber: '8001',
          allocations: alloc1,
        },
      ],
      status: 'Partially paid',
    };
    afterPay50.status = computeBillStatus(afterPay50);

    assert.equal(afterPay50.status, 'Partially paid');
    assert.equal(getBillPaidAmount(afterPay50), 50);
    assert.equal(getBillRemainingBalance(afterPay50), 100);
    assert.equal(getBillPayments(afterPay50).length, 1);

    // Check Unpaid Bills as of 11/30/2026 -> $100 remaining AP for this bill (+ $75 MC-102 = $175)
    const billsAfter50 = [...seed.vendorBills, afterPay50];
    const check50: BankTransaction = {
      id: 'bt-pay-50',
      bankAccountId: 'acct-trust',
      propertyId: 'prop-sample',
      offsetAccount: 'Repairs',
      date: '11/12/2026',
      num: '8001',
      paidBy: 'Sample property',
      paidTo: 'Sample vendor',
      memo: 'Partial payment MC-101-PARTIAL',
      paymentAmount: 50,
      depositAmount: null,
      cleared: false,
      isReconciled: false,
      linkedBillId: bill.id,
    };
    const bankAfter50 = [...seed.bankTransactions, check50];

    const unpaidAfter50 = computeUnpaidBillsAsOf(
      billsAfter50,
      seed.vendors,
      seed.properties,
      [],
      {
        propertySelection: 'prop-sample',
        vendorIds: ['vnd-sample'],
        asOfDate: '11/30/2026',
      }
    );
    const partialRow = unpaidAfter50.rows.find((r) => r.refNo === 'MC-101-PARTIAL');
    assert.ok(partialRow, 'Partially paid bill MUST remain in Unpaid Bills report');
    assert.equal(partialRow.total, 100, 'Remaining AP must be $100.00');
    assert.equal(unpaidAfter50.grandTotal.total, 175); // $100 + $75 MC-102

    // Check Cash ($50) vs Accrual ($225 = $150 + $75 MC-102) expense recognition on Income Statement Detailed
    const cashPnl50 = computeIncomeStatementDetailed(
      seed.properties,
      seed.units,
      seed.leases,
      billsAfter50,
      seed.vendors,
      bankAfter50,
      {
        propertyId: 'prop-sample',
        fromDate: '11/1/2026',
        toDate: '11/30/2026',
        basis: 'Cash',
      }
    );
    const accrualPnl50 = computeIncomeStatementDetailed(
      seed.properties,
      seed.units,
      seed.leases,
      billsAfter50,
      seed.vendors,
      bankAfter50,
      {
        propertyId: 'prop-sample',
        fromDate: '11/1/2026',
        toDate: '11/30/2026',
        basis: 'Accrual',
      }
    );
    assert.equal(cashPnl50.trainingOnlySummary.liveExpense, 50);
    assert.equal(accrualPnl50.trainingOnlySummary.liveExpense, 225);

    // Check Balance Sheet after $50 partial payment: strictly balanced, AP reflects $175 ($100 + $75)
    const bsAfter50 = computeBalanceSheet(
      seed.properties,
      seed.units,
      seed.leases,
      billsAfter50,
      seed.vendors,
      bankAfter50,
      {
        propertyId: 'prop-sample',
        asOfDate: '11/30/2026',
        basis: 'Accrual',
      }
    );
    assert.equal(bsAfter50.isBalanced, true);
    assert.equal(bsAfter50.liveAccountsPayable, 175);

    // Step 2: Pay remaining $100 on 11/20/2026
    const req2 = validateBillPaymentRequest(
      [{ billId: afterPay50.id, amount: 100, payDate: '11/20/2026' }],
      [afterPay50]
    );
    assert.equal(req2.errors.length, 0);
    assert.equal(req2.validPayments.length, 1);

    const alloc2 = allocatePaymentAcrossLineItems(afterPay50, 100);
    const afterPay150: VendorBill = {
      ...afterPay50,
      payments: [
        ...afterPay50.payments!,
        {
          id: 'bpay-2',
          billId: bill.id,
          date: '11/20/2026',
          amount: 100,
          bankAccountId: 'acct-trust',
          bankTransactionId: 'bt-pay-100',
          checkNumber: '8002',
          allocations: alloc2,
        },
      ],
      paidDate: '11/20/2026',
      paidTransactionId: 'bt-pay-100',
    };
    afterPay150.status = computeBillStatus(afterPay150);

    assert.equal(afterPay150.status, 'Paid');
    assert.equal(getBillPaidAmount(afterPay150), 150);
    assert.equal(getBillRemainingBalance(afterPay150), 0);
    assert.equal(getBillPayments(afterPay150).length, 2);

    // Historical cutoff: as of 11/15/2026 (between 11/12 $50 payment and 11/20 $100 payment),
    // remaining unpaid balance MUST be $100.00!
    assert.equal(getBillRemainingBalance(afterPay150, '11/15/2026'), 100);
    assert.equal(getBillRemainingBalance(afterPay150, '11/10/2026'), 150);
    assert.equal(getBillRemainingBalance(afterPay150, '11/20/2026'), 0);

    const billsAfter150 = [...seed.vendorBills, afterPay150];
    const unpaidMidPeriod = computeUnpaidBillsAsOf(
      billsAfter150,
      seed.vendors,
      seed.properties,
      [],
      {
        propertySelection: 'prop-sample',
        vendorIds: ['vnd-sample'],
        asOfDate: '11/15/2026',
      }
    );
    const midRow = unpaidMidPeriod.rows.find((r) => r.refNo === 'MC-101-PARTIAL');
    assert.ok(midRow);
    assert.equal(midRow.total, 100);

    const unpaidEndPeriod = computeUnpaidBillsAsOf(
      billsAfter150,
      seed.vendors,
      seed.properties,
      [],
      {
        propertySelection: 'prop-sample',
        vendorIds: ['vnd-sample'],
        asOfDate: '11/30/2026',
      }
    );
    assert.equal(
      unpaidEndPeriod.rows.some((r) => r.refNo === 'MC-101-PARTIAL'),
      false,
      'Fully paid bill must be excluded from Unpaid Bills as of 11/30/2026'
    );
  });

  it('rejects duplicate bills in one request, zero/negative/NaN amounts, excessive payments, and paying already-paid bills', () => {
    const bill = makeSampleBill150();

    // Duplicate bill ID in same payment batch
    const dup = validateBillPaymentRequest(
      [
        { billId: bill.id, amount: 50, payDate: '11/12/2026' },
        { billId: bill.id, amount: 50, payDate: '11/12/2026' },
      ],
      [bill]
    );
    assert.ok(dup.errors.length > 0);
    assert.ok(dup.errors.some((e) => e.toLowerCase().includes('duplicate')));
    assert.equal(dup.validPayments.length, 1);

    // Zero amount
    const zero = validateBillPaymentRequest(
      [{ billId: bill.id, amount: 0, payDate: '11/12/2026' }],
      [bill]
    );
    assert.equal(zero.validPayments.length, 0);
    assert.ok(zero.errors.length > 0);

    // Negative amount
    const neg = validateBillPaymentRequest(
      [{ billId: bill.id, amount: -25, payDate: '11/12/2026' }],
      [bill]
    );
    assert.equal(neg.validPayments.length, 0);
    assert.ok(neg.errors.length > 0);

    // NaN amount
    const nan = validateBillPaymentRequest(
      [{ billId: bill.id, amount: Number.NaN, payDate: '11/12/2026' }],
      [bill]
    );
    assert.equal(nan.validPayments.length, 0);
    assert.ok(nan.errors.length > 0);

    // Excessive amount (> $150 remaining)
    const over = validateBillPaymentRequest(
      [{ billId: bill.id, amount: 150.01, payDate: '11/12/2026' }],
      [bill]
    );
    assert.equal(over.validPayments.length, 0);
    assert.ok(over.errors.some((e) => e.toLowerCase().includes('exceeds')));

    // Already paid bill
    const paidBill: VendorBill = {
      ...bill,
      status: 'Paid',
      paidDate: '11/12/2026',
      payments: [
        {
          id: 'p-full',
          billId: bill.id,
          date: '11/12/2026',
          amount: 150,
          bankAccountId: 'acct-trust',
          bankTransactionId: 'bt-full',
          allocations: allocatePaymentAcrossLineItems(bill, 150),
        },
      ],
    };
    const alreadyPaid = validateBillPaymentRequest(
      [{ billId: paidBill.id, amount: 10, payDate: '11/15/2026' }],
      [paidBill]
    );
    assert.equal(alreadyPaid.validPayments.length, 0);
    assert.ok(alreadyPaid.errors.length > 0);
  });

  it('migrates legacy Paid bills without payments[] array into structured payment history', () => {
    const legacyPaid: VendorBill = {
      id: 'bill-legacy-1',
      date: '11/8/2026',
      dueDate: '11/15/2026',
      vendorId: 'vnd-sample',
      referenceNumber: 'LEGACY-1',
      memo: 'Legacy paid bill',
      applyMarkups: false,
      status: 'Paid',
      hasAlert: false,
      paidDate: '11/12/2026',
      paidTransactionId: 'bt-legacy-1',
      lineItems: [
        {
          id: 'li-legacy',
          propertyId: 'prop-sample',
          unitId: '',
          accountId: 'repairs',
          description: 'Legacy repair',
          amount: 150,
        },
      ],
      totalAmount: 150,
    };

    const migrated = migrateVendorBill(legacyPaid);
    assert.equal(migrated.payments?.length, 1);
    assert.equal(migrated.payments?.[0].amount, 150);
    assert.equal(migrated.payments?.[0].date, '11/12/2026');
    assert.equal(getBillRemainingBalance(migrated), 0);
    assert.equal(getBillRemainingBalance(migrated, '11/10/2026'), 150);
  });
});
