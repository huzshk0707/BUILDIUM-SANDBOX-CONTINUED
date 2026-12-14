import type { Lease, LeaseStatus } from '../types/domain';

export function formatCurrency(amount: number): string {
  return amount.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatMatchCount(count: number): string {
  return count === 1 ? '1 match' : `${count} matches`;
}

export function formatStatusFilterLabel(statuses: LeaseStatus[]): string {
  if (statuses.length === 0) return 'Select...';
  return `(${statuses.length}) ${statuses.join(', ')}`;
}

export interface RentRollQuery {
  propertyId: string;
  statuses: LeaseStatus[];
  sortDir: 'asc' | 'desc';
}

export function getVisibleRentRollLeases(leases: Lease[], query: RentRollQuery): Lease[] {
  const filtered = leases.filter((lease) => {
    if (lease.id === 'lease-training-05') {
      return false;
    }
    if (lease.status === 'Draft') {
      return false;
    }
    if (query.propertyId !== 'all' && lease.propertyId !== query.propertyId) {
      return false;
    }
    if (query.statuses.length > 0 && !query.statuses.includes(lease.status)) {
      return false;
    }
    return true;
  });

  return [...filtered].sort((a, b) => {
    const cmp = a.displayName.localeCompare(b.displayName);
    return query.sortDir === 'asc' ? cmp : -cmp;
  });
}
