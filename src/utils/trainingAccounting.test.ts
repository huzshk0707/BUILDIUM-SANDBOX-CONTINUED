import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeBalanceSheet,
  computeIncomeStatementByUnit,
  computeIncomeStatementDetailed,
  computeLiveCashFlowStatement,
  computeManualReconciliationSummary,
  computeRentalOwnerStatement,
  computeUnpaidBillsAsOf,
  getOwnerScopedProperties,
  getOwnerScopedSharedFiles,
  getPriorReconciliationEndingBalance,
  resolveSelectedPropertyIds,
} from './trainingAccounting';
import { buildPracticePresetSnapshot } from '../data/practicePresets';
import { createSeedSnapshot } from '../data/seed';
import type { PropertyGroup } from '../types/domain';

describe('trainingAccounting — November Financial Close tie-outs', () => {
  it('reproduces Cash vs Accrual P&L and isolated 4-entry training contribution for Sample property', () => {
    const snap = buildPracticePresetSnapshot('with-two-property-bills');

    const cashPnl = computeIncomeStatementDetailed(
      snap.properties,
      snap.units,
      snap.leases,
      snap.vendorBills,
      snap.vendors,
      snap.bankTransactions,
      {
        propertyId: 'prop-sample',
        fromDate: '11/1/2026',
        toDate: '11/30/2026',
        basis: 'Cash',
      }
    );

    // Whole Sample property Cash P&L (baseline + TRAINING-05 $750 payment - MC-101 $150 paid check)
    assert.equal(cashPnl.totalIncome, 2950);
    assert.equal(cashPnl.totalExpense, 854.05);
    assert.equal(cashPnl.netIncome, 2095.95);

    // Isolated 4-entry training contribution (Cash basis)
    assert.equal(cashPnl.trainingOnlySummary.liveIncome, 750);
    assert.equal(cashPnl.trainingOnlySummary.liveExpense, 150);
    assert.equal(cashPnl.trainingOnlySummary.liveNetIncome, 600);

    const accrualPnl = computeIncomeStatementDetailed(
      snap.properties,
      snap.units,
      snap.leases,
      snap.vendorBills,
      snap.vendors,
      snap.bankTransactions,
      {
        propertyId: 'prop-sample',
        fromDate: '11/1/2026',
        toDate: '11/30/2026',
        basis: 'Accrual',
      }
    );

    // Whole Sample property Accrual P&L (baseline $2,290 + $1,200 charge; $150 MC-101 + $75 MC-102)
    assert.equal(accrualPnl.totalIncome, 3490);
    assert.equal(accrualPnl.totalExpense, 225);
    assert.equal(accrualPnl.netIncome, 3265);
    // Isolated 4-entry training contribution (Accrual basis)
    assert.equal(accrualPnl.trainingOnlySummary.liveIncome, 1200);
    assert.equal(accrualPnl.trainingOnlySummary.liveExpense, 225);
    assert.equal(accrualPnl.trainingOnlySummary.liveNetIncome, 975);
  });

  it('does not double-count tenant rent when undeposited payment is deposited into Trust account', () => {
    const beforeDeposit = buildPracticePresetSnapshot('default');
    const afterDeposit = buildPracticePresetSnapshot('banking-after-deposit');

    const pnlBefore = computeIncomeStatementDetailed(
      beforeDeposit.properties,
      beforeDeposit.units,
      beforeDeposit.leases,
      beforeDeposit.vendorBills,
      beforeDeposit.vendors,
      beforeDeposit.bankTransactions,
      {
        propertyId: 'prop-sample',
        fromDate: '11/1/2026',
        toDate: '11/30/2026',
        basis: 'Cash',
      }
    );

    const pnlAfter = computeIncomeStatementDetailed(
      afterDeposit.properties,
      afterDeposit.units,
      afterDeposit.leases,
      afterDeposit.vendorBills,
      afterDeposit.vendors,
      afterDeposit.bankTransactions,
      {
        propertyId: 'prop-sample',
        fromDate: '11/1/2026',
        toDate: '11/30/2026',
        basis: 'Cash',
      }
    );

    assert.equal(pnlBefore.totalIncome, 2950);
    assert.equal(pnlAfter.totalIncome, 2950);
  });

  it('ties Live Cash Flow ending cash to Beginning Cash + Cash Net Income', () => {
    const snap = buildPracticePresetSnapshot('with-two-property-bills');
    const cf = computeLiveCashFlowStatement(
      snap.cashFlowRecords,
      snap.properties,
      snap.units,
      snap.leases,
      snap.vendorBills,
      snap.vendors,
      snap.bankTransactions,
      {
        propertyId: 'prop-sample',
        unitIds: ['unit-a', 'unit-b', 'unit-training-05'],
        dateRange: 'Last Month',
        interval: 'Month',
        basis: 'Cash',
      }
    );

    assert.equal(cf.cashPeriodStart, 6650);
    assert.equal(cf.netIncome, 2095.95);
    assert.equal(cf.cashPeriodEnd, 8745.95);
  });

  it('strictly balances Balance Sheet (Assets === Liabilities + Equity) on Accrual and Cash bases', () => {
    const snap = buildPracticePresetSnapshot('with-two-property-bills');

    const accrualBs = computeBalanceSheet(
      snap.properties,
      snap.units,
      snap.leases,
      snap.vendorBills,
      snap.vendors,
      snap.bankTransactions,
      {
        propertyId: 'prop-sample',
        asOfDate: '11/30/2026',
        basis: 'Accrual',
      }
    );

    assert.equal(accrualBs.isBalanced, true);
    assert.equal(accrualBs.totalAssets, 22885.95);
    assert.equal(accrualBs.totalLiabilitiesAndEquity, 22885.95);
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
    assert.equal(cashBs.totalAssets, 8745.95);
    assert.equal(cashBs.totalLiabilitiesAndEquity, 8745.95);
  });

  it('reproduces Income Statement by Unit Property Level Repairs ($225 Accrual vs $754.05 Cash)', () => {
    const snap = buildPracticePresetSnapshot('with-two-property-bills');

    const accrualByUnit = computeIncomeStatementByUnit(
      snap.properties,
      snap.units,
      snap.leases,
      snap.vendorBills,
      snap.vendors,
      snap.bankTransactions,
      {
        propertyId: 'prop-sample',
        unitIds: ['property-level'],
        accountIds: ['repairs'],
        fromDate: '11/1/2026',
        toDate: '11/30/2026',
        basis: 'Accrual',
      }
    );

    const cashByUnit = computeIncomeStatementByUnit(
      snap.properties,
      snap.units,
      snap.leases,
      snap.vendorBills,
      snap.vendors,
      snap.bankTransactions,
      {
        propertyId: 'prop-sample',
        unitIds: ['property-level'],
        accountIds: ['repairs'],
        fromDate: '11/1/2026',
        toDate: '11/30/2026',
        basis: 'Cash',
      }
    );

    assert.equal(accrualByUnit.grandExpense, 225);
    assert.equal(cashByUnit.grandExpense, 754.05);
  });

  it('computes Rental Owner Statement available cash accurately for Sample property and Cedar Court', () => {
    const snap = buildPracticePresetSnapshot('with-two-property-bills');

    const sampleStmt = computeRentalOwnerStatement(
      snap.properties,
      snap.units,
      snap.leases,
      snap.vendorBills,
      snap.vendors,
      snap.bankTransactions,
      {
        propertyId: 'prop-sample',
        fromDate: '11/1/2026',
        toDate: '11/30/2026',
        basis: 'Cash',
      }
    );

    assert.equal(sampleStmt.beginningCash, 6650);
    assert.equal(sampleStmt.endingCash, 8745.95);
    assert.equal(sampleStmt.securityDepositsHeld, 2250);
    assert.equal(sampleStmt.propertyReserve, 400);
    assert.equal(sampleStmt.unpaidBillsAsOfEnd, 75);
    assert.equal(sampleStmt.availableForPayment, 6020.95);

    const cedarStmt = computeRentalOwnerStatement(
      snap.properties,
      snap.units,
      snap.leases,
      snap.vendorBills,
      snap.vendors,
      snap.bankTransactions,
      {
        propertyId: 'prop-cedar-court',
        fromDate: '11/1/2026',
        toDate: '11/30/2026',
        basis: 'Cash',
      }
    );

    assert.equal(cedarStmt.beginningCash, 0);
    assert.equal(cedarStmt.endingCash, 0);
    assert.equal(cedarStmt.unpaidBillsAsOfEnd, 90);
    assert.equal(cedarStmt.availableForPayment, -90);
  });
});

