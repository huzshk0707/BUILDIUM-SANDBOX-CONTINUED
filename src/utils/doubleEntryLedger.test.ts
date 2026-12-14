import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDoubleEntryJournal,
  computeBalanceSheetFromJournalEntries,
  validateJournalEntries,
  type JournalEntry,
} from './doubleEntryLedger';
import { computeBalanceSheet } from './trainingAccounting';
import { buildPracticePresetSnapshot } from '../data/practicePresets';
import type { BankTransaction } from '../types/domain';

describe('doubleEntryLedger — Independent Double-Entry Balance Sheet (Zero Plug)', () => {
  it('derives balanced Accrual & Cash Balance Sheets solely from independent journal postings with zero plug', () => {
    const snap = buildPracticePresetSnapshot('with-two-property-bills');

    const journal = buildDoubleEntryJournal({
      properties: snap.properties,
      leases: snap.leases,
      vendorBills: snap.vendorBills,
      vendors: snap.vendors,
      bankAccounts: snap.bankAccounts,
      bankTransactions: snap.bankTransactions,
      bankDeposits: snap.bankDeposits,
    });

    const issues = validateJournalEntries(journal);
    assert.equal(issues.length, 0, 'Every generated journal entry must satisfy Dr === Cr');

    const accrualBs = computeBalanceSheetFromJournalEntries(journal, {
      propertyId: 'prop-sample',
      propertyLabel: 'Sample property',
      asOfDate: '11/30/2026',
      basis: 'Accrual',
      liveAccountsReceivable: 450,
      liveAccountsPayable: 75,
    });

    assert.equal(accrualBs.isBalanced, true);
    assert.equal(accrualBs.outOfBalanceAmount, 0);
    assert.equal(accrualBs.totalAssets, 22885.95);
    assert.equal(accrualBs.totalLiabilities, 2325);
    assert.equal(accrualBs.totalEquity, 20560.95);
    assert.equal(accrualBs.totalLiabilitiesAndEquity, 22885.95);
    assert.equal(accrualBs.openingBalanceEquity, 4400);
    assert.equal(accrualBs.retainedEarnings, 12895.95);
    assert.equal(accrualBs.currentPeriodNetIncome, 3265);
    assert.equal(accrualBs.liveAccountsReceivable, 450);
    assert.equal(accrualBs.liveAccountsPayable, 75);

    const cashBs = computeBalanceSheet(
      snap.properties,
      snap.units,
      snap.leases,
      snap.vendorBills,
      snap.vendors,
      snap.bankTransactions,
      {
        propertyId: 'prop-sample',
        asOfDate: '11/30/2026',
        basis: 'Cash',
      }
    );

    assert.equal(cashBs.isBalanced, true);
    assert.equal(cashBs.outOfBalanceAmount, 0);
    assert.equal(cashBs.totalAssets, 8745.95);
    assert.equal(cashBs.totalLiabilities, 2250);
    assert.equal(cashBs.totalEquity, 6495.95);
    assert.equal(cashBs.openingBalanceEquity, 4400);
    assert.equal(cashBs.currentPeriodNetIncome, 2095.95);
  });

  it('keeps Assets === Liabilities + Equity across bank deposit reclassification (Undeposited Funds -> Trust)', () => {
    const beforeDep = buildPracticePresetSnapshot('default');
    const afterDep = buildPracticePresetSnapshot('banking-after-deposit');

    const bsBefore = computeBalanceSheet(
      beforeDep.properties,
      beforeDep.units,
      beforeDep.leases,
      beforeDep.vendorBills,
      beforeDep.vendors,
      beforeDep.bankTransactions,
      {
        propertyId: 'prop-sample',
        asOfDate: '11/30/2026',
        basis: 'Cash',
      },
      {
        bankAccounts: beforeDep.bankAccounts,
        bankDeposits: beforeDep.bankDeposits,
      }
    );
    const bsAfter = computeBalanceSheet(
      afterDep.properties,
      afterDep.units,
      afterDep.leases,
      afterDep.vendorBills,
      afterDep.vendors,
      afterDep.bankTransactions,
      {
        propertyId: 'prop-sample',
        asOfDate: '11/30/2026',
        basis: 'Cash',
      },
      {
        bankAccounts: afterDep.bankAccounts,
        bankDeposits: afterDep.bankDeposits,
      }
    );

    assert.equal(bsBefore.isBalanced, true);
    assert.equal(bsAfter.isBalanced, true);
    // Depositing undeposited funds into Trust reclassifies cash between asset accounts without inflating total assets!
    assert.equal(bsBefore.totalAssets, bsAfter.totalAssets);
    assert.equal(bsBefore.totalEquity, bsAfter.totalEquity);
  });

  it('supports Company-level (all properties) and Owner Contributions / Distributions without a balancing plug', () => {
    const snap = buildPracticePresetSnapshot('with-two-property-bills');
    const ownerContribTx: BankTransaction = {
      id: 'bt-owner-contrib',
      bankAccountId: 'acct-trust',
      propertyId: 'prop-sample',
      offsetAccount: 'Owner Contribution',
      date: '11/25/2026',
      num: '',
      paidBy: 'Seeded test owner',
      paidTo: 'Sample property',
      memo: 'Owner contribution for Sample property reserve',
      paymentAmount: null,
      depositAmount: 500,
      cleared: false,
      isReconciled: false,
    };
    const ownerDrawTx: BankTransaction = {
      id: 'bt-owner-draw',
      bankAccountId: 'acct-trust',
      propertyId: 'prop-sample',
      offsetAccount: 'Owner Distribution',
      date: '11/28/2026',
      num: '8801',
      paidBy: 'Sample property',
      paidTo: 'Seeded test owner',
      memo: 'Owner draw for Sample property',
      paymentAmount: 200,
      depositAmount: null,
      cleared: false,
      isReconciled: false,
    };
    const bankTxs = [...snap.bankTransactions, ownerContribTx, ownerDrawTx];

    const bsProp = computeBalanceSheet(
      snap.properties,
      snap.units,
      snap.leases,
      snap.vendorBills,
      snap.vendors,
      bankTxs,
      { propertyId: 'prop-sample', asOfDate: '11/30/2026', basis: 'Cash' }
    );
    assert.equal(bsProp.isBalanced, true);
    assert.equal(bsProp.ownerContributions, 500);
    assert.equal(bsProp.ownerDistributions, 200);
    assert.equal(bsProp.totalAssets, 9045.95); // $8,745.95 + $500 - $200

    const bsCompany = computeBalanceSheet(
      snap.properties,
      snap.units,
      snap.leases,
      snap.vendorBills,
      snap.vendors,
      bankTxs,
      { propertyId: 'all', asOfDate: '11/30/2026', basis: 'Accrual' }
    );
    assert.equal(bsCompany.isBalanced, true);
    assert.equal(bsCompany.liveAccountsPayable, 165); // $75 Sample + $90 Cedar Court
  });

  it('DETECTS unbalanced and incomplete journal entries instead of forcing Assets === Liabilities + Equity via a plug', () => {
    const unbalancedEntries: JournalEntry[] = [
      {
        id: 'je-good',
        date: '11/1/2026',
        propertyId: 'prop-sample',
        scope: 'property',
        basis: 'Both',
        source: 'reconstructed-opening',
        memo: 'Balanced opening cash',
        lines: [
          {
            accountId: 'asset-trust-cash',
            accountName: 'Trust account',
            category: 'asset',
            debit: 1000,
            credit: 0,
          },
          {
            accountId: 'eq-opening',
            accountName: 'Opening Balance Equity',
            category: 'equity',
            debit: 0,
            credit: 1000,
          },
        ],
      },
      {
        id: 'je-corrupt-one-sided',
        date: '11/10/2026',
        propertyId: 'prop-sample',
        scope: 'property',
        basis: 'Both',
        source: 'live-other-income',
        memo: 'Corrupted single-sided asset posting (missing credit!)',
        lines: [
          {
            accountId: 'asset-trust-cash',
            accountName: 'Trust account',
            category: 'asset',
            debit: 250,
            credit: 0,
          },
        ],
      },
    ];

    const issues = validateJournalEntries(unbalancedEntries);
    assert.equal(issues.length, 1);
    assert.equal(issues[0].entryId, 'je-corrupt-one-sided');
    assert.equal(issues[0].difference, 250);

    const bs = computeBalanceSheetFromJournalEntries(unbalancedEntries, {
      propertyId: 'prop-sample',
      propertyLabel: 'Sample property',
      asOfDate: '11/30/2026',
      basis: 'Accrual',
    });

    assert.equal(bs.isBalanced, false, 'Unbalanced journal MUST NOT be forced to balance');
    assert.equal(bs.totalAssets, 1250);
    assert.equal(bs.totalLiabilitiesAndEquity, 1000);
    assert.equal(bs.outOfBalanceAmount, 250);
    assert.equal(bs.unbalancedEntries.length, 1);
  });
});
