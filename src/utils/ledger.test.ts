import test from 'node:test';
import assert from 'node:assert/strict';
import { seedData } from '../data/seed';
import {
  computeAccountBalance,
  computeCurrentBalance,
  computeRunningLedger,
  formatLedgerAmount,
  getNextTransactionId,
  parseCurrencyInput,
} from './ledger';

test('seed lease-training-05 has $450 balance and payment row on top in desc sort', () => {
  const lease = seedData.leases.find((l) => l.id === 'lease-training-05');
  assert.ok(lease);
  assert.equal(lease.ledgerEntries.length, 2);
  assert.equal(computeCurrentBalance(lease.ledgerEntries), 450);
  assert.equal(computeAccountBalance(lease.ledgerEntries, 'rent-income'), 450);

  const rows = computeRunningLedger(lease.ledgerEntries, 'desc');
  assert.equal(rows[0].transaction.id, 'tx-payment-1');
  assert.equal(rows[0].runningBalance, 450);
  assert.equal(rows[1].transaction.id, 'tx-charge-1');
  assert.equal(rows[1].runningBalance, 1200);
});

test('adding a $100 charge and $550 payment produces $550 then $0 balance with sequential IDs', () => {
  const lease = seedData.leases.find((l) => l.id === 'lease-training-05')!;
  const chargeId = getNextTransactionId(lease.ledgerEntries, 'charge');
  assert.equal(chargeId, 'tx-charge-2');

  const withCharge = [
    ...lease.ledgerEntries,
    {
      id: chargeId,
      type: 'charge' as const,
      date: '11/1/2026',
      amount: 100,
      memo: 'Extra fee',
      statusLabel: 'Charge',
      allocations: [{ accountId: 'rent-income', accountName: 'Rent Income', amount: 100 }],
      depositId: null,
    },
  ];
  assert.equal(computeCurrentBalance(withCharge), 550);

  const paymentId = getNextTransactionId(withCharge, 'payment');
  assert.equal(paymentId, 'tx-payment-2');

  const withPayment = [
    ...withCharge,
    {
      id: paymentId,
      type: 'payment' as const,
      date: '11/5/2026',
      amount: -550,
      paymentMethod: 'Check' as const,
      memo: 'Balance payoff',
      statusLabel: 'Manual check payment successful',
      allocations: [{ accountId: 'rent-income', accountName: 'Rent Income', amount: 550 }],
      depositId: null,
    },
  ];
  assert.equal(computeCurrentBalance(withPayment), 0);
});

test('currency formatting and parsing handle Buildium payment parentheses and dollar strings', () => {
  assert.equal(formatLedgerAmount(1200), '$1,200.00');
  assert.equal(formatLedgerAmount(-750), '($750.00)');
  assert.equal(parseCurrencyInput('$1,200.00'), 1200);
  assert.equal(parseCurrencyInput('$550.00'), 550);
  assert.equal(parseCurrencyInput('100'), 100);
  assert.ok(Number.isNaN(parseCurrencyInput('-50')));
});