describe('trainingAccounting — Multi-Property Aging, Groups & Historical As-Of Cutoff', () => {
  it('groups Sample property ($75 in 1-30 Days) and Cedar Court ($90 in 31-60 Days) to $165.00 grand total', () => {
    const snap = buildPracticePresetSnapshot('with-two-property-bills');
    const groups: PropertyGroup[] = [
      {
        id: 'grp-nov-aging',
        name: 'November Aging [TRAINING]',
        propertyIds: ['prop-sample', 'prop-cedar-court'],
        isPrivate: true,
      },
    ];

    const resolved = resolveSelectedPropertyIds('group:grp-nov-aging', snap.properties, groups);
    assert.deepEqual(resolved, ['prop-sample', 'prop-cedar-court']);

    const asOfNov30 = computeUnpaidBillsAsOf(
      snap.vendorBills,
      snap.vendors,
      snap.properties,
      groups,
      {
        propertySelection: 'group:grp-nov-aging',
        vendorIds: ['vnd-sample'],
        asOfDate: '11/30/2026',
      }
    );

    assert.equal(asOfNov30.rows.length, 2);
    assert.equal(asOfNov30.summaryRows.length, 2);
    assert.equal(asOfNov30.grandTotal.days1To30, 75);
    assert.equal(asOfNov30.grandTotal.days31To60, 90);
    assert.equal(asOfNov30.grandTotal.total, 165);
    // MC-101 was paid 11/12/2026, so excluded as of 11/30/2026
    assert.equal(
      asOfNov30.rows.some((r) => r.refNo === 'MC-101'),
      false
    );

    // Historical cutoff: as of 11/10/2026 (before MC-101 was paid on 11/12), MC-101 IS unpaid!
    const asOfNov10 = computeUnpaidBillsAsOf(
      snap.vendorBills,
      snap.vendors,
      snap.properties,
      groups,
      {
        propertySelection: 'group:grp-nov-aging',
        vendorIds: ['vnd-sample'],
        asOfDate: '11/10/2026',
      }
    );

    assert.equal(
      asOfNov10.rows.some((r) => r.refNo === 'MC-101'),
      true
    );
    // MC-102 dated 11/18/2026 did not exist yet on 11/10/2026
    assert.equal(
      asOfNov10.rows.some((r) => r.refNo === 'MC-102'),
      false
    );
    assert.equal(asOfNov10.grandTotal.total, 240); // $150 MC-101 + $90 CC-201
  });
});

