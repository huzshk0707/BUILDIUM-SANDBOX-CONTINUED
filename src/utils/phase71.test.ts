import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createSeedSnapshot } from '../data/seed';
import { buildPracticePresetSnapshot } from '../data/practicePresets';
import type {
  BankDeposit,
  BankTransaction,
  Lease,
  LedgerEntry,
  Property,
  Unit,
  VendorBill,
} from '../types/domain';
import {
  computeBalanceSheet,
  computeIncomeStatementDetailed,
  computeLiveCashFlowStatement,
  computeRentalOwnerStatement,
  computeUnpaidBillsAsOf,
} from './trainingAccounting';
import { computeDelinquentTenants } from './reportComputations';
import {
  createCleanScenarioContext,
  LEGACY_NOVEMBER_EXERCISE_SCENARIO,
} from './scenarioAccounting';
import {
  buildDoubleEntryJournal,
  validateJournalEntries,
} from './doubleEntryLedger';
import {
  computeLeaseChargeBalances,
  validateAndBuildTenantPayment,
} from './arAllocation';
import {
  buildFinancialReportCsv,
  buildFinancialReportPdfBytes,
  parseCsvContent,
  parseFinancialReportPdfBytes,
} from './reportExport';

function buildNovemberCompletedFixture() {
  return buildPracticePresetSnapshot('with-two-property-bills');
}

function makeCharge(
  id: string,
  date: string,
  amount: number,
  memo: string,
  accountId = 'rent-income',
  accountName = 'Rent Income'
): LedgerEntry {
  return {
    id,
    type: 'charge',
    date,
    amount,
    memo,
    statusLabel: 'Charge',
    accountName,
    allocations: [{ accountId, accountName, amount }],
  };
}

