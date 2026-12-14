import type {
  BankAccount,
  BankDeposit,
  BankTransaction,
  BatchedReportItem,
  CashFlowPeriodRecord,
  Lease,
  Property,
  PropertyGroup,
  ReconciliationRecord,
  RentalOwner,
  SharedOwnerFile,
  Unit,
  Vendor,
  VendorBill,
} from '../types/domain';
import { getExpenseAccountName } from './accounting';
import {
  getBillPayments,
  getBillRemainingBalance,
  isAuthoritativePostingBill,
} from './billPayments';
import {
  buildDoubleEntryJournal,
  computeBalanceSheetFromJournalEntries,
  type JournalValidationIssue,
} from './doubleEntryLedger';
import { parseUsDate } from './ledger';
import {
  computeCashFlowStatement,
  resolveDateRange,
  type CashFlowDateRangeOption,
  type CashFlowIntervalOption,
  type CashFlowReportResult,
  type UnpaidBillReportRow,
  type UnpaidBillsSummaryRow,
  type UnpaidBillsReportResult,
} from './reportComputations';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function isDateInRange(dateStr: string, fromDate: string, toDate: string): boolean {
  const ts = parseUsDate(dateStr);
  const fromTs = parseUsDate(fromDate);
  const toTs = parseUsDate(toDate);
  if (!ts) return false;
  if (fromTs && ts < fromTs) return false;
  if (toTs && ts > toTs) return false;
  return true;
}

export function isDateOnOrBefore(dateStr: string, asOfDate: string): boolean {
  const ts = parseUsDate(dateStr);
  const cutoff = parseUsDate(asOfDate);
  if (!ts || !cutoff) return false;
  return ts <= cutoff;
}

/**
 * Sample property seeded pre-training November 2026 baseline activity matching the verified
 * Buildium trial screenshots (Lesson 7 / Lesson 8).
 * Live training transactions (TRAINING-05 lease entries and vendorBills) are ALWAYS computed
 * dynamically from the Zustand store and layered on top — never hardcoded.
 */
interface BaselineJournalRow {
  id: string;
  propertyId: string;
  unitId: string;
  unitLabel: string;
  date: string;
  basis: 'Cash' | 'Accrual' | 'Both';
  section: 'income' | 'expense';
  accountId: string;
  accountName: string;
  memo: string;
  payerOrPayee: string;
  amount: number;
}

const SAMPLE_PROPERTY_BASELINE_NOV_2026: BaselineJournalRow[] = [
  // Cash-basis seeded rent receipts ($2,200.00)
  {
    id: 'base-cash-rent-a',
    propertyId: 'prop-sample',
    unitId: 'unit-a',
    unitLabel: 'A',
    date: '11/1/2026',
    basis: 'Cash',
    section: 'income',
    accountId: 'rent-income',
    accountName: 'Rent Income',
    memo: 'November rent payment - Unit A',
    payerOrPayee: 'Sample lease A',
    amount: 1100,
  },
  {
    id: 'base-cash-rent-b',
    propertyId: 'prop-sample',
    unitId: 'unit-b',
    unitLabel: 'B',
    date: '11/5/2026',
    basis: 'Cash',
    section: 'income',
    accountId: 'rent-income',
    accountName: 'Rent Income',
    memo: 'November rent payment - Unit B',
    payerOrPayee: 'Sample lease B',
    amount: 1100,
  },
  // Cash-basis seeded expenses ($704.05 total; $604.05 Repairs)
  {
    id: 'base-cash-exp-legal',
    propertyId: 'prop-sample',
    unitId: 'property-level',
    unitLabel: 'Property Level',
    date: '11/14/2026',
    basis: 'Cash',
    section: 'expense',
    accountId: 'legal',
    accountName: 'Legal and Other Professional Fees',
    memo: 'Seeded November legal retainer',
    payerOrPayee: 'Sample vendor',
    amount: 75,
  },
  {
    id: 'base-cash-exp-repairs-1',
    propertyId: 'prop-sample',
    unitId: 'property-level',
    unitLabel: 'Property Level',
    date: '11/14/2026',
    basis: 'Cash',
    section: 'expense',
    accountId: 'repairs',
    accountName: 'Repairs',
    memo: 'Seeded prior-bill repair disbursement #1',
    payerOrPayee: 'Sample vendor',
    amount: 304.05,
  },
  {
    id: 'base-cash-exp-repairs-2',
    propertyId: 'prop-sample',
    unitId: 'property-level',
    unitLabel: 'Property Level',
    date: '11/14/2026',
    basis: 'Cash',
    section: 'expense',
    accountId: 'repairs',
    accountName: 'Repairs',
    memo: 'Seeded prior-bill repair disbursement #2',
    payerOrPayee: 'Sample vendor',
    amount: 300,
  },
  {
    id: 'base-cash-exp-supplies',
    propertyId: 'prop-sample',
    unitId: 'property-level',
    unitLabel: 'Property Level',
    date: '11/14/2026',
    basis: 'Cash',
    section: 'expense',
    accountId: 'supplies',
    accountName: 'Supplies',
    memo: 'Seeded November maintenance supplies',
    payerOrPayee: 'Sample vendor',
    amount: 25,
  },
  // Accrual-basis seeded rent & late fee charges ($2,250.00 Rent + $40.00 Late Fee = $2,290.00)
  {
    id: 'base-accrual-rent-a',
    propertyId: 'prop-sample',
    unitId: 'unit-a',
    unitLabel: 'A',
    date: '11/1/2026',
    basis: 'Accrual',
    section: 'income',
    accountId: 'rent-income',
    accountName: 'Rent Income',
    memo: 'November recurring rent - Unit A',
    payerOrPayee: 'Sample lease A',
    amount: 1100,
  },
  {
    id: 'base-accrual-rent-b',
    propertyId: 'prop-sample',
    unitId: 'unit-b',
    unitLabel: 'B',
    date: '11/1/2026',
    basis: 'Accrual',
    section: 'income',
    accountId: 'rent-income',
    accountName: 'Rent Income',
    memo: 'November recurring rent - Unit B',
    payerOrPayee: 'Sample lease B',
    amount: 1150,
  },
  {
    id: 'base-accrual-late-b',
    propertyId: 'prop-sample',
    unitId: 'unit-b',
    unitLabel: 'B',
    date: '11/6/2026',
    basis: 'Accrual',
    section: 'income',
    accountId: 'late-fee-income',
    accountName: 'Late Fee Income',
    memo: 'November late fee - Unit B',
    payerOrPayee: 'Sample lease B',
    amount: 40,
  },
];