describe('trainingAccounting — Manual Bank Reconciliation & Owner Portal Isolation', () => {
  it('computes Lesson 9 manual reconciliation ($1,600 ending, $50 uncleared check 9002, $1,550 book balance)', () => {
    const snap = buildPracticePresetSnapshot('reconciliation-ready');

    const priorBalance = getPriorReconciliationEndingBalance(
      snap.reconciliations,
      'acct-recon-practice'
    );
    assert.equal(priorBalance, 1000);

    // Before clearing transactions, difference is non-zero
    const beforeClear = computeManualReconciliationSummary(
      snap.bankTransactions,
      'acct-recon-practice',
      '12/8/2026',
      priorBalance,
      150,
      750,
      1600,
      []
    );
    assert.equal(beforeClear.isBalanced, false);
    assert.equal(beforeClear.endingBalanceDifference, 600);

    // Clear $750 deposit + Check 9001 ($150); leave Check 9002 ($50) uncleared
    const balanced = computeManualReconciliationSummary(
      snap.bankTransactions,
      'acct-recon-practice',
      '12/8/2026',
      priorBalance,
      150,
      750,
      1600,
      ['bt-recon-dep-750', 'bt-recon-chk-9001']
    );

    assert.equal(balanced.isBalanced, true);
    assert.equal(balanced.endingBalanceDifference, 0);
    assert.equal(balanced.clearedEndingBalance, 1600);
    assert.equal(balanced.unclearedTransactions.length, 1);
    assert.equal(balanced.unclearedTransactions[0].num, '9002');
    assert.equal(balanced.unclearedChecksTotal, 50);
    assert.equal(balanced.unclearedDepositsTotal, 0);
    assert.equal(balanced.bookBalance, 1550);
  });

  it('strictly isolates Packet Test Owner [TRAINING] to Cedar Court [TRAINING] properties and files only', () => {
    const snap = buildPracticePresetSnapshot('with-shared-owner-packet');
    const packetOwner = snap.rentalOwners.find((o) => o.id === 'owner-packet-test');
    assert.ok(packetOwner);

    const visibleProps = getOwnerScopedProperties(packetOwner, snap.properties);
    assert.equal(visibleProps.length, 1);
    assert.equal(visibleProps[0].id, 'prop-cedar-court');
    assert.equal(visibleProps.some((p) => p.id === 'prop-sample'), false);

    // Add a file belonging to another owner to ensure strict filter
    const allFiles = [
      ...snap.sharedOwnerFiles,
      {
        id: 'osf-sample-other',
        ownerId: 'owner-sample',
        propertyId: 'prop-sample',
        batchId: 'batch-sample-demo',
        fileName: 'Sample-Property-Packet.pdf',
        category: 'Shared Reports' as const,
        uploadedAt: '12/10/2026 09:40 AM',
        sizeLabel: '18 KB',
        pageCount: 4,
      },
    ];

    const ownerFiles = getOwnerScopedSharedFiles('owner-packet-test', allFiles);
    assert.equal(ownerFiles.length, 1);
    assert.equal(ownerFiles[0].propertyId, 'prop-cedar-court');
    assert.equal(ownerFiles.some((f) => f.propertyId === 'prop-sample'), false);

    // Verify default seed snapshot stays untouched
    const cleanSeed = createSeedSnapshot();
    assert.equal(cleanSeed.batchedReports.length, 0);
  });
});
