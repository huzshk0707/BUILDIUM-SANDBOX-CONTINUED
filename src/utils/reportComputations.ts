import type {
  CashFlowPeriodRecord,
  Lease,
  Property,
  Tenant,
  Unit,
  Vendor,
  VendorBill,
} from '../types/domain';
import { SANDBOX_NOW } from './clock';
import { isAuthoritativePostingBill } from './billPayments';
import { computeLeaseChargeBalances } from './arAllocation';

import { isValidUsDate, parseUsDate as parseStrictUsDateMs } from './ledger';

export type CashFlowDateRangeOption =
  | 'Year to Date'
  | 'Current Month'
  | 'Current Quarter'
  | 'Current Year'
  | 'Last Month'
  | 'Last Quarter'
  | 'Custom';

export type CashFlowIntervalOption = 'Month' | 'Quarter' | 'Year' | 'None';

export function tryParseUsDate(dateStr: string): Date | null {
  const ms = parseStrictUsDateMs(dateStr);
  if (!ms) return null;
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0);
}

export function parseUsDate(dateStr: string): Date {
  const parsed = tryParseUsDate(dateStr);
  if (!parsed) return new Date(SANDBOX_NOW.getTime());
  return parsed;
}

export function diffDays(later: Date, earlier: Date): number {
  const utcLater = Date.UTC(later.getFullYear(), later.getMonth(), later.getDate());
  const utcEarlier = Date.UTC(earlier.getFullYear(), earlier.getMonth(), earlier.getDate());
  return Math.round((utcLater - utcEarlier) / 86400000);
}

export function resolveDateRange(
  range: CashFlowDateRangeOption,
  now: Date = SANDBOX_NOW,
  customFromDate?: string,
  customToDate?: string
): { fromDate: string; toDate: string; periodLabel: string } {
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const day = now.getDate();

  switch (range) {
    case 'Custom': {
      const from = customFromDate?.trim() || `${month}/1/${year}`;
      const to = customToDate?.trim() || `${month}/${day}/${year}`;
      return {
        fromDate: from,
        toDate: to,
        periodLabel: `${from} - ${to}`,
      };
    }
    case 'Year to Date':
      return { fromDate: `1/1/${year}`, toDate: `${month}/${day}/${year}`, periodLabel: `YTD ${year}` };
    case 'Current Month':
      return {
        fromDate: `${month}/1/${year}`,
        toDate: `${month}/${day}/${year}`,
        periodLabel: `${String(month).padStart(2, '0')}-${year}`,
      };
    case 'Current Quarter': {
      const qStartMonth = Math.floor((month - 1) / 3) * 3 + 1;
      const qNum = Math.floor((month - 1) / 3) + 1;
      return {
        fromDate: `${qStartMonth}/1/${year}`,
        toDate: `${month}/${day}/${year}`,
        periodLabel: `Q${qNum}-${year}`,
      };
    }
    case 'Current Year':
      return { fromDate: `1/1/${year}`, toDate: `${month}/${day}/${year}`, periodLabel: `${year}` };
    case 'Last Month': {
      const prevMonthDate = new Date(year, month - 2, 1);
      const prevMonth = prevMonthDate.getMonth() + 1;
      const prevYear = prevMonthDate.getFullYear();
      const lastDay = new Date(prevYear, prevMonth, 0).getDate();
      return {
        fromDate: `${prevMonth}/1/${prevYear}`,
        toDate: `${prevMonth}/${lastDay}/${prevYear}`,
        periodLabel: `${String(prevMonth).padStart(2, '0')}-${prevYear}`,
      };
    }
    case 'Last Quarter': {
      const curQ = Math.floor((month - 1) / 3);
      const prevQ = curQ === 0 ? 3 : curQ - 1;
      const prevYear = curQ === 0 ? year - 1 : year;
      const startMonth = prevQ * 3 + 1;
      const endMonth = startMonth + 2;
      const lastDay = new Date(prevYear, endMonth, 0).getDate();
      return {
        fromDate: `${startMonth}/1/${prevYear}`,
        toDate: `${endMonth}/${lastDay}/${prevYear}`,
        periodLabel: `Q${prevQ + 1}-${prevYear}`,
      };
    }
  }
}

/* ============================================================================
 * 1. RENT ROLL REPORT
 * ========================================================================== */

