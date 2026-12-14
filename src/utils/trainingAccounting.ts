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
  isCashAssetAccount,
  type JournalEntry,
  type JournalValidationIssue,
} from './doubleEntryLedger';
import { isValidUsDate, parseUsDate } from './ledger';
import {
  resolveScenarioContext,
  type ScenarioAccountingContext,
} from './scenarioAccounting';
import {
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
  if (!ts) return false;
  if (fromDate && !isValidUsDate(fromDate)) return false;
  if (toDate && !isValidUsDate(toDate)) return false;
  const fromTs = fromDate ? parseUsDate(fromDate) : 0;
  const toTs = toDate ? parseUsDate(toDate) : 0;
  if (fromTs && toTs && fromTs > toTs) return false;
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
  if (filters.asOfDate && !isValidUsDate(filters.asOfDate)) {
    return {
      rows: [],
      summaryRows: [],
      grandTotal: { total: 0, current: 0, days1To30: 0, days31To60: 0, over60: 0 },
      groupedByProperty: [],
    };
  }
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
  filters: IncomeStatementFilters,
  options?: {
    scenarioContext?: ScenarioAccountingContext;
    includeSampleBaseline?: boolean;
  }
): IncomeStatementDetailedResult {
  const ctx = resolveScenarioContext(options?.scenarioContext, options?.includeSampleBaseline);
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

  // 1) Legacy reconstructed November 2026 baseline rows (ONLY when scenario explicitly enables it)
  if (ctx.includeLegacySampleNovemberBaseline) {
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
  }

  // 2) Live Lease Ledger Entries
  // Cash basis => cash payment receipts ONLY (excludes non-cash credits & never double-counts bank deposits).
  // Accrual basis => charges (+income) and non-cash credits (contra-income reducing net income).
  for (const lease of leases) {
    if (!allowedProps.has(lease.propertyId)) continue;
    if (unitFilterSet && !unitFilterSet.has(lease.unitId)) continue;

    for (const entry of lease.ledgerEntries) {
      if (!isDateInRange(entry.date, filters.fromDate, filters.toDate)) continue;
      const isNonCashCredit = entry.type === 'payment' && entry.entryKind === 'credit';

      if (filters.basis === 'Cash') {
        if (entry.type !== 'payment' || isNonCashCredit) continue;
      } else {
        if (entry.type !== 'charge' && !isNonCashCredit) continue;
      }

      if (isNonCashCredit) {
        if (accountFilterSet && !accountFilterSet.has('concessions')) continue;
        lines.push({
          id: `live-lease-credit-${lease.id}-${entry.id}`,
          date: entry.date,
          propertyId: lease.propertyId,
          propertyName: getPropName(lease.propertyId),
          unitId: lease.unitId,
          unitLabel: getUnitLabel(lease.unitId),
          section: 'income',
          accountId: 'concessions',
          accountName: 'Rent Concessions & Credits',
          memo: entry.memo || 'Tenant non-cash credit',
          payerOrPayee: entry.receivedFrom || lease.displayName,
          amount: round2(-Math.abs(entry.amount)),
          source: 'live-lease',
        });
        continue;
      }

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

  // 4) Direct property-scoped bank checks/other income NOT linked to a bill, deposit, opening equity, or owner equity
  for (const tx of bankTransactions) {
    if (!tx.propertyId || !allowedProps.has(tx.propertyId)) continue;
    if (tx.scope === 'company') continue;
    if (tx.linkedDepositId || tx.linkedBillId) continue;
    if (tx.num === 'OTHR' && tx.memo === 'Opening balances entry') continue;
    if (
      tx.offsetAccount === 'Opening Balance Equity' ||
      tx.offsetAccount === 'Owner Contribution' ||
      tx.offsetAccount === 'Owner Distribution'
    ) {
      continue;
    }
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

export interface CashFlowAdjustmentItem {
  id: string;
  label: string;
  amount: number;
}

/**
 * Live Cash Flow statement derived independently from double-entry journal postings
 * and unit-filtered cash receipts/disbursements:
 * - Supports valid custom start/end dates, all-property aggregation, single properties, and units + Property Level
 * - Opening cash derived strictly from opening balances and transactions BEFORE `fromDate`
 * - Separates Operating, Investing, and Financing activities
 * - Reconciles Accrual Net Income via working-capital adjustments (never substitutes accrual Net Income for cash movement)
 * - Tracks Undeposited Funds without duplicate income on bank deposits and without cash outflow from unpaid bills
 * - Guarantees consecutive-period reconciliation (`period1.cashPeriodEnd === period2.cashPeriodStart`)
 */
export interface LiveCashFlowReportResult extends CashFlowReportResult {
  fromDate: string;
  toDate: string;
  basis: 'Cash' | 'Accrual';
  validationError?: string;
  operatingCashReceipts: number;
  operatingCashDisbursements: number;
  operatingAdjustments: CashFlowAdjustmentItem[];
  investingActivities: CashFlowAdjustmentItem[];
  netCashInvesting: number;
  financingActivities: CashFlowAdjustmentItem[];
  netCashFinancing: number;
  undepositedFundsEnding: number;
  bankCashEnding: number;
}

function journalMatchesPropertyScope(je: JournalEntry, propertyId: string): boolean {
  if (propertyId === 'all') return je.scope === 'property';
  if (propertyId === 'company') return je.scope === 'company';
  return je.scope === 'property' && je.propertyId === propertyId;
}

function computeJournalCashDelta(je: JournalEntry): number {
  let delta = 0;
  for (const line of je.lines) {
    if (line.category === 'asset' && isCashAssetAccount(line.accountId)) {
      delta = round2(delta + (line.debit || 0) - (line.credit || 0));
    }
  }
  return delta;
}

export function computeLiveCashFlowStatement(
  _cashFlowRecords: CashFlowPeriodRecord[],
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
    customFromDate?: string;
    customToDate?: string;
    /** When true, strictly honors `unitIds` even if all physical units are passed without 'property-level' */
    explicitUnitFilter?: boolean;
  },
  options?: {
    bankAccounts?: BankAccount[];
    bankDeposits?: BankDeposit[];
    scenarioContext?: ScenarioAccountingContext;
    includeSampleBaseline?: boolean;
  }
): LiveCashFlowReportResult {
  const ctx = resolveScenarioContext(options?.scenarioContext, options?.includeSampleBaseline);
  const resolved = resolveDateRange(
    filters.dateRange,
    undefined,
    filters.customFromDate,
    filters.customToDate
  );
  const { fromDate, toDate, periodLabel } = resolved;

  const propertyName =
    filters.propertyId === 'all'
      ? 'All properties'
      : filters.propertyId === 'company'
        ? 'Company'
        : properties.find((p) => p.id === filters.propertyId)?.name ?? 'Property';

  const fromMs = parseUsDate(fromDate);
  const toMs = parseUsDate(toDate);

  if (!isValidUsDate(fromDate) || !isValidUsDate(toDate) || !fromMs || !toMs || fromMs > toMs) {
    return {
      hasResults: false,
      validationError:
        !isValidUsDate(fromDate) || !isValidUsDate(toDate)
          ? 'Enter valid From and To dates in MM/DD/YYYY format.'
          : 'From date must be on or before To date.',
      propertyName,
      periodLabel,
      fromDate,
      toDate,
      basis: filters.basis,
      netIncome: 0,
      netCashOperating: 0,
      netIncreaseInCash: 0,
      cashPeriodStart: 0,
      cashPeriodEnd: 0,
      operatingCashReceipts: 0,
      operatingCashDisbursements: 0,
      operatingAdjustments: [],
      investingActivities: [],
      netCashInvesting: 0,
      financingActivities: [],
      netCashFinancing: 0,
      undepositedFundsEnding: 0,
      bankCashEnding: 0,
    };
  }

  // Determine whether a strict unit subset filter is active
  const scopedUnits =
    filters.propertyId === 'all'
      ? units
      : filters.propertyId === 'company'
        ? []
        : units.filter((u) => u.propertyId === filters.propertyId);

  const requestedUnitSet = new Set(filters.unitIds);
  const allPhysicalUnitsSelected =
    scopedUnits.length > 0 && scopedUnits.every((u) => requestedUnitSet.has(u.id));
  const includesPropertyLevel =
    filters.unitIds.length === 0 ||
    requestedUnitSet.has('property-level') ||
    (!filters.explicitUnitFilter && allPhysicalUnitsSelected);
  const isFullPropertyScope =
    filters.unitIds.length === 0 || (includesPropertyLevel && allPhysicalUnitsSelected) ||
    (scopedUnits.length === 0 && includesPropertyLevel);

  const effectiveUnitIds = isFullPropertyScope
    ? undefined
    : filters.unitIds.length > 0
      ? filters.unitIds
      : ['property-level'];

  const journalEntries = buildDoubleEntryJournal({
    properties,
    leases,
    vendorBills,
    vendors,
    bankAccounts: options?.bankAccounts ?? [],
    bankTransactions,
    bankDeposits: options?.bankDeposits ?? [],
    scenarioContext: ctx,
  });

  // Income Statement on selected basis (gives exact Net Income for period)
  const selectedBasisPnl = computeIncomeStatementDetailed(
    properties,
    units,
    leases,
    vendorBills,
    vendors,
    bankTransactions,
    {
      propertyId: filters.propertyId === 'company' ? 'all' : filters.propertyId,
      unitIds: effectiveUnitIds,
      fromDate,
      toDate,
      basis: filters.basis,
    },
    { scenarioContext: ctx }
  );

  // Cash-basis Income Statement for actual cash receipts and operating disbursements
  const cashBasisPnl =
    filters.basis === 'Cash'
      ? selectedBasisPnl
      : computeIncomeStatementDetailed(
          properties,
          units,
          leases,
          vendorBills,
          vendors,
          bankTransactions,
          {
            propertyId: filters.propertyId === 'company' ? 'all' : filters.propertyId,
            unitIds: effectiveUnitIds,
            fromDate,
            toDate,
            basis: 'Cash',
          },
          { scenarioContext: ctx }
        );

  const relevantJournal = journalEntries.filter(
    (je) =>
      (je.basis === 'Both' || je.basis === filters.basis) &&
      journalMatchesPropertyScope(je, filters.propertyId)
  );

  let cashPeriodStart = 0;
  let operatingCashReceipts = 0;
  let operatingCashDisbursements = 0;
  let netCashOperating = 0;
  let netCashInvesting = 0;
  let netCashFinancing = 0;
  let undepositedFundsEnding = 0;
  const operatingAdjustments: CashFlowAdjustmentItem[] = [];
  const investingActivities: CashFlowAdjustmentItem[] = [];
  const financingActivities: CashFlowAdjustmentItem[] = [];

  if (isFullPropertyScope) {
    // Derive Opening Cash strictly from journal entries BEFORE fromDate
    for (const je of relevantJournal) {
      const jeMs = parseUsDate(je.date);
      if (!jeMs || jeMs >= fromMs) continue;
      cashPeriodStart = round2(cashPeriodStart + computeJournalCashDelta(je));
    }

    // Derive Undeposited Funds ending balance as of toDate
    for (const je of relevantJournal) {
      const jeMs = parseUsDate(je.date);
      if (!jeMs || jeMs > toMs) continue;
      for (const line of je.lines) {
        if (line.accountId === 'asset-undeposited-funds') {
          undepositedFundsEnding = round2(
            undepositedFundsEnding + (line.debit || 0) - (line.credit || 0)
          );
        }
      }
    }

    // Period journal activity classification (fromDate <= je.date <= toDate)
    let periodOwnerContributions = 0;
    let periodOwnerDistributions = 0;
    let periodOpeningEquityCash = 0;
    let periodInvestingDelta = 0;
    let periodArDelta = 0;
    let periodApDelta = 0;
    let periodSecDepLiabDelta = 0;
    let journalOperatingCash = 0;

    for (const je of relevantJournal) {
      const jeMs = parseUsDate(je.date);
      if (!jeMs || jeMs < fromMs || jeMs > toMs) continue;

      const cashDelta = computeJournalCashDelta(je);

      // Track working-capital changes for Accrual-to-Cash operating reconciliation
      for (const line of je.lines) {
        if (line.accountId === 'asset-ar') {
          periodArDelta = round2(periodArDelta + (line.debit || 0) - (line.credit || 0));
        } else if (line.accountId === 'liab-ap') {
          periodApDelta = round2(periodApDelta + (line.credit || 0) - (line.debit || 0));
        } else if (line.accountId === 'liab-sec-dep') {
          periodSecDepLiabDelta = round2(
            periodSecDepLiabDelta + (line.credit || 0) - (line.debit || 0)
          );
        }
      }

      if (Math.abs(cashDelta) < 0.005) {
        // Pure non-cash accrual entry OR pure cash-to-cash transfer (e.g., Undeposited Funds -> Bank Deposit)
        continue;
      }

      const isInvesting = je.lines.some(
        (l) =>
          l.category === 'asset' &&
          !isCashAssetAccount(l.accountId) &&
          (l.accountId.startsWith('asset-fixed-') ||
            l.accountId.startsWith('asset-capex-') ||
            l.accountId.startsWith('asset-equip-'))
      );

      if (je.source === 'live-owner-equity') {
        if (cashDelta > 0) {
          periodOwnerContributions = round2(periodOwnerContributions + cashDelta);
        } else {
          periodOwnerDistributions = round2(periodOwnerDistributions + cashDelta);
        }
      } else if (je.source === 'live-bank-opening' || je.source === 'reconstructed-opening') {
        periodOpeningEquityCash = round2(periodOpeningEquityCash + cashDelta);
      } else if (isInvesting) {
        periodInvestingDelta = round2(periodInvestingDelta + cashDelta);
      } else {
        journalOperatingCash = round2(journalOperatingCash + cashDelta);
        if (cashDelta > 0) {
          operatingCashReceipts = round2(operatingCashReceipts + cashDelta);
        } else {
          operatingCashDisbursements = round2(operatingCashDisbursements + Math.abs(cashDelta));
        }
      }
    }

    netCashOperating = journalOperatingCash;

    // On Accrual basis, derive explicit indirect-method operating adjustments reconciling
    // Accrual Net Income to Actual Operating Cash Flow (never equating them blindly)
    if (filters.basis === 'Accrual') {
      const arCashAdj = round2(-periodArDelta);
      const apCashAdj = round2(periodApDelta);
      const secDepCashAdj = round2(periodSecDepLiabDelta);
      if (Math.abs(arCashAdj) >= 0.005) {
        operatingAdjustments.push({
          id: 'adj-ar',
          label: 'Change in Accounts Receivable',
          amount: arCashAdj,
        });
      }
      if (Math.abs(apCashAdj) >= 0.005) {
        operatingAdjustments.push({
          id: 'adj-ap',
          label: 'Change in Accounts Payable',
          amount: apCashAdj,
        });
      }
      if (Math.abs(secDepCashAdj) >= 0.005) {
        operatingAdjustments.push({
          id: 'adj-sec-dep',
          label: 'Change in Security Deposit Liability',
          amount: secDepCashAdj,
        });
      }
      // Check if any residual operating timing difference remains (e.g. company-scope expenses)
      const reconciledTotal = round2(
        selectedBasisPnl.netIncome +
          operatingAdjustments.reduce((sum, a) => sum + a.amount, 0)
      );
      const residual = round2(netCashOperating - reconciledTotal);
      if (Math.abs(residual) >= 0.005) {
        operatingAdjustments.push({
          id: 'adj-other-operating',
          label: 'Other operating cash adjustments',
          amount: residual,
        });
      }
    }

    if (Math.abs(periodInvestingDelta) >= 0.005) {
      investingActivities.push({
        id: 'inv-capital',
        label: 'Capital improvements & fixed assets',
        amount: periodInvestingDelta,
      });
      netCashInvesting = periodInvestingDelta;
    }

    if (Math.abs(periodOwnerContributions) >= 0.005) {
      financingActivities.push({
        id: 'fin-owner-contrib',
        label: 'Owner Contributions',
        amount: periodOwnerContributions,
      });
    }
    if (Math.abs(periodOwnerDistributions) >= 0.005) {
      financingActivities.push({
        id: 'fin-owner-dist',
        label: 'Owner Distributions',
        amount: periodOwnerDistributions,
      });
    }
    if (Math.abs(periodOpeningEquityCash) >= 0.005) {
      financingActivities.push({
        id: 'fin-opening-funding',
        label: 'Opening Balance Equity Funding',
        amount: periodOpeningEquityCash,
      });
    }
    netCashFinancing = round2(
      periodOwnerContributions + periodOwnerDistributions + periodOpeningEquityCash
    );
  } else {
    // Unit-subset / Property-Level-only cash flow calculation:
    // Derive prior-period unit cash flows + property-level opening cash (if property-level selected)
    const priorToStr = (() => {
      const prevDay = new Date(fromMs - MS_PER_DAY);
      return `${prevDay.getMonth() + 1}/${prevDay.getDate()}/${prevDay.getFullYear()}`;
    })();

    const priorUnitCashPnl = computeIncomeStatementDetailed(
      properties,
      units,
      leases,
      vendorBills,
      vendors,
      bankTransactions,
      {
        propertyId: filters.propertyId === 'company' ? 'all' : filters.propertyId,
        unitIds: effectiveUnitIds,
        fromDate: '1/1/1970',
        toDate: priorToStr,
        basis: 'Cash',
      },
      { scenarioContext: ctx }
    );

    let openingPropertyLevelCash = 0;
    if (includesPropertyLevel) {
      for (const je of relevantJournal) {
        const jeMs = parseUsDate(je.date);
        if (!jeMs || jeMs >= fromMs) continue;
        if (
          je.source === 'reconstructed-opening' ||
          je.source === 'live-bank-opening' ||
          je.source === 'live-owner-equity'
        ) {
          openingPropertyLevelCash = round2(
            openingPropertyLevelCash + computeJournalCashDelta(je)
          );
        }
      }
    }

    cashPeriodStart = round2(openingPropertyLevelCash + priorUnitCashPnl.netIncome);
    operatingCashReceipts = cashBasisPnl.totalIncome;
    operatingCashDisbursements = cashBasisPnl.totalExpense;
    netCashOperating = cashBasisPnl.netIncome;

    if (filters.basis === 'Accrual') {
      const timingDiff = round2(netCashOperating - selectedBasisPnl.netIncome);
      if (Math.abs(timingDiff) >= 0.005) {
        operatingAdjustments.push({
          id: 'adj-unit-accrual-cash',
          label: 'Accrual-to-cash working capital adjustments',
          amount: timingDiff,
        });
      }
    }

    if (includesPropertyLevel) {
      for (const je of relevantJournal) {
        const jeMs = parseUsDate(je.date);
        if (!jeMs || jeMs < fromMs || jeMs > toMs) continue;
        const cashDelta = computeJournalCashDelta(je);
        if (Math.abs(cashDelta) < 0.005) continue;
        if (je.source === 'live-owner-equity') {
          financingActivities.push({
            id: je.id,
            label: cashDelta > 0 ? 'Owner Contributions' : 'Owner Distributions',
            amount: cashDelta,
          });
          netCashFinancing = round2(netCashFinancing + cashDelta);
        } else if (je.source === 'live-bank-opening' || je.source === 'reconstructed-opening') {
          financingActivities.push({
            id: je.id,
            label: 'Opening Balance Equity Funding',
            amount: cashDelta,
          });
          netCashFinancing = round2(netCashFinancing + cashDelta);
        }
      }
    }
  }

  const netIncome =
    filters.propertyId === 'company' ? netCashOperating : selectedBasisPnl.netIncome;
  const netIncreaseInCash = round2(netCashOperating + netCashInvesting + netCashFinancing);
  const cashPeriodEnd = round2(cashPeriodStart + netIncreaseInCash);
  const bankCashEnding = round2(cashPeriodEnd - undepositedFundsEnding);

  return {
    hasResults: true,
    propertyName,
    periodLabel,
    fromDate,
    toDate,
    basis: filters.basis,
    netIncome,
    netCashOperating,
    netIncreaseInCash,
    cashPeriodStart,
    cashPeriodEnd,
    operatingCashReceipts,
    operatingCashDisbursements,
    operatingAdjustments,
    investingActivities,
    netCashInvesting,
    financingActivities,
    netCashFinancing,
    undepositedFundsEnding,
    bankCashEnding,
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
    scenarioContext?: ScenarioAccountingContext;
  }
): BalanceSheetResult {
  const ctx = resolveScenarioContext(options?.scenarioContext, options?.includeSampleBaseline);
  const allowedProps = new Set(
    filters.propertyId === 'all' ? properties.map((p) => p.id) : [filters.propertyId]
  );

  // Live open tenant AR as of cutoff (for the diagnostic training callout)
  let liveAR = 0;
  if (isValidUsDate(filters.asOfDate)) {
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
    scenarioContext: ctx,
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
  filters: IncomeStatementFilters,
  options?: {
    scenarioContext?: ScenarioAccountingContext;
    includeSampleBaseline?: boolean;
  }
): IncomeStatementByUnitResult {
  const detailed = computeIncomeStatementDetailed(
    properties,
    units,
    leases,
    vendorBills,
    vendors,
    bankTransactions,
    filters,
    options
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
  },
  options?: {
    bankAccounts?: BankAccount[];
    bankDeposits?: BankDeposit[];
    scenarioContext?: ScenarioAccountingContext;
    includeSampleBaseline?: boolean;
  }
): RentalOwnerStatementResult {
  const ctx = resolveScenarioContext(options?.scenarioContext, options?.includeSampleBaseline);
  const prop = properties.find((p) => p.id === filters.propertyId) ?? properties[0];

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
    },
    { scenarioContext: ctx }
  );

  const unpaid = computeUnpaidBillsAsOf(vendorBills, vendors, properties, [], {
    propertySelection: prop.id,
    vendorIds: [],
    asOfDate: filters.toDate,
  });

  // Derive beginning cash & security deposits held from scenario double-entry journal (zero hardcoded prop-sample!)
  const journalEntries = buildDoubleEntryJournal({
    properties,
    leases,
    vendorBills,
    vendors,
    bankAccounts: options?.bankAccounts ?? [],
    bankTransactions,
    bankDeposits: options?.bankDeposits ?? [],
    scenarioContext: ctx,
  });

  const fromMs = parseUsDate(filters.fromDate);
  const toMs = parseUsDate(filters.toDate);
  let beginningCash = 0;
  let securityDepositsHeld = 0;
  let ownerEquityNetCash = 0;

  for (const je of journalEntries) {
    if (je.basis !== 'Both' && je.basis !== filters.basis) continue;
    if (je.scope !== 'property' || je.propertyId !== prop.id) continue;
    const jeMs = parseUsDate(je.date);
    if (!jeMs) continue;

    if (fromMs && jeMs < fromMs) {
      beginningCash = round2(beginningCash + computeJournalCashDelta(je));
    }
    if (fromMs && toMs && jeMs >= fromMs && jeMs <= toMs) {
      if (je.source === 'live-owner-equity' || je.source === 'live-bank-opening') {
        ownerEquityNetCash = round2(ownerEquityNetCash + computeJournalCashDelta(je));
      }
    }
    if (toMs && jeMs <= toMs) {
      for (const line of je.lines) {
        if (line.accountId === 'liab-sec-dep') {
          securityDepositsHeld = round2(
            securityDepositsHeld + (line.credit || 0) - (line.debit || 0)
          );
        }
      }
    }
  }

  const additions = round2(
    pnl.totalIncome + (ownerEquityNetCash > 0 ? ownerEquityNetCash : 0)
  );
  const subtractions = round2(
    pnl.totalExpense + (ownerEquityNetCash < 0 ? Math.abs(ownerEquityNetCash) : 0)
  );
  const endingCash = round2(beginningCash + additions - subtractions);
  const propertyReserve = round2(ctx.propertyReserves[prop.id] ?? 0);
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
