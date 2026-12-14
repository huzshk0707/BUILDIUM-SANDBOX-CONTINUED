import type {
  CommunityCalendarEvent,
  Lease,
  Property,
  PropertyFile,
  RentalOwner,
  SharedOwnerFile,
  TaskItem,
  Tenant,
  Unit,
} from '../types/domain';
import { computeCurrentBalance, computeRunningLedger } from './ledger';
import { computeFileSharingDisplay } from './emailDrafts';

export interface ResidentBalanceSummary {
  currentBalance: number;
  totalCharges: number;
  totalPayments: number;
  primaryLease: Lease | null;
  primaryProperty: Property | null;
  primaryUnit: Unit | null;
}

export interface ResidentPaymentHistoryItem {
  id: string;
  leaseId: string;
  date: string;
  type: 'charge' | 'payment';
  title: string;
  memo: string;
  paymentMethod?: string;
  signedAmount: number;
  runningBalance: number;
}

/**
 * Strictly validates that the requested resident ID exists in the active environment.
 * NEVER falls back to another resident when an invalid or unauthorized ID is supplied.
 */
export function resolveAuthorizedResident(
  tenants: Tenant[],
  residentId: string | null | undefined
): Tenant | null {
  if (!residentId) return null;
  return tenants.find((t) => t.id === residentId) ?? null;
}

export function resolveAuthorizedOwner(
  owners: RentalOwner[],
  ownerId: string | null | undefined
): RentalOwner | null {
  if (!ownerId) return null;
  return owners.find((o) => o.id === ownerId) ?? null;
}

export function getResidentLeases(leases: Lease[], tenantId: string): Lease[] {
  if (!tenantId) return [];
  return leases.filter((l) => l.status !== 'Draft' && l.tenantIds.includes(tenantId));
}

export function getResidentPropertyIds(leases: Lease[], tenantId: string): string[] {
  return Array.from(new Set(getResidentLeases(leases, tenantId).map((l) => l.propertyId)));
}

export function getResidentUnitIds(leases: Lease[], tenantId: string): string[] {
  return Array.from(new Set(getResidentLeases(leases, tenantId).map((l) => l.unitId)));
}

/**
 * Computes live resident balance directly from actual lease ledger entries (never hardcoded!).
 * For TRAINING-05 (Lesson 5 tenant), $1,200.00 charge - $750.00 payment = $450.00.
 */
export function computeResidentBalanceSummary(
  leases: Lease[],
  properties: Property[],
  units: Unit[],
  tenantId: string
): ResidentBalanceSummary {
  const residentLeases = getResidentLeases(leases, tenantId);
  const primaryLease =
    residentLeases.find((l) => l.status === 'Active') ?? residentLeases[0] ?? null;

  let currentBalance = 0;
  let totalCharges = 0;
  let totalPayments = 0;

  for (const lease of residentLeases) {
    currentBalance += computeCurrentBalance(lease.ledgerEntries);
    for (const entry of lease.ledgerEntries) {
      if (entry.type === 'charge') {
        totalCharges += Math.abs(entry.amount);
      } else {
        totalPayments += Math.abs(entry.amount);
      }
    }
  }

  const primaryProperty = primaryLease
    ? properties.find((p) => p.id === primaryLease.propertyId) ?? null
    : null;
  const primaryUnit = primaryLease
    ? units.find((u) => u.id === primaryLease.unitId) ?? null
    : null;

  return {
    currentBalance: Math.round(currentBalance * 100) / 100,
    totalCharges: Math.round(totalCharges * 100) / 100,
    totalPayments: Math.round(totalPayments * 100) / 100,
    primaryLease,
    primaryProperty,
    primaryUnit,
  };
}

export function getResidentPaymentHistory(
  leases: Lease[],
  tenantId: string
): ResidentPaymentHistoryItem[] {
  const residentLeases = getResidentLeases(leases, tenantId);
  const items: ResidentPaymentHistoryItem[] = [];

  for (const lease of residentLeases) {
    // Display newest first like Buildium Resident Center Payments > History (09-resident-payments-history-450.png)
    const rows = computeRunningLedger(lease.ledgerEntries, 'desc');
    for (const row of rows) {
      const tx = row.transaction;
      items.push({
        id: tx.id,
        leaseId: lease.id,
        date: tx.date,
        type: tx.type,
        title: tx.type === 'payment' ? 'Payment' : 'Charge',
        memo: tx.type === 'payment' ? tx.paymentMethod || tx.memo : tx.memo,
        paymentMethod: tx.paymentMethod,
        signedAmount: tx.amount,
        runningBalance: row.runningBalance,
      });
    }
  }

  return items;
}

