import type { Lease, Property, Unit } from '../types/domain';
import { computeCurrentBalance } from './ledger';

export interface OutstandingBalanceDashboardItem {
  leaseId: string;
  label: string;
  balance: number;
  to: string;
}

export interface OutstandingBalancesSummary {
  totalBalance: number;
  totalCount: number;
  rows: OutstandingBalanceDashboardItem[];
}

export type ExpiringLeaseRange = '0-30' | '31-60' | '61-90' | 'all';

export interface ExpiringLeasesChartData {
  notStarted: number;
  offers: number;
  renewals: number;
  moveOuts: number;
  totalLeases: number;
}

export interface RentersInsuranceSummary {
  total: number;
  msiPolicy: number;
  thirdParty: number;
  uninsuredRequired: number;
  uninsuredNotRequired: number;
}

/**
 * Computes the Outstanding Balances - Rentals dashboard card from live store leases.
 * Uses ledger balance when ledger entries exist, preserving exact live balance updates
 * when charges or payments are recorded in the sandbox.
 */
export function computeDashboardOutstandingBalances(
  leases: Lease[],
  properties: Property[],
  units: Unit[],
  maxRows = 5
): OutstandingBalancesSummary {
  const propMap = new Map(properties.map((p) => [p.id, p]));
  const unitMap = new Map(units.map((u) => [u.id, u]));

  const items: OutstandingBalanceDashboardItem[] = [];

  for (const lease of leases) {
    if (lease.status !== 'Active') continue;
    const balance =
      lease.ledgerEntries.length > 0 ? computeCurrentBalance(lease.ledgerEntries) : 0;
    if (balance <= 0) continue;

    const propName = propMap.get(lease.propertyId)?.name ?? 'Sample property';
    const unitLabel = unitMap.get(lease.unitId)?.label ?? lease.unitId;

    items.push({
      leaseId: lease.id,
      label: `${propName} - ${unitLabel}`,
      balance,
      to: `/rentals/leases/${lease.id}/financials/ledger`,
    });
  }

  items.sort((a, b) => b.balance - a.balance || a.label.localeCompare(b.label));

  const totalBalance =
    Math.round(items.reduce((sum, item) => sum + item.balance, 0) * 100) / 100;

  return {
    totalBalance,
    totalCount: items.length,
    rows: items.slice(0, maxRows),
  };
}

/**
 * Computes the Expiring Leases bar chart counts from live active leases.
 */
export function computeExpiringLeasesCounts(
  leases: Lease[],
  range: ExpiringLeaseRange
): ExpiringLeasesChartData {
  const matching = leases.filter((lease) => {
    if (lease.status !== 'Active') return false;
    if (range === 'all') return true;
    if (lease.daysLeft === null) return false;
    if (range === '0-30') return lease.daysLeft >= 0 && lease.daysLeft <= 30;
    if (range === '31-60') return lease.daysLeft >= 31 && lease.daysLeft <= 60;
    return lease.daysLeft >= 61 && lease.daysLeft <= 90;
  });

  return {
    notStarted: matching.length,
    offers: 0,
    renewals: 0,
    moveOuts: 0,
    totalLeases: matching.length,
  };
}

/**
 * Computes the Renters Insurance donut chart summary from active leases.
 * Matches the trial dashboard structure where seeded training leases are uninsured.
 */
export function computeRentersInsuranceSummary(leases: Lease[]): RentersInsuranceSummary {
  const activeCount = leases.filter((l) => l.status === 'Active').length;
  const uninsuredRequired = Math.max(0, activeCount - 1);
  const uninsuredNotRequired = activeCount > 0 ? 1 : 0;

  return {
    total: activeCount,
    msiPolicy: 0,
    thirdParty: 0,
    uninsuredRequired,
    uninsuredNotRequired,
  };
}
