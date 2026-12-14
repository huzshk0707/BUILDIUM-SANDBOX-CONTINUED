import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeBankTransactionsWithBalance,
  formatSandboxToday,
  getExpenseAccountName,
  getLastReconciledDate,
  getNextBillNumber,
  getNextDepositNumber,
  getNextTrustBankTxNumber,
  isBillOverdue,
} from './accounting';
import { buildPracticePresetSnapshot } from '../data/practicePresets';
import { bankTransactions as seedBankTransactions } from '../data/bankTransactions';
import { reconciliations as seedReconciliations } from '../data/reconciliations';
import { vendorBills as seedVendorBills } from '../data/vendorBills';

describe('accounting pure helpers', () => {
  it('formats SANDBOX_NOW as 12/9/2026', () => {
    assert.equal(formatSandboxToday(), '12/9/2026');
  });

  it('computes overdue bill status against SANDBOX_NOW (2026-12-09)', () => {
    assert.equal(isBillOverdue('11/25/2026'), true);
    assert.equal(isBillOverdue('12/8/2026'), true);
    assert.equal(isBillOverdue('12/9/2026'), false);
    assert.equal(isBillOverdue('12/15/2026'), false);
  });

  it('computes running bank account balances chronologically and sorts desc by default', () => {
    const txs = [
      ...seedBankTransactions,
      {
        id: 'bt-rent-2',
        bankAccountId: 'acct-rent',
        propertyId: 'prop-sample',
        date: '12/5/2026',
        num: 'CHK',
        paidBy: '',
        paidTo: 'Sample vendor',
        memo: 'Repair payment',
        paymentAmount: 125,
        depositAmount: null,
        cleared: false,
      },
    ];

    const desc = computeBankTransactionsWithBalance(txs, 'acct-rent', 'desc');
    assert.equal(desc.length, 2);
    assert.equal(desc[0].transaction.id, 'bt-rent-2');
    assert.equal(desc[0].runningBalance, 575);
    assert.equal(desc[1].transaction.id, 'bt-rent-1');
    assert.equal(desc[1].runningBalance, 700);

    const asc = computeBankTransactionsWithBalance(txs, 'acct-rent', 'asc');
    assert.equal(asc[0].transaction.id, 'bt-rent-1');
    assert.equal(asc[1].transaction.id, 'bt-rent-2');
  });

  it('returns empty rows for Trust account in default seed', () => {
    const trustRows = computeBankTransactionsWithBalance(seedBankTransactions, 'acct-trust');
    assert.deepEqual(trustRows, []);
  });

  it('finds last reconciled date per account', () => {
    assert.equal(getLastReconciledDate(seedReconciliations, 'acct-rent'), '10/31/2026');
    assert.equal(getLastReconciledDate(seedReconciliations, 'acct-trust'), null);
  });

  it('generates sequential deposit, bank transaction, and bill numbers', () => {
    assert.equal(getNextDepositNumber([]), 1);
    assert.equal(getNextTrustBankTxNumber(seedBankTransactions, 'bt-trust-'), 1);
    assert.equal(getNextBillNumber([]), 1);
    assert.equal(getNextBillNumber(seedVendorBills), 2);
  });

  it('resolves expense account names', () => {
    assert.equal(getExpenseAccountName('repairs'), 'Repairs');
    assert.equal(getExpenseAccountName('unknown'), 'unknown');
  });
});

describe('Chunk 4 practice presets', () => {
  it('banking-after-deposit populates Trust DEPS row and clears undepositedPayments', () => {
    const snap = buildPracticePresetSnapshot('banking-after-deposit');
    assert.equal(snap.undepositedPayments.length, 0);
    assert.equal(snap.bankDeposits.length, 1);
    assert.equal(snap.bankDeposits[0].id, 'dep-1');
    const trustTx = snap.bankTransactions.find((tx) => tx.id === 'bt-trust-1');
    assert.ok(trustTx);
    assert.equal(trustTx.num, 'DEPS');
    assert.equal(trustTx.depositAmount, 750);
    assert.equal(trustTx.linkedDepositId, 'dep-1');
  });

  it('bills-empty clears vendorBills without mutating default snapshot', () => {
    const emptyBills = buildPracticePresetSnapshot('bills-empty');
    const defaultSnap = buildPracticePresetSnapshot('default');
    assert.equal(emptyBills.vendorBills.length, 0);
    assert.equal(defaultSnap.vendorBills.length, 1);
    assert.equal(defaultSnap.vendorBills[0].totalAmount, 75);
  });
});