// Prior seeded Accounts Receivable for Sample property (Units A/B historical balance before Nov training)
const SAMPLE_PROPERTY_BASELINE_AR = 13690;
const SAMPLE_PROPERTY_SECURITY_DEPOSIT_CASH = 2250;
const SAMPLE_PROPERTY_RESERVE = 400;
const SAMPLE_PROPERTY_BEGINNING_CASH_NOV = 6650;

export function resolveSelectedPropertyIds(
  propertySelection: string,
  properties: Property[],
  propertyGroups: PropertyGroup[]
): string[] {
  if (propertySelection === 'all') {
    return properties.map((p) => p.id);
  }
  if (propertySelection.startsWith('group:')) {
    const groupId = propertySelection.slice('group:'.length);
    const group = propertyGroups.find((g) => g.id === groupId);
    return group ? group.propertyIds : [];
  }
  return [propertySelection];
}

/**
 * Unpaid bills aging with true historical as-of-date cutoff & property group support.
 * A bill is unpaid as of `asOfDate` iff:
 *   1) bill.date <= asOfDate
 *   2) bill is NOT paid on or before asOfDate (i.e. status !== 'Paid' OR paidDate > asOfDate)
 */
export interface UnpaidBillsAsOfFilters {
  propertySelection: string; // 'all', propertyId, or 'group:<groupId>'
  vendorIds: string[];
  asOfDate: string;
}

export interface UnpaidBillsPropertyGroupBlock {
  propertyId: string;
  propertyName: string;
  rows: UnpaidBillReportRow[];
  subtotal: {
    total: number;
    current: number;
    days1To30: number;
    days31To60: number;
    over60: number;
  };
}

export interface UnpaidBillsAsOfResult extends UnpaidBillsReportResult {
  groupedByProperty: UnpaidBillsPropertyGroupBlock[];
}

export function computeUnpaidBillsAsOf(
  vendorBills: VendorBill[],
  vendors: Vendor[],
  properties: Property[],
  propertyGroups: PropertyGroup[],
  filters: UnpaidBillsAsOfFilters
): UnpaidBillsAsOfResult {
  const allowedPropIds = new Set(
    resolveSelectedPropertyIds(filters.propertySelection, properties, propertyGroups)
  );
  const asOfMs = parseUsDate(filters.asOfDate);

  const rows: UnpaidBillReportRow[] = [];

  for (const bill of vendorBills) {
    // Incomplete imported dataset observations never post to authoritative Accounts Payable
    if (!isAuthoritativePostingBill(bill)) {
      continue;
    }
    // Historical cutoff: ignore bills dated after asOfDate
    if (asOfMs && parseUsDate(bill.date) > asOfMs) {
      continue;
    }

    // Historical remaining unpaid balance as of cutoff date (supports partial and multiple payments)
    const remainingAtCutoff = getBillRemainingBalance(bill, filters.asOfDate);
    if (remainingAtCutoff <= 0.005) {
      continue;
    }

    if (filters.vendorIds.length > 0 && !filters.vendorIds.includes(bill.vendorId)) {
      continue;
    }

    const firstLine = bill.lineItems[0];
    const billPropId = firstLine?.propertyId ?? 'prop-sample';
    if (!allowedPropIds.has(billPropId)) {
      continue;
    }

    const prop = properties.find((p) => p.id === billPropId);
    const vendor = vendors.find((v) => v.id === bill.vendorId);

    const dueMs = parseUsDate(bill.dueDate);
    const daysPastDue =
      asOfMs && dueMs ? Math.floor((asOfMs - dueMs) / MS_PER_DAY) : 0;

    const total = round2(remainingAtCutoff);
    const current = daysPastDue <= 0 ? total : 0;
    const days1To30 = daysPastDue >= 1 && daysPastDue <= 30 ? total : 0;
    const days31To60 = daysPastDue >= 31 && daysPastDue <= 60 ? total : 0;
    const over60 = daysPastDue > 60 ? total : 0;

    rows.push({
      billId: bill.id,
      propertyId: billPropId,
      propertyName: prop?.name ?? 'Sample property',
      date: bill.date,
      vendorId: bill.vendorId,
      vendorName: vendor?.name ?? 'Sample vendor',
      refNo: bill.referenceNumber,
      description: firstLine?.description || bill.memo,
      dueDate: bill.dueDate,
      total,
      current,
      days1To30,
      days31To60,
      over60,
    });
  }

  rows.sort((a, b) => parseUsDate(a.date) - parseUsDate(b.date));

  const propMap = new Map<string, UnpaidBillsPropertyGroupBlock>();
  for (const row of rows) {
    const existing = propMap.get(row.propertyId);
    if (existing) {
      existing.rows.push(row);
      existing.subtotal.total = round2(existing.subtotal.total + row.total);
      existing.subtotal.current = round2(existing.subtotal.current + row.current);
      existing.subtotal.days1To30 = round2(existing.subtotal.days1To30 + row.days1To30);
      existing.subtotal.days31To60 = round2(existing.subtotal.days31To60 + row.days31To60);
      existing.subtotal.over60 = round2(existing.subtotal.over60 + row.over60);
    } else {
      propMap.set(row.propertyId, {
        propertyId: row.propertyId,
        propertyName: row.propertyName,
        rows: [row],
        subtotal: {
          total: row.total,
          current: row.current,
          days1To30: row.days1To30,
          days31To60: row.days31To60,
          over60: row.over60,
        },
      });
    }
  }

  const groupedByProperty = Array.from(propMap.values());
  const summaryRows: UnpaidBillsSummaryRow[] = groupedByProperty.map((g) => ({
    propertyId: g.propertyId,
    propertyName: g.propertyName,
    total: g.subtotal.total,
    current: g.subtotal.current,
    days1To30: g.subtotal.days1To30,
    days31To60: g.subtotal.days31To60,
    over60: g.subtotal.over60,
  }));

  const grandTotal = summaryRows.reduce(
    (acc, s) => ({
      total: round2(acc.total + s.total),
      current: round2(acc.current + s.current),
      days1To30: round2(acc.days1To30 + s.days1To30),
      days31To60: round2(acc.days31To60 + s.days31To60),
      over60: round2(acc.over60 + s.over60),
    }),
    { total: 0, current: 0, days1To30: 0, days31To60: 0, over60: 0 }
  );

  return {
    rows,
    summaryRows,
    grandTotal,
    groupedByProperty,
  };
}