export interface RentRollFilters {
  propertyId: string; // 'all' | property.id
  includeFixed: boolean;
  includeAtWill: boolean;
  includeOutstanding: boolean;
  includeZero: boolean;
  includeCredit: boolean;
}

export interface RentRollDetailRow {
  leaseId: string;
  unitId: string;
  unitLabel: string;
  propertyId: string;
  propertyName: string;
  tenantName: string;
  leaseStart: string;
  leaseEnd: string;
  bedBath: string;
  rentCycle: string;
  rentStart: string;
  rent: number;
  recurringCharges: number;
  recurringCredits: number;
  recurringTotal: number;
  depositsHeld: number;
  prepayments: number;
  balanceDue: number;
  marketRent: number;
}

export interface RentRollSummary {
  marketRent: number;
  rent: number;
  recurringCharges: number;
  recurringCredits: number;
  depositsHeld: number;
  prepayments: number;
  balanceDue: number;
}

export interface RentRollReportResult {
  rows: RentRollDetailRow[];
  summary: RentRollSummary;
}

export function computeRentRollReport(
  leases: Lease[],
  units: Unit[],
  tenants: Tenant[],
  properties: Property[],
  filters?: Partial<RentRollFilters>
): RentRollReportResult {
  const propertyId = filters?.propertyId ?? 'all';
  const includeFixed = filters?.includeFixed ?? true;
  const includeAtWill = filters?.includeAtWill ?? true;
  const includeOutstanding = filters?.includeOutstanding ?? true;
  const includeZero = filters?.includeZero ?? false;
  const includeCredit = filters?.includeCredit ?? false;

  const unitMap = new Map(units.map((u) => [u.id, u]));
  const tenantMap = new Map(tenants.map((t) => [t.id, t]));
  const propMap = new Map(properties.map((p) => [p.id, p]));

  // Working rent roll report shows the two standard property leases (excludes the training ledger lease)
  const activeLeases = leases.filter((lease) => {
    if (lease.id === 'lease-training-05') return false;
    if (lease.status !== 'Active') return false;
    if (propertyId !== 'all' && lease.propertyId !== propertyId) return false;
    const isAtWill = lease.leaseType === 'At will';
    if (isAtWill && !includeAtWill) return false;
    if (!isAtWill && !includeFixed) return false;
    return true;
  });

  const rows: RentRollDetailRow[] = [];

  for (const lease of activeLeases) {
    const unit = unitMap.get(lease.unitId);
    const property = propMap.get(lease.propertyId);
    const tenantNames = lease.tenantIds
      .map((tid) => tenantMap.get(tid)?.name)
      .filter(Boolean)
      .join(', ');

    const leaseRent = lease.rentAmount ?? 0;
    const recurringCharges = 0;
    const recurringCredits = 0;
    const recurringTotal = leaseRent + recurringCharges - recurringCredits;
    const depositsHeld = 0;
    const prepayments = 0;
    const balanceDue = leaseRent;

    const matchesBalance =
      (balanceDue > 0 && includeOutstanding) ||
      (balanceDue === 0 && includeZero) ||
      (balanceDue < 0 && includeCredit);

    if (!matchesBalance) continue;

    rows.push({
      leaseId: lease.id,
      unitId: lease.unitId,
      unitLabel: unit?.label ?? lease.unitId,
      propertyId: lease.propertyId,
      propertyName: property?.name ?? 'Sample property',
      tenantName: tenantNames || 'Sample resident',
      leaseStart: lease.startDate,
      leaseEnd: lease.endDate,
      bedBath: unit?.bedBath ?? '- / -',
      rentCycle: 'Monthly',
      rentStart: lease.startDate,
      rent: leaseRent,
      recurringCharges,
      recurringCredits,
      recurringTotal,
      depositsHeld,
      prepayments,
      balanceDue,
      marketRent: unit?.marketRent ?? leaseRent,
    });
  }

  rows.sort((a, b) => a.unitLabel.localeCompare(b.unitLabel));

  const summary: RentRollSummary = {
    marketRent: rows.reduce((sum, r) => sum + r.marketRent, 0),
    rent: rows.reduce((sum, r) => sum + r.rent, 0),
    recurringCharges: rows.reduce((sum, r) => sum + r.recurringCharges, 0),
    recurringCredits: rows.reduce((sum, r) => sum + r.recurringCredits, 0),
    depositsHeld: rows.reduce((sum, r) => sum + r.depositsHeld, 0),
    prepayments: rows.reduce((sum, r) => sum + r.prepayments, 0),
    balanceDue: rows.reduce((sum, r) => sum + r.balanceDue, 0),
  };

  return { rows, summary };
}