describe('Phase 7.1 — Cash Flow Statement Corrections', () => {
  it('supports valid custom date ranges and rejects invalid or inverted dates', () => {
    const fixture = buildNovemberCompletedFixture();

    const validCustom = computeLiveCashFlowStatement(
      fixture.cashFlowRecords,
      fixture.properties,
      fixture.units,
      fixture.leases,
      fixture.vendorBills,
      fixture.vendors,
      fixture.bankTransactions,
      {
        propertyId: 'prop-sample',
        unitIds: [],
        dateRange: 'Custom',
        customFromDate: '11/1/2026',
        customToDate: '11/30/2026',
        interval: 'Month',
        basis: 'Cash',
      },
      { scenarioContext: LEGACY_NOVEMBER_EXERCISE_SCENARIO }
    );
    assert.equal(validCustom.hasResults, true);
    assert.equal(validCustom.validationError, undefined);
    assert.equal(validCustom.cashPeriodStart, 6650);
    assert.equal(validCustom.netCashOperating, 2095.95);
    assert.equal(validCustom.cashPeriodEnd, 8745.95);

    const invalidDate = computeLiveCashFlowStatement(
      fixture.cashFlowRecords,
      fixture.properties,
      fixture.units,
      fixture.leases,
      fixture.vendorBills,
      fixture.vendors,
      fixture.bankTransactions,
      {
        propertyId: 'prop-sample',
        unitIds: [],
        dateRange: 'Custom',
        customFromDate: '2/30/2026',
        customToDate: '11/30/2026',
        interval: 'Month',
        basis: 'Cash',
      },
      { scenarioContext: LEGACY_NOVEMBER_EXERCISE_SCENARIO }
    );
    assert.equal(invalidDate.hasResults, false);
    assert.match(invalidDate.validationError ?? '', /valid From and To dates/i);

    const invertedRange = computeLiveCashFlowStatement(
      fixture.cashFlowRecords,
      fixture.properties,
      fixture.units,
      fixture.leases,
      fixture.vendorBills,
      fixture.vendors,
      fixture.bankTransactions,
      {
        propertyId: 'prop-sample',
        unitIds: [],
        dateRange: 'Custom',
        customFromDate: '11/30/2026',
        customToDate: '11/1/2026',
        interval: 'Month',
        basis: 'Cash',
      },
      { scenarioContext: LEGACY_NOVEMBER_EXERCISE_SCENARIO }
    );
    assert.equal(invertedRange.hasResults, false);
    assert.match(invertedRange.validationError ?? '', /on or before/i);
  });

  it('aggregates All properties across every property instead of aliasing prop-sample', () => {
    const seed = createSeedSnapshot();
    const cleanCtx = createCleanScenarioContext({
      scenarioId: 'multi-prop-cash-flow',
      controlledDate: '12/13/2026',
      openingBalanceDate: '10/31/2026',
      openingAccountBalances: [
        {
          propertyId: 'prop-sample',
          accountId: 'asset-bank-trust',
          accountName: 'Trust account',
          category: 'asset',
          amount: 5000,
        },
        {
          propertyId: 'prop-cedar-court',
          accountId: 'asset-bank-trust',
          accountName: 'Trust account',
          category: 'asset',
          amount: 3200,
        },
      ],
    });

    const cedarProp: Property = {
      id: 'prop-cedar-court',
      name: 'Cedar Court [TRAINING]',
      ownerName: 'Packet Test Owner [TRAINING]',
      address: '410 Cedar Ave',
      city: 'Boston',
      state: 'MA',
      postalCode: '02116',
      propertySubType: 'Multi-Family',
      operatingBankAccountId: 'bank-trust',
      isActive: true,
    };
    const cedarUnit: Unit = {
      id: 'unit-cc-101',
      propertyId: 'prop-cedar-court',
      label: '101',
      bedBath: '2 Bed, 1 Bath',
      marketRent: 1400,
      occupancyStatus: 'Occupied',
    };
    const properties: Property[] = [...seed.properties, cedarProp];
    const units: Unit[] = [...seed.units, cedarUnit];

    const cedarLease: Lease = {
      id: 'lease-cc-101',
      propertyId: 'prop-cedar-court',
      unitId: 'unit-cc-101',
      tenantIds: ['tenant-training-05'],
      displayName: 'Cedar Court [TRAINING] - 101 | Training Tenant',
      leaseType: 'Fixed',
      startDate: '11/1/2026',
      endDate: '10/31/2027',
      daysLeft: 320,
      rentAmount: 1400,
      status: 'Active',
      ledgerEntries: [
        makeCharge('cc-chg-1', '11/1/2026', 1400, 'November Cedar rent'),
        {
          id: 'cc-pay-1',
          type: 'payment',
          entryKind: 'payment',
          date: '11/3/2026',
          amount: -1400,
          paymentMethod: 'Check',
          receivedFrom: 'Training Tenant',
          memo: 'Cedar Nov payment',
          statusLabel: 'Check received',
          allocations: [{ accountId: 'rent-income', accountName: 'Rent Income', amount: 1400 }],
          chargeAllocations: [
            { chargeId: 'cc-chg-1', amount: 1400, accountId: 'rent-income', accountName: 'Rent Income' },
          ],
        },
      ],
    };

    const sampleLease: Lease = {
      ...seed.leases[0],
      ledgerEntries: [
        makeCharge('sp-chg-1', '11/1/2026', 1000, 'Sample Nov rent'),
        {
          id: 'sp-pay-1',
          type: 'payment',
          entryKind: 'payment',
          date: '11/4/2026',
          amount: -600,
          paymentMethod: 'EFT',
          receivedFrom: 'Alex Rivera',
          memo: 'Sample partial rent',
          statusLabel: 'Payment received',
          allocations: [{ accountId: 'rent-income', accountName: 'Rent Income', amount: 600 }],
          chargeAllocations: [
            { chargeId: 'sp-chg-1', amount: 600, accountId: 'rent-income', accountName: 'Rent Income' },
          ],
        },
      ],
    };

    const sampleRes = computeLiveCashFlowStatement(
      [],
      properties,
      units,
      [sampleLease, cedarLease],
      [],
      seed.vendors,
      [],
      {
        propertyId: 'prop-sample',
        unitIds: [],
        dateRange: 'Custom',
        customFromDate: '11/1/2026',
        customToDate: '11/30/2026',
        interval: 'Month',
        basis: 'Cash',
      },
      { scenarioContext: cleanCtx }
    );
    const cedarRes = computeLiveCashFlowStatement(
      [],
      properties,
      units,
      [sampleLease, cedarLease],
      [],
      seed.vendors,
      [],
      {
        propertyId: 'prop-cedar-court',
        unitIds: [],
        dateRange: 'Custom',
        customFromDate: '11/1/2026',
        customToDate: '11/30/2026',
        interval: 'Month',
        basis: 'Cash',
      },
      { scenarioContext: cleanCtx }
    );
    const allRes = computeLiveCashFlowStatement(
      [],
      properties,
      units,
      [sampleLease, cedarLease],
      [],
      seed.vendors,
      [],
      {
        propertyId: 'all',
        unitIds: [],
        dateRange: 'Custom',
        customFromDate: '11/1/2026',
        customToDate: '11/30/2026',
        interval: 'Month',
        basis: 'Cash',
      },
      { scenarioContext: cleanCtx }
    );

    assert.equal(sampleRes.cashPeriodStart, 5000);
    assert.equal(sampleRes.cashPeriodEnd, 5600);
    assert.equal(cedarRes.cashPeriodStart, 3200);
    assert.equal(cedarRes.cashPeriodEnd, 4600);
    assert.equal(allRes.propertyName, 'All properties');
    assert.equal(allRes.cashPeriodStart, 8200);
    assert.equal(allRes.netCashOperating, 2000);
    assert.equal(allRes.cashPeriodEnd, 10200);
    assert.notEqual(allRes.cashPeriodEnd, sampleRes.cashPeriodEnd);
  });

  it('reconciles consecutive periods seamlessly and separates Property Level vs single unit', () => {
    const fixture = buildNovemberCompletedFixture();

    const firstHalf = computeLiveCashFlowStatement(
      fixture.cashFlowRecords,
      fixture.properties,
      fixture.units,
      fixture.leases,
      fixture.vendorBills,
      fixture.vendors,
      fixture.bankTransactions,
      {
        propertyId: 'prop-sample',
        unitIds: [],
        dateRange: 'Custom',
        customFromDate: '11/1/2026',
        customToDate: '11/15/2026',
        interval: 'Month',
        basis: 'Cash',
      },
      { scenarioContext: LEGACY_NOVEMBER_EXERCISE_SCENARIO }
    );
    const secondHalf = computeLiveCashFlowStatement(
      fixture.cashFlowRecords,
      fixture.properties,
      fixture.units,
      fixture.leases,
      fixture.vendorBills,
      fixture.vendors,
      fixture.bankTransactions,
      {
        propertyId: 'prop-sample',
        unitIds: [],
        dateRange: 'Custom',
        customFromDate: '11/16/2026',
        customToDate: '11/30/2026',
        interval: 'Month',
        basis: 'Cash',
      },
      { scenarioContext: LEGACY_NOVEMBER_EXERCISE_SCENARIO }
    );
    const decPeriod = computeLiveCashFlowStatement(
      fixture.cashFlowRecords,
      fixture.properties,
      fixture.units,
      fixture.leases,
      fixture.vendorBills,
      fixture.vendors,
      fixture.bankTransactions,
      {
        propertyId: 'prop-sample',
        unitIds: [],
        dateRange: 'Custom',
        customFromDate: '12/1/2026',
        customToDate: '12/31/2026',
        interval: 'Month',
        basis: 'Cash',
      },
      { scenarioContext: LEGACY_NOVEMBER_EXERCISE_SCENARIO }
    );

    assert.equal(firstHalf.cashPeriodStart, 6650);
    assert.equal(secondHalf.cashPeriodStart, firstHalf.cashPeriodEnd);
    assert.equal(secondHalf.cashPeriodEnd, 8745.95);
    assert.equal(decPeriod.cashPeriodStart, secondHalf.cashPeriodEnd);

    const propLevelOnly = computeLiveCashFlowStatement(
      fixture.cashFlowRecords,
      fixture.properties,
      fixture.units,
      fixture.leases,
      fixture.vendorBills,
      fixture.vendors,
      fixture.bankTransactions,
      {
        propertyId: 'prop-sample',
        unitIds: ['property-level'],
        explicitUnitFilter: true,
        dateRange: 'Custom',
        customFromDate: '11/1/2026',
        customToDate: '11/30/2026',
        interval: 'Month',
        basis: 'Cash',
      },
      { scenarioContext: LEGACY_NOVEMBER_EXERCISE_SCENARIO }
    );
    assert.equal(propLevelOnly.operatingCashReceipts, 0);
    assert.equal(propLevelOnly.operatingCashDisbursements, 854.05);

    const trainingUnitOnly = computeLiveCashFlowStatement(
      fixture.cashFlowRecords,
      fixture.properties,
      fixture.units,
      fixture.leases,
      fixture.vendorBills,
      fixture.vendors,
      fixture.bankTransactions,
      {
        propertyId: 'prop-sample',
        unitIds: ['unit-training-05'],
        explicitUnitFilter: true,
        dateRange: 'Custom',
        customFromDate: '11/1/2026',
        customToDate: '11/30/2026',
        interval: 'Month',
        basis: 'Cash',
      },
      { scenarioContext: LEGACY_NOVEMBER_EXERCISE_SCENARIO }
    );
    assert.equal(trainingUnitOnly.operatingCashReceipts, 750);
    assert.equal(trainingUnitOnly.operatingCashDisbursements, 0);
    assert.equal(trainingUnitOnly.netCashOperating, 750);
  });

  it('reconciles Accrual Net Income to Operating Cash Flow without substituting Accrual Net Income for cash movement', () => {
    const fixture = buildNovemberCompletedFixture();

    const accrualCf = computeLiveCashFlowStatement(
      fixture.cashFlowRecords,
      fixture.properties,
      fixture.units,
      fixture.leases,
      fixture.vendorBills,
      fixture.vendors,
      fixture.bankTransactions,
      {
        propertyId: 'prop-sample',
        unitIds: [],
        dateRange: 'Custom',
        customFromDate: '11/1/2026',
        customToDate: '11/30/2026',
        interval: 'Month',
        basis: 'Accrual',
      },
      { scenarioContext: LEGACY_NOVEMBER_EXERCISE_SCENARIO }
    );

    assert.equal(accrualCf.netIncome, 3265);
    assert.equal(accrualCf.netCashOperating, 2095.95);
    assert.equal(accrualCf.cashPeriodStart, 6650);
    assert.equal(accrualCf.cashPeriodEnd, 8745.95);

    const adjSum = Math.round(
      accrualCf.operatingAdjustments.reduce((s, a) => s + a.amount, 0) * 100
    ) / 100;
    assert.equal(Math.round((accrualCf.netIncome + adjSum) * 100) / 100, accrualCf.netCashOperating);

    const arAdj = accrualCf.operatingAdjustments.find((a) => a.id === 'adj-ar');
    const apAdj = accrualCf.operatingAdjustments.find((a) => a.id === 'adj-ap');
    assert.ok(arAdj && arAdj.amount === -540, `Expected AR adj -540, got ${arAdj?.amount}`);
    assert.ok(apAdj && apAdj.amount === -629.05, `Expected AP adj -629.05, got ${apAdj?.amount}`);
  });

  it('handles Undeposited Funds -> Bank Deposit with zero duplicate income, ignores unpaid bills, and separates Financing activity', () => {
    const seed = createSeedSnapshot();
    const cleanCtx = createCleanScenarioContext({
      scenarioId: 'cash-flow-mechanics',
      controlledDate: '11/30/2026',
      openingBalanceDate: '10/31/2026',
      openingAccountBalances: [
        {
          propertyId: 'prop-sample',
          accountId: 'asset-bank-trust',
          accountName: 'Trust account',
          category: 'asset',
          amount: 1000,
        },
      ],
    });

    const leaseWithReceipt: Lease = {
      ...seed.leases[0],
      ledgerEntries: [
        makeCharge('chg-1', '11/1/2026', 1500, 'Rent'),
        {
          id: 'pay-1',
          type: 'payment',
          entryKind: 'payment',
          date: '11/5/2026',
          amount: -1500,
          paymentMethod: 'Check',
          receivedFrom: 'Alex Rivera',
          memo: 'Full rent check',
          statusLabel: 'Check received',
          allocations: [{ accountId: 'rent-income', accountName: 'Rent Income', amount: 1500 }],
          chargeAllocations: [
            { chargeId: 'chg-1', amount: 1500, accountId: 'rent-income', accountName: 'Rent Income' },
          ],
          depositId: null,
        },
      ],
    };

    const unpaidBill: VendorBill = {
      id: 'bill-unpaid-only',
      vendorId: 'vendor-sample',
      date: '11/10/2026',
      dueDate: '11/25/2026',
      referenceNumber: 'UNP-1',
      memo: 'Unpaid roofing bill',
      status: 'Overdue',
      applyMarkups: false,
      hasAlert: false,
      totalAmount: 450,
      lineItems: [
        {
          id: 'li-u1',
          propertyId: 'prop-sample',
          unitId: 'property-level',
          accountId: 'repairs',
          description: 'Roof inspection',
          amount: 450,
        },
      ],
      payments: [],
    };

    const financingTxs: BankTransaction[] = [
      {
        id: 'btx-contrib',
        bankAccountId: 'bank-trust',
        date: '11/12/2026',
        num: 'CONT',
        paidBy: 'Owner',
        paidTo: '',
        memo: 'Owner reserve contribution',
        depositAmount: 2000,
        propertyId: 'prop-sample',
        offsetAccount: 'Owner Contribution',
        cleared: false,
      },
      {
        id: 'btx-dist',
        bankAccountId: 'bank-trust',
        date: '11/18/2026',
        num: 'DIST',
        paidBy: '',
        paidTo: 'Owner',
        memo: 'Owner draw',
        paymentAmount: 500,
        propertyId: 'prop-sample',
        offsetAccount: 'Owner Distribution',
        cleared: false,
      },
    ];

    const beforeDeposit = computeLiveCashFlowStatement(
      [],
      seed.properties,
      seed.units,
      [leaseWithReceipt],
      [unpaidBill],
      seed.vendors,
      financingTxs,
      {
        propertyId: 'prop-sample',
        unitIds: [],
        dateRange: 'Custom',
        customFromDate: '11/1/2026',
        customToDate: '11/30/2026',
        interval: 'Month',
        basis: 'Cash',
      },
      { scenarioContext: cleanCtx }
    );

    assert.equal(beforeDeposit.cashPeriodStart, 1000);
    assert.equal(beforeDeposit.netIncome, 1500);
    assert.equal(beforeDeposit.netCashOperating, 1500);
    assert.equal(beforeDeposit.netCashFinancing, 1500);
    assert.equal(beforeDeposit.netIncreaseInCash, 3000);
    assert.equal(beforeDeposit.cashPeriodEnd, 4000);
    assert.equal(beforeDeposit.undepositedFundsEnding, 1500);
    assert.equal(beforeDeposit.bankCashEnding, 2500);

    const depositRecord: BankDeposit = {
      id: 'dep-1',
      bankAccountId: 'bank-trust',
      date: '11/15/2026',
      memo: 'Deposit rent check',
      totalAmount: 1500,
      paymentTransactionIds: ['pay-1'],
    };
    const depositBankTx: BankTransaction = {
      id: 'btx-dep-1',
      bankAccountId: 'bank-trust',
      date: '11/15/2026',
      num: 'DEP',
      paidBy: 'Alex Rivera',
      paidTo: '',
      memo: 'Deposit rent check',
      depositAmount: 1500,
      propertyId: 'prop-sample',
      linkedDepositId: 'dep-1',
      cleared: false,
    };

    const afterDeposit = computeLiveCashFlowStatement(
      [],
      seed.properties,
      seed.units,
      [leaseWithReceipt],
      [unpaidBill],
      seed.vendors,
      [...financingTxs, depositBankTx],
      {
        propertyId: 'prop-sample',
        unitIds: [],
        dateRange: 'Custom',
        customFromDate: '11/1/2026',
        customToDate: '11/30/2026',
        interval: 'Month',
        basis: 'Cash',
      },
      {
        bankAccounts: seed.bankAccounts,
        bankDeposits: [depositRecord],
        scenarioContext: cleanCtx,
      }
    );

    assert.equal(afterDeposit.netIncome, 1500);
    assert.equal(afterDeposit.netCashOperating, 1500);
    assert.equal(afterDeposit.netCashFinancing, 1500);
    assert.equal(afterDeposit.cashPeriodEnd, 4000);
    assert.equal(afterDeposit.undepositedFundsEnding, 0);
    assert.equal(afterDeposit.bankCashEnding, 4000);
  });
});