/**
 * Income statement detailed (Cash vs Accrual) — dynamically driven by live store entries +
 * documented Sample property baseline.
 */
export interface IncomeStatementLine {
  id: string;
  date: string;
  propertyId: string;
  propertyName: string;
  unitId: string;
  unitLabel: string;
  section: 'income' | 'expense';
  accountId: string;
  accountName: string;
  memo: string;
  payerOrPayee: string;
  amount: number;
  source: 'baseline' | 'live-lease' | 'live-bill' | 'live-bank';
}

export interface IncomeStatementAccountGroup {
  accountId: string;
  accountName: string;
  section: 'income' | 'expense';
  lines: IncomeStatementLine[];
  total: number;
}

export interface IncomeStatementDetailedResult {
  propertyLabel: string;
  fromDate: string;
  toDate: string;
  basis: 'Cash' | 'Accrual';
  incomeGroups: IncomeStatementAccountGroup[];
  expenseGroups: IncomeStatementAccountGroup[];
  totalIncome: number;
  totalExpense: number;
  netIncome: number;
  trainingOnlySummary: {
    liveIncome: number;
    liveExpense: number;
    liveNetIncome: number;
  };
}

export interface IncomeStatementFilters {
  propertyId: string; // 'all' or specific propertyId
  unitIds?: string[];
  fromDate: string;
  toDate: string;
  basis: 'Cash' | 'Accrual';
  accountIds?: string[];
}