/**
 * Resident document isolation:
 * - Only returns files explicitly shared with `Tenants` (`sharedWithTenants === true`)
 * - Scoped strictly to properties where this resident has a lease
 * - Excludes metadata-only observations without durable bytes and staff-only files
 */
export function getResidentVisibleFiles(
  propertyFiles: PropertyFile[],
  leases: Lease[],
  tenantId: string
): PropertyFile[] {
  const propertyIds = new Set(getResidentPropertyIds(leases, tenantId));
  if (propertyIds.size === 0) return [];
  return propertyFiles.filter((file) => {
    if (file.isMetadataOnlySnapshot) return false;
    if (!file.sharedWithTenants) return false;
    if (!file.propertyId || !propertyIds.has(file.propertyId)) return false;
    return true;
  });
}

/**
 * Resident requests isolation:
 * - Only returns tasks explicitly requested by this resident (`requesterId === tenantId`),
 *   or resident requests tied specifically to this resident's exact unit & property.
 * - Never exposes staff To-dos, owner requests, or other tenants' requests.
 */
export function getResidentVisibleRequests(
  tasks: TaskItem[],
  leases: Lease[],
  tenantId: string
): TaskItem[] {
  const residentPropertyIds = new Set(getResidentPropertyIds(leases, tenantId));
  const residentUnitIds = new Set(getResidentUnitIds(leases, tenantId));
  if (residentPropertyIds.size === 0) return [];

  return tasks.filter((task) => {
    if (task.requesterId === tenantId) return true;
    if (
      task.taskType === 'Resident request' &&
      task.propertyId &&
      residentPropertyIds.has(task.propertyId) &&
      task.unitId &&
      residentUnitIds.has(task.unitId) &&
      (!task.requesterId || task.requesterId === tenantId)
    ) {
      return true;
    }
    return false;
  });
}

/**
 * Resident calendar events isolation:
 * Only community calendar events scoped to the resident's property (never staff tasks/work orders).
 */
export function getResidentVisibleCalendarEvents(
  events: CommunityCalendarEvent[],
  leases: Lease[],
  tenantId: string
): CommunityCalendarEvent[] {
  const residentPropertyIds = new Set(getResidentPropertyIds(leases, tenantId));
  if (residentPropertyIds.size === 0) return [];
  return events.filter(
    (ev) => !ev.isPreviewOnly && ev.propertyId !== null && residentPropertyIds.has(ev.propertyId)
  );
}

/**
 * Rental owner file isolation:
 * - Shared reports (`SharedOwnerFile`) scoped strictly to `ownerId` and `owner.propertyIds`
 * - Property files (`PropertyFile`) explicitly toggled `sharedWithOwners === true` and belonging to `owner.propertyIds`
 * - Strictly excludes staff-only files, unshared files, metadata-only observations, and other owners' properties.
 */
export function getOwnerVisibleSharedReports(
  sharedOwnerFiles: SharedOwnerFile[],
  owners: RentalOwner[],
  ownerId: string
): SharedOwnerFile[] {
  const owner = resolveAuthorizedOwner(owners, ownerId);
  if (!owner) return [];
  const allowedProps = new Set(owner.propertyIds);

  return sharedOwnerFiles.filter((file) => {
    if (file.isStaffOnly) return false;
    if (file.ownerId !== owner.id) return false;
    if (!allowedProps.has(file.propertyId)) return false;
    if (
      file.authorizedPropertyIds &&
      file.authorizedPropertyIds.some((pid) => !allowedProps.has(pid))
    ) {
      return false;
    }
    return true;
  });
}

export function getOwnerVisiblePropertyFiles(
  propertyFiles: PropertyFile[],
  owners: RentalOwner[],
  ownerId: string
): PropertyFile[] {
  const owner = resolveAuthorizedOwner(owners, ownerId);
  if (!owner) return [];
  const allowedProps = new Set(owner.propertyIds);

  return propertyFiles.filter((file) => {
    if (file.isMetadataOnlySnapshot) return false;
    if (!file.sharedWithOwners) return false;
    if (!file.propertyId || !allowedProps.has(file.propertyId)) return false;
    return computeFileSharingDisplay(file).includes('Rental owners');
  });
}