describe('Phase 7.1 — Scenario Accounting Isolation', () => {
  it('runs two independent clean scenarios on prop-sample with zero legacy baseline contamination', () => {
    const seed = createSeedSnapshot();
    const emptyLease: Lease = {
      ...seed.leases[0],
      ledgerEntries: [
        makeCharge('sc-chg-1', '11/1/2026', 2000, 'Scenario rent'),
        {
          id: 'sc-pay-1',
          type: 'payment',
          entryKind: 'payment',
          date: '11/2/2026',
          amount: -2000,
          paymentMethod: 'EFT',
          receivedFrom: 'Tenant A',
          memo: 'Scenario rent paid',
          statusLabel: 'Payment received',
          allocations: [{ accountId: 'rent-income', accountName: 'Rent Income', amount: 2000 }],
          chargeAllocations: [
            { chargeId: 'sc-chg-1', amount: 2000, accountId: 'rent-income', accountName: 'Rent Income' },
          ],
        },
      ],
    };

    const scenarioA = createCleanScenarioContext({
      scenarioId: 'scenario-a-clean',
      controlledDate: '11/30/2026',
      openingBalanceDate: '10/31/2026',
      openingAccountBalances: [
        {
          propertyId: 'prop-sample',
          accountId: 'asset-bank-trust',
          accountName: 'Trust account',
          category: 'asset',
          amount: 12500,
        },
        {
          propertyId: 'prop-sample',
          accountId: 'liab-sec-dep',
          accountName: 'Security Deposit Liability',
          category: 'liability',
          amount: 1800,
        },
      ],
      propertyReserves: { 'prop-sample': 750 },
    });

    const scenarioB = createCleanScenarioContext({
      scenarioId: 'scenario-b-clean',
      controlledDate: '11/30/2026',
      openingBalanceDate: '10/31/2026',
      openingAccountBalances: [
        {
          propertyId: 'prop-sample',
          accountId: 'asset-bank-trust',
          accountName: 'Trust account',
          category: 'asset',
          amount: 3000,
        },
      ],
      propertyReserves: { 'prop-sample': 0 },
    });

    const pnlA = computeIncomeStatementDetailed(
      seed.properties,
      seed.units,
      [emptyLease],
      [],
      seed.vendors,
      [],
      { propertyId: 'prop-sample', fromDate: '11/1/2026', toDate: '11/30/2026', basis: 'Cash' },
      { scenarioContext: scenarioA }
    );
    const cfA = computeLiveCashFlowStatement(
      [],
      seed.properties,
      seed.units,
      [emptyLease],
      [],
      seed.vendors,
      [],
      {
        propertyId: 'prop-sample',
        unitIds: [],
        dateRange: 'Custom',
        customFromDate: '11/1/2026',
        customToDate: '11/30/2026',
        interval: 'Month',
        basis: 'Cash',
      },
      { scenarioContext: scenarioA }
    );
    const bsA = computeBalanceSheet(
      seed.properties,
      seed.units,
      [emptyLease],
      [],
      seed.vendors,
      [],
      { propertyId: 'prop-sample', asOfDate: '11/30/2026', basis: 'Accrual' },
      { scenarioContext: scenarioA }
    );
    const ownerA = computeRentalOwnerStatement(
      seed.properties,
      seed.units,
      [emptyLease],
      [],
      seed.vendors,
      [],
      {
        propertyId: 'prop-sample',
        fromDate: '11/1/2026',
        toDate: '11/30/2026',
        basis: 'Cash',
      },
      { scenarioContext: scenarioA }
    );

    const cfB = computeLiveCashFlowStatement(
      [],
      seed.properties,
      seed.units,
      [emptyLease],
      [],
      seed.vendors,
      [],
      {
        propertyId: 'prop-sample',
        unitIds: [],
        dateRange: 'Custom',
        customFromDate: '11/1/2026',
        customToDate: '11/30/2026',
        interval: 'Month',
        basis: 'Cash',
      },
      { scenarioContext: scenarioB }
    );
    const bsB = computeBalanceSheet(
      seed.properties,
      seed.units,
      [emptyLease],
      [],
      seed.vendors,
      [],
      { propertyId: 'prop-sample', asOfDate: '11/30/2026', basis: 'Accrual' },
      { scenarioContext: scenarioB }
    );
    const ownerB = computeRentalOwnerStatement(
      seed.properties,
      seed.units,
      [emptyLease],
      [],
      seed.vendors,
      [],
      {
        propertyId: 'prop-sample',
        fromDate: '11/1/2026',
        toDate: '11/30/2026',
        basis: 'Cash',
      },
      { scenarioContext: scenarioB }
    );

    assert.equal(pnlA.totalIncome, 2000);
    assert.equal(pnlA.totalExpense, 0);
    assert.equal(cfA.cashPeriodStart, 12500);
    assert.equal(cfA.cashPeriodEnd, 14500);
    assert.equal(bsA.isBalanced, true);
    assert.equal(bsA.outOfBalanceAmount, 0);
    assert.equal(bsA.totalAssets, 14500);
    assert.equal(bsA.totalLiabilities, 1800);
    assert.equal(ownerA.beginningCash, 12500);
    assert.equal(ownerA.endingCash, 14500);
    assert.equal(ownerA.securityDepositsHeld, 1800);
    assert.equal(ownerA.propertyReserve, 750);
    assert.equal(ownerA.availableForPayment, 14500 - 1800 - 750);

    assert.equal(cfB.cashPeriodStart, 3000);
    assert.equal(cfB.cashPeriodEnd, 5000);
    assert.equal(bsB.isBalanced, true);
    assert.equal(bsB.totalAssets, 5000);
    assert.equal(bsB.totalLiabilities, 0);
    assert.equal(ownerB.beginningCash, 3000);
    assert.equal(ownerB.securityDepositsHeld, 0);
    assert.equal(ownerB.propertyReserve, 0);
    assert.equal(ownerB.availableForPayment, 5000);

    const journalA = buildDoubleEntryJournal({
      properties: seed.properties,
      leases: [emptyLease],
      vendorBills: [],
      vendors: seed.vendors,
      bankAccounts: seed.bankAccounts,
      bankTransactions: [],
      bankDeposits: [],
      scenarioContext: scenarioA,
    });
    assert.deepEqual(validateJournalEntries(journalA), []);
  });
});