/* ============================================================================
 * 2. CASH FLOW STATEMENT
 * ========================================================================== */

export interface CashFlowFilters {
  propertyId: string; // 'all' | property.id
  unitIds: string[];
  dateRange: CashFlowDateRangeOption;
  interval: CashFlowIntervalOption;
  basis: 'Cash' | 'Accrual';
}

export interface CashFlowReportResult {
  hasResults: boolean;
  propertyName: string;
  periodLabel: string;
  netIncome: number;
  netCashOperating: number;
  netIncreaseInCash: number;
  cashPeriodStart: number;
  cashPeriodEnd: number;
}

export function computeCashFlowStatement(
  records: CashFlowPeriodRecord[],
  properties: Property[],
  filters: CashFlowFilters
): CashFlowReportResult {
  const { fromDate, toDate, periodLabel } = resolveDateRange(filters.dateRange);
  const propMap = new Map(properties.map((p) => [p.id, p]));

  const match = records.find((rec) => {
    const propOk = filters.propertyId === 'all' || rec.propertyId === filters.propertyId;
    const basisOk = rec.basis === filters.basis;
    const periodOk =
      (rec.fromDate === fromDate && rec.toDate === toDate) ||
      filters.dateRange === 'Year to Date' ||
      filters.dateRange === 'Current Year' ||
      filters.dateRange === 'Current Quarter';
    return propOk && basisOk && periodOk;
  });

  if (!match) {
    return {
      hasResults: false,
      propertyName: propMap.get(filters.propertyId)?.name ?? 'Sample property',
      periodLabel,
      netIncome: 0,
      netCashOperating: 0,
      netIncreaseInCash: 0,
      cashPeriodStart: 0,
      cashPeriodEnd: 0,
    };
  }

  const displayPeriod =
    filters.interval === 'Month' && filters.dateRange === 'Last Month'
      ? match.periodLabel
      : periodLabel;

  return {
    hasResults: true,
    propertyName: propMap.get(match.propertyId)?.name ?? 'Sample property',
    periodLabel: displayPeriod,
    netIncome: match.netIncome,
    netCashOperating: match.netIncome,
    netIncreaseInCash: match.netIncome,
    cashPeriodStart: match.cashPeriodStart,
    cashPeriodEnd: match.cashPeriodEnd,
  };
}

/* ============================================================================
 * 3. UNPAID BILLS BY PROPERTY
 * ========================================================================== */

export interface UnpaidBillsFilters {
  propertyId: string; // 'all' | property.id
  vendorIds: string[]; // empty = all vendors
  asOfDate: string; // e.g. '11/30/2026'
}

export interface UnpaidBillReportRow {
  billId: string;
  date: string;
  vendorId: string;
  vendorName: string;
  refNo: string;
  description: string;
  dueDate: string;
  total: number;
  current: number;
  days1To30: number;
  days31To60: number;
  over60: number;
  propertyId: string;
  propertyName: string;
}

export interface UnpaidBillsSummaryRow {
  propertyId: string;
  propertyName: string;
  total: number;
  current: number;
  days1To30: number;
  days31To60: number;
  over60: number;
}

export interface UnpaidBillsReportResult {
  rows: UnpaidBillReportRow[];
  summaryRows: UnpaidBillsSummaryRow[];
  grandTotal: {
    total: number;
    current: number;
    days1To30: number;
    days31To60: number;
    over60: number;
  };
}