export function computeIncomeStatementDetailed(
  properties: Property[],
  units: Unit[],
  leases: Lease[],
  vendorBills: VendorBill[],
  vendors: Vendor[],
  bankTransactions: BankTransaction[],
  filters: IncomeStatementFilters
): IncomeStatementDetailedResult {
  const allowedProps = new Set(
    filters.propertyId === 'all' ? properties.map((p) => p.id) : [filters.propertyId]
  );
  const unitFilterSet =
    filters.unitIds && filters.unitIds.length > 0 ? new Set(filters.unitIds) : null;
  const accountFilterSet =
    filters.accountIds && filters.accountIds.length > 0 ? new Set(filters.accountIds) : null;

  const lines: IncomeStatementLine[] = [];

  const getPropName = (pid: string) =>
    properties.find((p) => p.id === pid)?.name ?? 'Sample property';
  const getUnitLabel = (uid: string) => {
    if (uid === 'property-level' || !uid) return 'Property Level';
    return units.find((u) => u.id === uid)?.label ?? uid;
  };

  // 1) Seeded baseline rows for Sample property (only when within date range)
  for (const row of SAMPLE_PROPERTY_BASELINE_NOV_2026) {
    if (!allowedProps.has(row.propertyId)) continue;
    if (row.basis !== 'Both' && row.basis !== filters.basis) continue;
    if (!isDateInRange(row.date, filters.fromDate, filters.toDate)) continue;
    if (unitFilterSet && !unitFilterSet.has(row.unitId)) continue;
    if (accountFilterSet && !accountFilterSet.has(row.accountId)) continue;

    lines.push({
      id: row.id,
      date: row.date,
      propertyId: row.propertyId,
      propertyName: getPropName(row.propertyId),
      unitId: row.unitId,
      unitLabel: row.unitLabel,
      section: row.section,
      accountId: row.accountId,
      accountName: row.accountName,
      memo: row.memo,
      payerOrPayee: row.payerOrPayee,
      amount: round2(row.amount),
      source: 'baseline',
    });
  }

  // 2) Live Lease Ledger Entries (Cash => payment receipts; Accrual => charges)
  // Note: bank deposits of tenant payments are NOT counted again, preventing income double-counting.
  for (const lease of leases) {
    if (!allowedProps.has(lease.propertyId)) continue;
    if (unitFilterSet && !unitFilterSet.has(lease.unitId)) continue;

    for (const entry of lease.ledgerEntries) {
      if (!isDateInRange(entry.date, filters.fromDate, filters.toDate)) continue;
      if (filters.basis === 'Cash' && entry.type !== 'payment') continue;
      if (filters.basis === 'Accrual' && entry.type !== 'charge') continue;

      const allocations =
        entry.allocations.length > 0
          ? entry.allocations
          : [
              {
                accountId: 'rent-income',
                accountName: entry.accountName ?? 'Rent Income',
                amount: Math.abs(entry.amount),
              },
            ];

      for (const alloc of allocations) {
        if (accountFilterSet && !accountFilterSet.has(alloc.accountId)) continue;
        lines.push({
          id: `live-lease-${lease.id}-${entry.id}-${alloc.accountId}`,
          date: entry.date,
          propertyId: lease.propertyId,
          propertyName: getPropName(lease.propertyId),
          unitId: lease.unitId,
          unitLabel: getUnitLabel(lease.unitId),
          section: 'income',
          accountId: alloc.accountId,
          accountName: alloc.accountName,
          memo: entry.memo,
          payerOrPayee: entry.receivedFrom || lease.displayName,
          amount: round2(Math.abs(alloc.amount)),
          source: 'live-lease',
        });
      }
    }
  }

  // 3) Live Vendor Bills (Accrual => full bill by bill.date; Cash => individual partial/full payments by payment.date)
  for (const bill of vendorBills) {
    // Incomplete imported dataset observations never post fabricated property expenses
    if (!isAuthoritativePostingBill(bill)) {
      continue;
    }
    const vendorName = vendors.find((v) => v.id === bill.vendorId)?.name ?? 'Sample vendor';

    if (filters.basis === 'Accrual') {
      if (!isDateInRange(bill.date, filters.fromDate, filters.toDate)) continue;
      for (const li of bill.lineItems) {
        if (!allowedProps.has(li.propertyId)) continue;
        const effectiveUnit = li.unitId || 'property-level';
        if (unitFilterSet && !unitFilterSet.has(effectiveUnit)) continue;
        if (accountFilterSet && !accountFilterSet.has(li.accountId)) continue;

        lines.push({
          id: `live-bill-${bill.id}-${li.id}`,
          date: bill.date,
          propertyId: li.propertyId,
          propertyName: getPropName(li.propertyId),
          unitId: effectiveUnit,
          unitLabel: getUnitLabel(effectiveUnit),
          section: 'expense',
          accountId: li.accountId,
          accountName: getExpenseAccountName(li.accountId),
          memo: li.description || bill.memo || `Bill ${bill.referenceNumber}`,
          payerOrPayee: vendorName,
          amount: round2(li.amount),
          source: 'live-bill',
        });
      }
    } else {
      const payments = getBillPayments(bill);
      for (const payment of payments) {
        if (!isDateInRange(payment.date, filters.fromDate, filters.toDate)) continue;
        const allocs = payment.allocations ?? [];
        for (const al of allocs) {
          if (!allowedProps.has(al.propertyId)) continue;
          const effectiveUnit = al.unitId || 'property-level';
          if (unitFilterSet && !unitFilterSet.has(effectiveUnit)) continue;
          if (accountFilterSet && !accountFilterSet.has(al.accountId)) continue;
          const matchedLine = bill.lineItems.find((li) => li.id === al.lineItemId);

          lines.push({
            id: `live-bill-pay-${payment.id}-${al.lineItemId}`,
            date: payment.date,
            propertyId: al.propertyId,
            propertyName: getPropName(al.propertyId),
            unitId: effectiveUnit,
            unitLabel: getUnitLabel(effectiveUnit),
            section: 'expense',
            accountId: al.accountId,
            accountName: getExpenseAccountName(al.accountId),
            memo:
              payment.memo ||
              matchedLine?.description ||
              bill.memo ||
              `Bill payment ${bill.referenceNumber}`,
            payerOrPayee: vendorName,
            amount: round2(al.amount),
            source: 'live-bill',
          });
        }
      }
    }
  }

  // 4) Direct property-scoped bank checks/other income NOT linked to a bill or deposit
  for (const tx of bankTransactions) {
    if (!tx.propertyId || !allowedProps.has(tx.propertyId)) continue;
    if (tx.scope === 'company') continue;
    if (tx.linkedDepositId || tx.linkedBillId) continue;
    if (tx.num === 'OTHR' && tx.memo === 'Opening balances entry') continue;
    if (tx.offsetAccount === 'Opening Balance Equity') continue;
    if (!isDateInRange(tx.date, filters.fromDate, filters.toDate)) continue;
    if (unitFilterSet && !unitFilterSet.has('property-level')) continue;

    if (tx.paymentAmount && tx.paymentAmount > 0) {
      const acctId = tx.offsetAccount || 'repairs';
      if (accountFilterSet && !accountFilterSet.has(acctId)) continue;
      lines.push({
        id: `live-bank-${tx.id}`,
        date: tx.date,
        propertyId: tx.propertyId,
        propertyName: getPropName(tx.propertyId),
        unitId: 'property-level',
        unitLabel: 'Property Level',
        section: 'expense',
        accountId: acctId,
        accountName: getExpenseAccountName(acctId),
        memo: tx.memo,
        payerOrPayee: tx.paidTo || 'Vendor',
        amount: round2(tx.paymentAmount),
        source: 'live-bank',
      });
    } else if (tx.depositAmount && tx.depositAmount > 0 && tx.offsetAccount === 'Other Income') {
      if (accountFilterSet && !accountFilterSet.has('other-income')) continue;
      lines.push({
        id: `live-bank-${tx.id}`,
        date: tx.date,
        propertyId: tx.propertyId,
        propertyName: getPropName(tx.propertyId),
        unitId: 'property-level',
        unitLabel: 'Property Level',
        section: 'income',
        accountId: 'other-income',
        accountName: 'Other Income',
        memo: tx.memo,
        payerOrPayee: tx.paidBy || 'Other',
        amount: round2(tx.depositAmount),
        source: 'live-bank',
      });
    }
  }

  const groupLines = (section: 'income' | 'expense'): IncomeStatementAccountGroup[] => {
    const map = new Map<string, IncomeStatementAccountGroup>();
    const filtered = lines
      .filter((l) => l.section === section)
      .sort((a, b) => parseUsDate(a.date) - parseUsDate(b.date));

    for (const line of filtered) {
      const existing = map.get(line.accountName);
      if (existing) {
        existing.lines.push(line);
        existing.total = round2(existing.total + line.amount);
      } else {
        map.set(line.accountName, {
          accountId: line.accountId,
          accountName: line.accountName,
          section,
          lines: [line],
          total: line.amount,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.accountName.localeCompare(b.accountName));
  };

  const incomeGroups = groupLines('income');
  const expenseGroups = groupLines('expense');

  const totalIncome = round2(incomeGroups.reduce((s, g) => s + g.total, 0));
  const totalExpense = round2(expenseGroups.reduce((s, g) => s + g.total, 0));
  const netIncome = round2(totalIncome - totalExpense);

  const liveIncome = round2(
    lines
      .filter((l) => l.section === 'income' && l.source !== 'baseline')
      .reduce((s, l) => s + l.amount, 0)
  );
  const liveExpense = round2(
    lines
      .filter((l) => l.section === 'expense' && l.source !== 'baseline')
      .reduce((s, l) => s + l.amount, 0)
  );

  const propertyLabel =
    filters.propertyId === 'all'
      ? 'All properties'
      : getPropName(filters.propertyId);

  return {
    propertyLabel,
    fromDate: filters.fromDate,
    toDate: filters.toDate,
    basis: filters.basis,
    incomeGroups,
    expenseGroups,
    totalIncome,
    totalExpense,
    netIncome,
    trainingOnlySummary: {
      liveIncome,
      liveExpense,
      liveNetIncome: round2(liveIncome - liveExpense),
    },
  };
}

/**
 * Live Cash Flow statement layering live cash receipts & paid bills on top of the seeded baseline
 * (without double-counting bank deposits of tenant receipts).
 */
export interface LiveCashFlowReportResult extends CashFlowReportResult {
  fromDate: string;
  toDate: string;
}

export function computeLiveCashFlowStatement(
  cashFlowRecords: CashFlowPeriodRecord[],
  properties: Property[],
  units: Unit[],
  leases: Lease[],
  vendorBills: VendorBill[],
  vendors: Vendor[],
  bankTransactions: BankTransaction[],
  filters: {
    propertyId: string;
    unitIds: string[];
    dateRange: CashFlowDateRangeOption;
    interval: CashFlowIntervalOption;
    basis: 'Cash' | 'Accrual';
  }
): LiveCashFlowReportResult {
  const base = computeCashFlowStatement(cashFlowRecords, properties, filters);
  const { fromDate, toDate } = resolveDateRange(filters.dateRange);
  const targetPropId = filters.propertyId === 'all' ? 'prop-sample' : filters.propertyId;

  const pnl = computeIncomeStatementDetailed(
    properties,
    units,
    leases,
    vendorBills,
    vendors,
    bankTransactions,
    {
      propertyId: targetPropId,
      fromDate,
      toDate,
      basis: filters.basis,
    }
  );

  if (targetPropId === 'prop-sample') {
    const startCash = SAMPLE_PROPERTY_BEGINNING_CASH_NOV;
    const netInc = pnl.netIncome;
    const endCash = round2(startCash + netInc);
    return {
      ...base,
      fromDate,
      toDate,
      hasResults: true,
      propertyName: properties.find((p) => p.id === 'prop-sample')?.name ?? 'Sample property',
      netIncome: netInc,
      netCashOperating: netInc,
      netIncreaseInCash: netInc,
      cashPeriodStart: startCash,
      cashPeriodEnd: endCash,
    };
  }

  // Cedar Court or other properties
  const propName = properties.find((p) => p.id === targetPropId)?.name ?? 'Property';
  const netInc = pnl.netIncome;
  return {
    ...base,
    fromDate,
    toDate,
    hasResults: true,
    propertyName: propName,
    netIncome: netInc,
    netCashOperating: netInc,
    netIncreaseInCash: netInc,
    cashPeriodStart: 0,
    cashPeriodEnd: netInc,
  };
}

/**
 * Balance Sheet (Cash & Accrual) derived independently from balanced double-entry journal entries
 * (via `doubleEntryLedger.ts`). NEVER uses a balancing plug (`totalAssets - totalLiabilities`).
 */
export interface BalanceSheetLineItem {
  label: string;
  amount: number;
}

export interface BalanceSheetResult {
  propertyLabel: string;
  asOfDate: string;
  basis: 'Cash' | 'Accrual';
  assets: BalanceSheetLineItem[];
  totalAssets: number;
  liabilities: BalanceSheetLineItem[];
  totalLiabilities: number;
  equity: BalanceSheetLineItem[];
  openingBalanceEquity: number;
  retainedEarnings: number;
  ownerContributions: number;
  ownerDistributions: number;
  currentPeriodNetIncome: number;
  totalEquity: number;
  totalLiabilitiesAndEquity: number;
  outOfBalanceAmount: number;
  isBalanced: boolean;
  unbalancedEntries: JournalValidationIssue[];
  liveAccountsReceivable: number;
  liveAccountsPayable: number;
}

export function computeBalanceSheet(
  properties: Property[],
  _units: Unit[],
  leases: Lease[],
  vendorBills: VendorBill[],
  vendors: Vendor[],
  bankTransactions: BankTransaction[],
  filters: {
    propertyId: string;
    asOfDate: string;
    basis: 'Cash' | 'Accrual';
  },
  options?: {
    bankAccounts?: BankAccount[];
    bankDeposits?: BankDeposit[];
    includeSampleBaseline?: boolean;
  }
): BalanceSheetResult {
  const allowedProps = new Set(
    filters.propertyId === 'all' ? properties.map((p) => p.id) : [filters.propertyId]
  );

  // Live open tenant AR as of cutoff (for the diagnostic training callout)
  let liveAR = 0;
  for (const lease of leases) {
    if (!allowedProps.has(lease.propertyId)) continue;
    let leaseBal = 0;
    for (const entry of lease.ledgerEntries) {
      if (!isDateOnOrBefore(entry.date, filters.asOfDate)) continue;
      leaseBal = round2(leaseBal + entry.amount);
    }
    if (leaseBal > 0) {
      liveAR = round2(liveAR + leaseBal);
    }
  }

  // Live unpaid AP as of cutoff (supports partial payments and historical cutoffs)
  const unpaidAtCutoff = computeUnpaidBillsAsOf(
    vendorBills,
    vendors,
    properties,
    [],
    {
      propertySelection: filters.propertyId,
      vendorIds: [],
      asOfDate: filters.asOfDate,
    }
  );
  const liveAP = unpaidAtCutoff.grandTotal.total;

  const propertyLabel =
    filters.propertyId === 'all'
      ? 'All properties'
      : filters.propertyId === 'company'
        ? 'Company'
        : properties.find((p) => p.id === filters.propertyId)?.name ?? 'Sample property';

  const journalEntries = buildDoubleEntryJournal({
    properties,
    leases,
    vendorBills,
    vendors,
    bankAccounts: options?.bankAccounts ?? [],
    bankTransactions,
    bankDeposits: options?.bankDeposits ?? [],
    includeSampleBaseline: options?.includeSampleBaseline ?? true,
  });

  const bs = computeBalanceSheetFromJournalEntries(journalEntries, {
    propertyId: filters.propertyId,
    propertyLabel,
    asOfDate: filters.asOfDate,
    basis: filters.basis,
    liveAccountsReceivable: liveAR,
    liveAccountsPayable: liveAP,
  });

  return {
    propertyLabel: bs.propertyLabel,
    asOfDate: bs.asOfDate,
    basis: bs.basis,
    assets: bs.assets.map((a) => ({ label: a.label, amount: a.amount })),
    totalAssets: bs.totalAssets,
    liabilities: bs.liabilities.map((l) => ({ label: l.label, amount: l.amount })),
    totalLiabilities: bs.totalLiabilities,
    equity: bs.equity.map((e) => ({ label: e.label, amount: e.amount })),
    openingBalanceEquity: bs.openingBalanceEquity,
    retainedEarnings: bs.retainedEarnings,
    ownerContributions: bs.ownerContributions,
    ownerDistributions: bs.ownerDistributions,
    currentPeriodNetIncome: bs.currentPeriodNetIncome,
    totalEquity: bs.totalEquity,
    totalLiabilitiesAndEquity: bs.totalLiabilitiesAndEquity,
    outOfBalanceAmount: bs.outOfBalanceAmount,
    isBalanced: bs.isBalanced,
    unbalancedEntries: bs.unbalancedEntries,
    liveAccountsReceivable: liveAR,
    liveAccountsPayable: liveAP,
  };
}

/**
 * Income Statement by Unit (supports Property Level + Repairs account filter for Lesson 7).
 */
export interface IncomeStatementByUnitColumn {
  unitId: string;
  unitLabel: string;
  incomeTotal: number;
  expenseTotal: number;
  netIncome: number;
  byAccount: Record<string, number>;
}

export interface IncomeStatementByUnitResult {
  propertyLabel: string;
  fromDate: string;
  toDate: string;
  basis: 'Cash' | 'Accrual';
  columns: IncomeStatementByUnitColumn[];
  accountRows: Array<{
    accountName: string;
    section: 'income' | 'expense';
    valuesByUnit: Record<string, number>;
    rowTotal: number;
  }>;
  grandIncome: number;
  grandExpense: number;
  grandNetIncome: number;
}

export function computeIncomeStatementByUnit(
  properties: Property[],
  units: Unit[],
  leases: Lease[],
  vendorBills: VendorBill[],
  vendors: Vendor[],
  bankTransactions: BankTransaction[],
  filters: IncomeStatementFilters
): IncomeStatementByUnitResult {
  const detailed = computeIncomeStatementDetailed(
    properties,
    units,
    leases,
    vendorBills,
    vendors,
    bankTransactions,
    filters
  );

  const allLines = [
    ...detailed.incomeGroups.flatMap((g) => g.lines),
    ...detailed.expenseGroups.flatMap((g) => g.lines),
  ];

  const colMap = new Map<string, IncomeStatementByUnitColumn>();
  const ensureCol = (unitId: string, unitLabel: string) => {
    let col = colMap.get(unitId);
    if (!col) {
      col = {
        unitId,
        unitLabel,
        incomeTotal: 0,
        expenseTotal: 0,
        netIncome: 0,
        byAccount: {},
      };
      colMap.set(unitId, col);
    }
    return col;
  };

  if (filters.unitIds && filters.unitIds.length > 0) {
    for (const uid of filters.unitIds) {
      const label =
        uid === 'property-level'
          ? 'Property Level'
          : units.find((u) => u.id === uid)?.label ?? uid;
      ensureCol(uid, label);
    }
  }

  const acctMeta = new Map<string, 'income' | 'expense'>();
  for (const line of allLines) {
    const col = ensureCol(line.unitId, line.unitLabel);
    acctMeta.set(line.accountName, line.section);
    col.byAccount[line.accountName] = round2((col.byAccount[line.accountName] ?? 0) + line.amount);
    if (line.section === 'income') {
      col.incomeTotal = round2(col.incomeTotal + line.amount);
    } else {
      col.expenseTotal = round2(col.expenseTotal + line.amount);
    }
    col.netIncome = round2(col.incomeTotal - col.expenseTotal);
  }

  const columns = Array.from(colMap.values());
  const accountRows = Array.from(acctMeta.entries()).map(([accountName, section]) => {
    const valuesByUnit: Record<string, number> = {};
    let rowTotal = 0;
    for (const col of columns) {
      const val = col.byAccount[accountName] ?? 0;
      valuesByUnit[col.unitId] = val;
      rowTotal = round2(rowTotal + val);
    }
    return { accountName, section, valuesByUnit, rowTotal };
  });

  return {
    propertyLabel: detailed.propertyLabel,
    fromDate: filters.fromDate,
    toDate: filters.toDate,
    basis: filters.basis,
    columns,
    accountRows,
    grandIncome: detailed.totalIncome,
    grandExpense: detailed.totalExpense,
    grandNetIncome: detailed.netIncome,
  };
}

/**
 * Rental Owner Statement (Lesson 8 / Lesson 19).
 */
export interface RentalOwnerStatementResult {
  propertyId: string;
  propertyName: string;
  ownerName: string;
  fromDate: string;
  toDate: string;
  basis: 'Cash' | 'Accrual';
  beginningCash: number;
  additions: number;
  subtractions: number;
  endingCash: number;
  securityDepositsHeld: number;
  propertyReserve: number;
  unpaidBillsAsOfEnd: number;
  totalAdjustments: number;
  availableForPayment: number;
  transactions: IncomeStatementLine[];
}

export function computeRentalOwnerStatement(
  properties: Property[],
  units: Unit[],
  leases: Lease[],
  vendorBills: VendorBill[],
  vendors: Vendor[],
  bankTransactions: BankTransaction[],
  filters: {
    propertyId: string;
    fromDate: string;
    toDate: string;
    basis: 'Cash' | 'Accrual';
  }
): RentalOwnerStatementResult {
  const prop = properties.find((p) => p.id === filters.propertyId) ?? properties[0];
  const isSample = prop.id === 'prop-sample';

  const pnl = computeIncomeStatementDetailed(
    properties,
    units,
    leases,
    vendorBills,
    vendors,
    bankTransactions,
    {
      propertyId: prop.id,
      fromDate: filters.fromDate,
      toDate: filters.toDate,
      basis: filters.basis,
    }
  );

  const unpaid = computeUnpaidBillsAsOf(vendorBills, vendors, properties, [], {
    propertySelection: prop.id,
    vendorIds: [],
    asOfDate: filters.toDate,
  });

  const beginningCash = isSample ? SAMPLE_PROPERTY_BEGINNING_CASH_NOV : 0;
  const additions = pnl.totalIncome;
  const subtractions = pnl.totalExpense;
  const endingCash = round2(beginningCash + additions - subtractions);
  const securityDepositsHeld = isSample ? SAMPLE_PROPERTY_SECURITY_DEPOSIT_CASH : 0;
  const propertyReserve = isSample ? SAMPLE_PROPERTY_RESERVE : 0;
  const unpaidBillsAsOfEnd = unpaid.grandTotal.total;
  const totalAdjustments = round2(
    securityDepositsHeld + propertyReserve + unpaidBillsAsOfEnd
  );
  const availableForPayment = round2(endingCash - totalAdjustments);

  const transactions = [
    ...pnl.incomeGroups.flatMap((g) => g.lines),
    ...pnl.expenseGroups.flatMap((g) => g.lines),
  ].sort((a, b) => parseUsDate(a.date) - parseUsDate(b.date));

  return {
    propertyId: prop.id,
    propertyName: prop.name,
    ownerName: prop.ownerName,
    fromDate: filters.fromDate,
    toDate: filters.toDate,
    basis: filters.basis,
    beginningCash,
    additions,
    subtractions,
    endingCash,
    securityDepositsHeld,
    propertyReserve,
    unpaidBillsAsOfEnd,
    totalAdjustments,
    availableForPayment,
    transactions,
  };
}

/**
 * Manual Bank Reconciliation computation engine (Lesson 9).
 */
export interface ManualReconciliationSummary {
  beginningBalance: number;
  statementChecks: number;
  statementDeposits: number;
  statementEndingBalance: number;
  clearedChecksCount: number;
  clearedChecksTotal: number;
  clearedDepositsCount: number;
  clearedDepositsTotal: number;
  clearedEndingBalance: number;
  checksDifference: number;
  depositsDifference: number;
  endingBalanceDifference: number;
  isBalanced: boolean;
  unclearedTransactions: BankTransaction[];
  unclearedChecksTotal: number;
  unclearedDepositsTotal: number;
  bookBalance: number;
}

export function getPriorReconciliationEndingBalance(
  reconciliations: ReconciliationRecord[],
  bankAccountId: string
): number {
  const matching = reconciliations
    .filter((r) => r.bankAccountId === bankAccountId)
    .sort((a, b) => parseUsDate(b.statementEndingDate) - parseUsDate(a.statementEndingDate));
  return matching[0]?.statementEndingBalance ?? 0;
}

export function computeManualReconciliationSummary(
  bankTransactions: BankTransaction[],
  bankAccountId: string,
  statementEndingDate: string,
  beginningBalance: number,
  statementChecks: number,
  statementDeposits: number,
  statementEndingBalance: number,
  selectedClearedIds: string[]
): ManualReconciliationSummary {
  const selectedSet = new Set(selectedClearedIds);

  // Eligible unreconciled transactions dated on or before statement ending date
  const eligible = bankTransactions.filter(
    (tx) =>
      tx.bankAccountId === bankAccountId &&
      !tx.isReconciled &&
      !tx.reconciliationId &&
      isDateOnOrBefore(tx.date, statementEndingDate)
  );

  let clearedChecksCount = 0;
  let clearedChecksTotal = 0;
  let clearedDepositsCount = 0;
  let clearedDepositsTotal = 0;
  const unclearedTransactions: BankTransaction[] = [];
  let unclearedChecksTotal = 0;
  let unclearedDepositsTotal = 0;

  for (const tx of eligible) {
    const pay = tx.paymentAmount ?? 0;
    const dep = tx.depositAmount ?? 0;
    if (selectedSet.has(tx.id)) {
      if (pay > 0) {
        clearedChecksCount += 1;
        clearedChecksTotal = round2(clearedChecksTotal + pay);
      }
      if (dep > 0) {
        clearedDepositsCount += 1;
        clearedDepositsTotal = round2(clearedDepositsTotal + dep);
      }
    } else {
      unclearedTransactions.push(tx);
      if (pay > 0) unclearedChecksTotal = round2(unclearedChecksTotal + pay);
      if (dep > 0) unclearedDepositsTotal = round2(unclearedDepositsTotal + dep);
    }
  }

  const clearedEndingBalance = round2(
    beginningBalance + clearedDepositsTotal - clearedChecksTotal
  );
  const checksDifference = round2(statementChecks - clearedChecksTotal);
  const depositsDifference = round2(statementDeposits - clearedDepositsTotal);
  const endingBalanceDifference = round2(statementEndingBalance - clearedEndingBalance);
  const isBalanced =
    Math.abs(endingBalanceDifference) < 0.005 &&
    Math.abs(checksDifference) < 0.005 &&
    Math.abs(depositsDifference) < 0.005;

  const bookBalance = round2(
    statementEndingBalance - unclearedChecksTotal + unclearedDepositsTotal
  );

  return {
    beginningBalance: round2(beginningBalance),
    statementChecks: round2(statementChecks),
    statementDeposits: round2(statementDeposits),
    statementEndingBalance: round2(statementEndingBalance),
    clearedChecksCount,
    clearedChecksTotal,
    clearedDepositsCount,
    clearedDepositsTotal,
    clearedEndingBalance,
    checksDifference,
    depositsDifference,
    endingBalanceDifference,
    isBalanced,
    unclearedTransactions,
    unclearedChecksTotal,
    unclearedDepositsTotal,
    bookBalance,
  };
}

/**
 * Rental Owner Portal strict isolation helpers (Lesson 8 / Lesson 19 / Phase 3.1).
 * Client-side local training simulator scoping only — never claims production-grade auth.
 */
export function getOwnerScopedProperties(
  owner: RentalOwner | undefined,
  properties: Property[]
): Property[] {
  if (!owner || !Array.isArray(owner.propertyIds) || owner.propertyIds.length === 0) {
    return [];
  }
  const allowed = new Set(owner.propertyIds);
  return properties.filter((p) => allowed.has(p.id));
}

export function getOwnerAuthorizedBatchProperties(
  owner: RentalOwner | undefined,
  batch: BatchedReportItem
): string[] {
  if (!owner || !Array.isArray(owner.propertyIds) || owner.propertyIds.length === 0) {
    return [];
  }
  const ownerPropSet = new Set(owner.propertyIds);
  return batch.propertyIds.filter((pid) => ownerPropSet.has(pid));
}

export function getOwnerScopedSharedFiles(
  ownerId: string,
  sharedFiles: SharedOwnerFile[],
  owner?: RentalOwner
): SharedOwnerFile[] {
  if (!ownerId) return [];
  const allowedProps = owner ? new Set(owner.propertyIds) : null;
  return sharedFiles.filter((f) => {
    if (f.ownerId !== ownerId) return false;
    if (f.isStaffOnly) return false;
    if (allowedProps) {
      if (allowedProps.size === 0) return false;
      const fileProps =
        Array.isArray(f.authorizedPropertyIds) && f.authorizedPropertyIds.length > 0
          ? f.authorizedPropertyIds
          : [f.propertyId];
      if (!fileProps.every((pid) => allowedProps.has(pid))) {
        return false;
      }
    }
    return true;
  });
}

/**
 * Strictly resolves a single shared file for the active owner by fileId or batchId.
 * Prevents guessed batch IDs belonging to other owners or unrelated properties from opening.
 */
export function resolveAuthorizedOwnerFile(
  owner: RentalOwner | undefined,
  fileIdOrBatchId: string,
  sharedFiles: SharedOwnerFile[]
): SharedOwnerFile | null {
  if (!owner || !fileIdOrBatchId) return null;
  const scoped = getOwnerScopedSharedFiles(owner.id, sharedFiles, owner);
  return (
    scoped.find((f) => f.id === fileIdOrBatchId || f.batchId === fileIdOrBatchId) ?? null
  );
}