describe('Phase 7.1 — Historical Receivable Allocation Corrections (All 7 Cases)', () => {
  function makeTestLease(ledgerEntries: LedgerEntry[]): Lease {
    return {
      id: 'lease-ar-test',
      propertyId: 'prop-sample',
      unitId: 'unit-training-05',
      tenantIds: ['tenant-1'],
      displayName: 'Sample property - TRAINING-05 | Test Tenant',
      leaseType: 'Fixed',
      startDate: '11/1/2026',
      endDate: '10/31/2027',
      daysLeft: 320,
      rentAmount: 1200,
      status: 'Active',
      ledgerEntries,
    };
  }

  it('Case 1: prevents November receipt from allocating to a future December charge (FIFO & explicit)', () => {
    const lease = makeTestLease([
      makeCharge('chg-nov', '11/1/2026', 1000, 'November rent'),
      makeCharge('chg-dec', '12/1/2026', 1000, 'December rent'),
    ]);

    const explicitFuture = validateAndBuildTenantPayment([lease], {
      leaseId: lease.id,
      date: '11/15/2026',
      amount: 500,
      paymentMethod: 'Check',
      chargeAllocations: [{ chargeId: 'chg-dec', amount: 500 }],
    });
    assert.equal(explicitFuture.ok, false);
    if (!explicitFuture.ok) {
      assert.match(explicitFuture.error, /Future charge allocation blocked/i);
    }

    const fifoRes = validateAndBuildTenantPayment([lease], {
      leaseId: lease.id,
      date: '11/15/2026',
      amount: 1300,
      paymentMethod: 'Check',
    });
    assert.equal(fifoRes.ok, true);
    if (fifoRes.ok) {
      assert.equal(fifoRes.chargeAllocations.length, 1);
      assert.equal(fifoRes.chargeAllocations[0].chargeId, 'chg-nov');
      assert.equal(fifoRes.chargeAllocations[0].amount, 1000);
      assert.equal(fifoRes.unappliedAmount, 300);

      const decSummary = computeLeaseChargeBalances(
        [...lease.ledgerEntries, fifoRes.transaction],
        '12/15/2026'
      );
      const decCharge = decSummary.charges.find((c) => c.chargeId === 'chg-dec');
      assert.equal(decCharge?.remainingBalance, 1000);
      assert.equal(decSummary.grossOpenReceivables, 1000);
      assert.equal(decSummary.unappliedCashPayments, 300);
      assert.equal(decSummary.netBalance, 700);
    }
  });

  it('Case 2: rejects backdated receipt that conflicts with an existing later payment while allowing non-conflicting backdated receipts', () => {
    const lease = makeTestLease([
      makeCharge('chg-nov', '11/1/2026', 1000, 'November rent'),
      {
        id: 'pay-later',
        type: 'payment',
        entryKind: 'payment',
        date: '11/20/2026',
        amount: -800,
        paymentMethod: 'Check',
        receivedFrom: 'Test Tenant',
        memo: 'Payment on Nov 20',
        statusLabel: 'Check received',
        allocations: [{ accountId: 'rent-income', accountName: 'Rent Income', amount: 800 }],
        chargeAllocations: [
          { chargeId: 'chg-nov', amount: 800, accountId: 'rent-income', accountName: 'Rent Income' },
        ],
      },
    ]);

    const conflicting = validateAndBuildTenantPayment([lease], {
      leaseId: lease.id,
      date: '11/10/2026',
      amount: 400,
      paymentMethod: 'Check',
      chargeAllocations: [{ chargeId: 'chg-nov', amount: 400 }],
    });
    assert.equal(conflicting.ok, false);
    if (!conflicting.ok) {
      assert.match(conflicting.error, /Backdated payment conflict/i);
    }

    const nonConflicting = validateAndBuildTenantPayment([lease], {
      leaseId: lease.id,
      date: '11/10/2026',
      amount: 200,
      paymentMethod: 'Check',
      chargeAllocations: [{ chargeId: 'chg-nov', amount: 200 }],
    });
    assert.equal(nonConflicting.ok, true);
  });

  it('Case 3: preserves explicit unapplied prepayment (chargeAllocations: []) without auto-sweeping FIFO', () => {
    const lease = makeTestLease([
      makeCharge('chg-nov', '11/1/2026', 1200, 'November rent'),
    ]);

    const prepay = validateAndBuildTenantPayment([lease], {
      leaseId: lease.id,
      date: '11/5/2026',
      amount: 500,
      paymentMethod: 'Check',
      memo: 'Explicit unapplied prepayment',
      chargeAllocations: [],
    });
    assert.equal(prepay.ok, true);
    if (prepay.ok) {
      assert.equal(prepay.chargeAllocations.length, 0);
      assert.equal(prepay.unappliedAmount, 500);

      const summary = computeLeaseChargeBalances(
        [...lease.ledgerEntries, prepay.transaction],
        '11/30/2026'
      );
      assert.equal(summary.grossOpenReceivables, 1200);
      assert.equal(summary.unappliedCashPayments, 500);
      assert.equal(summary.unappliedNonCashCredits, 0);
      assert.equal(summary.netBalance, 700);
      assert.equal(summary.charges[0].status, 'Unpaid');
    }
  });

  it('Case 4: tracks multiple partially paid charges accurately across historical cutoffs', () => {
    const lease = makeTestLease([
      makeCharge('chg-1', '11/1/2026', 1000, 'Rent'),
      makeCharge('chg-2', '11/3/2026', 200, 'Parking', 'parking-income', 'Parking Income'),
      {
        id: 'pay-split',
        type: 'payment',
        entryKind: 'payment',
        date: '11/10/2026',
        amount: -650,
        paymentMethod: 'EFT',
        receivedFrom: 'Test Tenant',
        memo: 'Split partial payment',
        statusLabel: 'Payment received',
        allocations: [
          { accountId: 'rent-income', accountName: 'Rent Income', amount: 550 },
          { accountId: 'parking-income', accountName: 'Parking Income', amount: 100 },
        ],
        chargeAllocations: [
          { chargeId: 'chg-1', amount: 550, accountId: 'rent-income', accountName: 'Rent Income' },
          { chargeId: 'chg-2', amount: 100, accountId: 'parking-income', accountName: 'Parking Income' },
        ],
      },
    ]);

    const beforePay = computeLeaseChargeBalances(lease.ledgerEntries, '11/5/2026');
    assert.equal(beforePay.grossOpenReceivables, 1200);
    assert.equal(beforePay.charges.every((c) => c.status === 'Unpaid'), true);

    const afterPay = computeLeaseChargeBalances(lease.ledgerEntries, '11/15/2026');
    assert.equal(afterPay.grossOpenReceivables, 550);
    assert.equal(afterPay.charges[0].remainingBalance, 450);
    assert.equal(afterPay.charges[0].status, 'Partially paid');
    assert.equal(afterPay.charges[1].remainingBalance, 100);
    assert.equal(afterPay.charges[1].status, 'Partially paid');
  });

  it('Case 5: handles non-cash credits separately from cash payments, Cash-basis P&L, Undeposited Funds, and Cash Flow', () => {
    const seed = createSeedSnapshot();
    const cleanCtx = createCleanScenarioContext({
      scenarioId: 'non-cash-credit-check',
      controlledDate: '11/30/2026',
      openingBalanceDate: '10/31/2026',
      openingAccountBalances: [
        {
          propertyId: 'prop-sample',
          accountId: 'asset-bank-trust',
          accountName: 'Trust account',
          category: 'asset',
          amount: 1000,
        },
      ],
    });

    const baseLease = makeTestLease([
      makeCharge('chg-rent', '11/1/2026', 1000, 'Rent'),
    ]);

    const creditRes = validateAndBuildTenantPayment([baseLease], {
      leaseId: baseLease.id,
      date: '11/8/2026',
      amount: 250,
      paymentMethod: 'Check',
      entryKind: 'credit',
      memo: 'One-time courtesy rent concession',
      chargeAllocations: [{ chargeId: 'chg-rent', amount: 250 }],
    });
    assert.equal(creditRes.ok, true);
    if (!creditRes.ok) return;

    const unappliedCreditRes = validateAndBuildTenantPayment(
      [{ ...baseLease, ledgerEntries: [...baseLease.ledgerEntries, creditRes.transaction] }],
      {
        leaseId: baseLease.id,
        date: '11/9/2026',
        amount: 100,
        paymentMethod: 'Check',
        entryKind: 'credit',
        memo: 'Unapplied non-cash credit',
        chargeAllocations: [],
      }
    );
    assert.equal(unappliedCreditRes.ok, true);
    if (!unappliedCreditRes.ok) return;

    const leaseWithCredits: Lease = {
      ...baseLease,
      ledgerEntries: [
        ...baseLease.ledgerEntries,
        creditRes.transaction,
        unappliedCreditRes.transaction,
      ],
    };

    const ar = computeLeaseChargeBalances(leaseWithCredits.ledgerEntries, '11/30/2026');
    assert.equal(ar.totalPayments, 0);
    assert.equal(ar.totalCredits, 350);
    assert.equal(ar.grossOpenReceivables, 750);
    assert.equal(ar.unappliedCashPayments, 0);
    assert.equal(ar.unappliedNonCashCredits, 100);
    assert.equal(ar.netBalance, 650);

    const cashPnl = computeIncomeStatementDetailed(
      seed.properties,
      seed.units,
      [leaseWithCredits],
      [],
      seed.vendors,
      [],
      { propertyId: 'prop-sample', fromDate: '11/1/2026', toDate: '11/30/2026', basis: 'Cash' },
      { scenarioContext: cleanCtx }
    );
    assert.equal(cashPnl.totalIncome, 0);
    assert.equal(cashPnl.netIncome, 0);

    const accrualPnl = computeIncomeStatementDetailed(
      seed.properties,
      seed.units,
      [leaseWithCredits],
      [],
      seed.vendors,
      [],
      { propertyId: 'prop-sample', fromDate: '11/1/2026', toDate: '11/30/2026', basis: 'Accrual' },
      { scenarioContext: cleanCtx }
    );
    assert.equal(accrualPnl.netIncome, 650);

    const cf = computeLiveCashFlowStatement(
      [],
      seed.properties,
      seed.units,
      [leaseWithCredits],
      [],
      seed.vendors,
      [],
      {
        propertyId: 'prop-sample',
        unitIds: [],
        dateRange: 'Custom',
        customFromDate: '11/1/2026',
        customToDate: '11/30/2026',
        interval: 'Month',
        basis: 'Accrual',
      },
      { scenarioContext: cleanCtx }
    );
    assert.equal(cf.netCashOperating, 0);
    assert.equal(cf.undepositedFundsEnding, 0);
    assert.equal(cf.cashPeriodEnd, 1000);

    const bs = computeBalanceSheet(
      seed.properties,
      seed.units,
      [leaseWithCredits],
      [],
      seed.vendors,
      [],
      { propertyId: 'prop-sample', asOfDate: '11/30/2026', basis: 'Accrual' },
      { scenarioContext: cleanCtx }
    );
    assert.equal(bs.isBalanced, true);
    assert.equal(bs.outOfBalanceAmount, 0);
  });

  it('Case 6: rejects invalid historical cutoff dates instead of falling back to unrestricted', () => {
    const fixture = buildNovemberCompletedFixture();
    const lease = fixture.leases.find((l) => l.id === 'lease-training-05')!;

    for (const badDate of ['2/30/2026', '13/45/2026', 'not-a-date']) {
      const ar = computeLeaseChargeBalances(lease.ledgerEntries, badDate);
      assert.equal(ar.invalidCutoff, true);
      assert.equal(ar.totalCharges, 0);
      assert.equal(ar.netBalance, 0);

      const unpaid = computeUnpaidBillsAsOf(
        fixture.vendorBills,
        fixture.vendors,
        fixture.properties,
        fixture.propertyGroups,
        { propertySelection: 'all', vendorIds: [], asOfDate: badDate }
      );
      assert.equal(unpaid.rows.length, 0);
      assert.equal(unpaid.grandTotal.total, 0);

      const delinq = computeDelinquentTenants(
        fixture.leases,
        fixture.units,
        fixture.tenants,
        fixture.properties,
        {
          propertyId: 'all',
          unitIds: [],
          tenantStatuses: ['Active'],
          asOfDate: badDate,
        }
      );
      assert.equal(delinq.rows.length, 0);
      assert.equal(delinq.propertyTotals.total, 0);

      const bs = computeBalanceSheet(
        fixture.properties,
        fixture.units,
        fixture.leases,
        fixture.vendorBills,
        fixture.vendors,
        fixture.bankTransactions,
        { propertyId: 'prop-sample', asOfDate: badDate, basis: 'Accrual' },
        { scenarioContext: LEGACY_NOVEMBER_EXERCISE_SCENARIO }
      );
      assert.equal(bs.totalAssets, 0);
      assert.equal(bs.totalLiabilities, 0);
      assert.equal(bs.totalEquity, 0);
    }
  });

  it('Case 7: prevents duplicate payments via idempotencyKey and preventExactDuplicate', () => {
    const lease = makeTestLease([
      makeCharge('chg-nov', '11/1/2026', 1200, 'November rent'),
    ]);

    const first = validateAndBuildTenantPayment([lease], {
      leaseId: lease.id,
      date: '11/5/2026',
      amount: 600,
      paymentMethod: 'Check',
      checkNumber: '5510',
      memo: 'Nov rent payment',
      idempotencyKey: 'idem-nov-5510',
    });
    assert.equal(first.ok, true);
    if (!first.ok) return;

    const updatedLease: Lease = {
      ...lease,
      ledgerEntries: [...lease.ledgerEntries, first.transaction],
    };

    const dupByKey = validateAndBuildTenantPayment([updatedLease], {
      leaseId: lease.id,
      date: '11/5/2026',
      amount: 600,
      paymentMethod: 'Check',
      checkNumber: '5510',
      memo: 'Nov rent payment',
      idempotencyKey: 'idem-nov-5510',
    });
    assert.equal(dupByKey.ok, false);
    if (!dupByKey.ok) {
      assert.match(dupByKey.error, /Duplicate payment blocked/i);
    }

    const dupExact = validateAndBuildTenantPayment([updatedLease], {
      leaseId: lease.id,
      date: '11/5/2026',
      amount: 600,
      paymentMethod: 'Check',
      checkNumber: '5510',
      memo: 'Nov rent payment',
      preventExactDuplicate: true,
    });
    assert.equal(dupExact.ok, false);
    if (!dupExact.ok) {
      assert.match(dupExact.error, /Duplicate payment blocked/i);
    }
  });
});