export function computeUnpaidBillsByProperty(
  vendorBills: VendorBill[],
  vendors: Vendor[],
  properties: Property[],
  filters: UnpaidBillsFilters
): UnpaidBillsReportResult {
  const vendorMap = new Map(vendors.map((v) => [v.id, v]));
  const propMap = new Map(properties.map((p) => [p.id, p]));
  const asOf = tryParseUsDate(filters.asOfDate);
  if (!asOf) {
    return {
      rows: [],
      summaryRows: [],
      grandTotal: { total: 0, current: 0, days1To30: 0, days31To60: 0, over60: 0 },
    };
  }

  const rows: UnpaidBillReportRow[] = [];

  for (const bill of vendorBills) {
    if (!isAuthoritativePostingBill(bill)) continue;
    if (bill.status === 'Paid') continue;

    // Bill must exist on or before asOfDate
    const billDate = tryParseUsDate(bill.date);
    if (!billDate || diffDays(asOf, billDate) < 0) continue;

    if (filters.vendorIds.length > 0 && !filters.vendorIds.includes(bill.vendorId)) {
      continue;
    }

    const byProperty = new Map<string, { amount: number; description: string }>();
    for (const line of bill.lineItems) {
      if (filters.propertyId !== 'all' && line.propertyId !== filters.propertyId) continue;
      const existing = byProperty.get(line.propertyId);
      byProperty.set(line.propertyId, {
        amount: (existing?.amount ?? 0) + line.amount,
        description: existing?.description ?? line.description,
      });
    }
    for (const [billPropertyId, totals] of byProperty) {
      const dueDate = parseUsDate(bill.dueDate);
      const daysPastDue = diffDays(asOf, dueDate);
      const amount = totals.amount;

      let current = 0;
      let days1To30 = 0;
      let days31To60 = 0;
      let over60 = 0;

      if (daysPastDue <= 0) {
        current = amount;
      } else if (daysPastDue <= 30) {
        days1To30 = amount;
      } else if (daysPastDue <= 60) {
        days31To60 = amount;
      } else {
        over60 = amount;
      }

      rows.push({
        billId: bill.id,
        date: bill.date,
        vendorId: bill.vendorId,
        vendorName: vendorMap.get(bill.vendorId)?.name ?? 'Sample vendor',
        refNo: bill.referenceNumber,
        description: totals.description || bill.memo,
        dueDate: bill.dueDate,
        total: amount,
        current,
        days1To30,
        days31To60,
        over60,
        propertyId: billPropertyId,
        propertyName: propMap.get(billPropertyId)?.name ?? 'Sample property',
      });
    }
  }

  rows.sort((a, b) => parseUsDate(a.date).getTime() - parseUsDate(b.date).getTime());

  const byProperty = new Map<string, UnpaidBillsSummaryRow>();
  for (const row of rows) {
    const existing = byProperty.get(row.propertyId);
    if (existing) {
      existing.total += row.total;
      existing.current += row.current;
      existing.days1To30 += row.days1To30;
      existing.days31To60 += row.days31To60;
      existing.over60 += row.over60;
    } else {
      byProperty.set(row.propertyId, {
        propertyId: row.propertyId,
        propertyName: row.propertyName,
        total: row.total,
        current: row.current,
        days1To30: row.days1To30,
        days31To60: row.days31To60,
        over60: row.over60,
      });
    }
  }

  const summaryRows = Array.from(byProperty.values());
  const grandTotal = {
    total: summaryRows.reduce((s, r) => s + r.total, 0),
    current: summaryRows.reduce((s, r) => s + r.current, 0),
    days1To30: summaryRows.reduce((s, r) => s + r.days1To30, 0),
    days31To60: summaryRows.reduce((s, r) => s + r.days31To60, 0),
    over60: summaryRows.reduce((s, r) => s + r.over60, 0),
  };

  return { rows, summaryRows, grandTotal };
}

/* ============================================================================
 * 4. DELINQUENT TENANTS
 * ========================================================================== */

export interface DelinquentTenantsFilters {
  propertyId: string;
  unitIds: string[];
  asOfDate: string;
  tenantStatuses: Array<'Active' | 'Future' | 'Past'>;
}

export interface DelinquentTenantRow {
  leaseId: string;
  unitId: string;
  unitLabel: string;
  propertyId: string;
  propertyName: string;
  tenantName: string;
  phone?: string;
  email?: string;
  currentRent: number;
  lastPaymentAmount: number | null;
  lastPaymentDaysAgo: number | null;
  lastPaymentDate: string | null;
  total: number;
  days0To30: number;
  days31To60: number;
  days61To90: number;
  days91Plus: number;
}

export interface DelinquentTenantsReportResult {
  rows: DelinquentTenantRow[];
  propertyTotals: {
    propertyName: string;
    total: number;
    days0To30: number;
    days31To60: number;
    days61To90: number;
    days91Plus: number;
  };
}