describe('Phase 7.1 — Report Export Content & Independent PDF/CSV Parser Verification', () => {
  it('wraps long fields without truncation in Portrait and Landscape PDFs and matches CSV content', async () => {
    const longProperty = 'Cedar Court Residential Complex North Wing [TRAINING]';
    const longRef = 'INV-2026-LONG-REF-9988776655';
    const longVendor = 'Northstar Mechanical Plumbing & Heating Specialists LLC';
    const longDesc = 'Emergency boiler circulation pump replacement and pressure test';
    const frozenMessage = 'Month-end close verified on 11/30/2026 for owner review packet';

    const spec = {
      fileBaseName: 'unpaid-bills-verification',
      reportName: 'Unpaid bills by property',
      companyHeader: 'Harborview Property Management Sandbox',
      generatedAt: '2026-11-30 16:45',
      filters: [
        { label: 'Properties', value: longProperty },
        { label: 'As Of', value: '11/30/2026' },
      ],
      reportMessage: frozenMessage,
      headers: [
        'Property',
        'Date',
        'Vendor',
        'Reference No',
        'Description',
        'Due Date',
        'Total',
        'Current',
        '1-30 Days',
        '31-60 Days',
        'Over 60 Days',
      ],
      rows: [
        [
          longProperty,
          '11/12/2026',
          longVendor,
          longRef,
          longDesc,
          '11/27/2026',
          '1,425.75',
          '0.00',
          '1,425.75',
          '0.00',
          '0.00',
        ],
      ],
      totalsRows: [
        ['Total', '', '', '', '', '', '1,425.75', '0.00', '1,425.75', '0.00', '0.00'],
      ],
    };

    const landscapeBytes = await buildFinancialReportPdfBytes({ ...spec, orientation: 'landscape' });
    const parsedLandscape = await parseFinancialReportPdfBytes(landscapeBytes);
    assert.equal(parsedLandscape.orientation, 'landscape');
    assert.equal(parsedLandscape.pageWidth, 792);
    assert.equal(parsedLandscape.pageHeight, 612);
    assert.equal(parsedLandscape.title, 'Unpaid bills by property');
    assert.ok(parsedLandscape.pageCount >= 1);
    assert.ok(!parsedLandscape.fullText.includes('...'), 'PDF must never truncate cells with ellipsis');

    const compactNoSpaces = parsedLandscape.fullText.replace(/\s+/g, '');
    assert.ok(compactNoSpaces.includes(longRef.replace(/\s+/g, '')));
    assert.ok(compactNoSpaces.includes(longProperty.replace(/\s+/g, '')));
    assert.ok(compactNoSpaces.includes(longVendor.replace(/\s+/g, '')));
    assert.ok(compactNoSpaces.includes('1,425.75'));
    assert.ok(parsedLandscape.compactText.includes('11/30/2026'));
    assert.ok(parsedLandscape.compactText.includes('Month-end close verified'));

    const portraitBytes = await buildFinancialReportPdfBytes({ ...spec, orientation: 'portrait' });
    const parsedPortrait = await parseFinancialReportPdfBytes(portraitBytes);
    assert.equal(parsedPortrait.orientation, 'portrait');
    assert.equal(parsedPortrait.pageWidth, 612);
    assert.equal(parsedPortrait.pageHeight, 792);
    assert.ok(!parsedPortrait.fullText.includes('...'));
    const portraitNoSpaces = parsedPortrait.fullText.replace(/\s+/g, '');
    assert.ok(portraitNoSpaces.includes(longRef.replace(/\s+/g, '')));
    assert.ok(portraitNoSpaces.includes(longProperty.replace(/\s+/g, '')));
    assert.ok(portraitNoSpaces.includes('1,425.75'));

    const csv = buildFinancialReportCsv(spec);
    const parsedCsv = parseCsvContent(csv);
    assert.equal(parsedCsv[0][0], 'Report');
    assert.equal(parsedCsv[0][1], 'Unpaid bills by property');
    assert.ok(parsedCsv.some((r) => r[0] === 'As Of' && r[1] === '11/30/2026'));
    assert.ok(parsedCsv.some((r) => r[0] === 'Report Message' && r[1] === frozenMessage));
    assert.ok(
      parsedCsv.some((r) => r.includes(longRef) && r.includes(longProperty) && r.includes('1,425.75'))
    );
  });
});