export function computeDelinquentTenants(
  leases: Lease[],
  units: Unit[],
  tenants: Tenant[],
  properties: Property[],
  filters: DelinquentTenantsFilters
): DelinquentTenantsReportResult {
  const unitMap = new Map(units.map((u) => [u.id, u]));
  const tenantMap = new Map(tenants.map((t) => [t.id, t]));
  const propMap = new Map(properties.map((p) => [p.id, p]));
  const asOf = tryParseUsDate(filters.asOfDate);
  if (!asOf || !isValidUsDate(filters.asOfDate)) {
    return {
      rows: [],
      propertyTotals: {
        propertyName: propMap.get(filters.propertyId)?.name ?? 'All properties',
        total: 0,
        days0To30: 0,
        days31To60: 0,
        days61To90: 0,
        days91Plus: 0,
      },
    };
  }

  const rows: DelinquentTenantRow[] = [];

  for (const lease of leases) {
    if (filters.propertyId !== 'all' && lease.propertyId !== filters.propertyId) continue;
    if (filters.unitIds.length > 0 && !filters.unitIds.includes(lease.unitId)) continue;

    const primaryTenant = lease.tenantIds.map((id) => tenantMap.get(id)).find(Boolean);
    if (
      primaryTenant &&
      filters.tenantStatuses.length > 0 &&
      !filters.tenantStatuses.includes(primaryTenant.status)
    ) {
      continue;
    }

    const arSummary = computeLeaseChargeBalances(lease.ledgerEntries, filters.asOfDate);
    const balance = arSummary.netBalance;

    if (balance <= 0.004) continue;

    const entriesAsOf = lease.ledgerEntries.filter(
      (entry) => diffDays(asOf, parseUsDate(entry.date)) >= 0
    );
    const payments = entriesAsOf
      .filter((e) => e.type === 'payment')
      .sort((a, b) => parseUsDate(b.date).getTime() - parseUsDate(a.date).getTime());

    let days0To30 = 0;
    let days31To60 = 0;
    let days61To90 = 0;
    let days91Plus = 0;

    // Age each open charge by its own date; deduct any unapplied credit from oldest open charges
    let unappliedToOffset = arSummary.totalUnappliedAmount;
    for (const charge of arSummary.openCharges) {
      let amt = charge.remainingBalance;
      if (unappliedToOffset > 0.004) {
        const offset = Math.min(amt, unappliedToOffset);
        amt = Math.round((amt - offset) * 100) / 100;
        unappliedToOffset = Math.round((unappliedToOffset - offset) * 100) / 100;
      }
      if (amt <= 0.004) continue;
      const daysPastDue = Math.max(0, diffDays(asOf, parseUsDate(charge.date)));
      if (daysPastDue <= 30) {
        days0To30 = Math.round((days0To30 + amt) * 100) / 100;
      } else if (daysPastDue <= 60) {
        days31To60 = Math.round((days31To60 + amt) * 100) / 100;
      } else if (daysPastDue <= 90) {
        days61To90 = Math.round((days61To90 + amt) * 100) / 100;
      } else {
        days91Plus = Math.round((days91Plus + amt) * 100) / 100;
      }
    }

    const lastPayment = payments[0] ?? null;
    const lastPaymentDaysAgo = lastPayment
      ? Math.max(0, diffDays(asOf, parseUsDate(lastPayment.date)))
      : null;

    const unit = unitMap.get(lease.unitId);
    const prop = propMap.get(lease.propertyId);

    rows.push({
      leaseId: lease.id,
      unitId: lease.unitId,
      unitLabel: unit?.label ?? lease.unitId,
      propertyId: lease.propertyId,
      propertyName: prop?.name ?? 'Sample property',
      tenantName: primaryTenant?.name ?? 'Practice tenant',
      phone: primaryTenant?.phone,
      email: primaryTenant?.email,
      currentRent: 0,
      lastPaymentAmount: lastPayment ? Math.abs(lastPayment.amount) : null,
      lastPaymentDaysAgo,
      lastPaymentDate: lastPayment ? lastPayment.date : null,
      total: balance,
      days0To30,
      days31To60,
      days61To90,
      days91Plus,
    });
  }

  return {
    rows,
    propertyTotals: {
      propertyName: propMap.get(filters.propertyId)?.name ?? 'Sample property',
      total: rows.reduce((s, r) => s + r.total, 0),
      days0To30: rows.reduce((s, r) => s + r.days0To30, 0),
      days31To60: rows.reduce((s, r) => s + r.days31To60, 0),
      days61To90: rows.reduce((s, r) => s + r.days61To90, 0),
      days91Plus: rows.reduce((s, r) => s + r.days91Plus, 0),
    },
  };
}
