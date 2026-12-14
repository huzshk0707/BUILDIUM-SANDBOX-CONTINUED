import type {
  CommunityCalendarEvent,
  ImportedAnnouncementObservation,
  Lease,
  PortalRole,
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
  hasActiveLease: boolean;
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

export interface AsyncAccessContextSnapshot {
  environmentId: string;
  environmentSwitchToken: number;
  portalRole: PortalRole;
  activePortalResidentId: string;
  activePortalOwnerId: string;
}

/**
 * Captures the exact role and environment context before an async document operation
 * (preview, download, attach, share). Must be revalidated after every `await`.
 */
export function captureAsyncAccessContext(state: {
  activeEnvironmentId: string;
  environmentSwitchToken: number;
  portalRole: PortalRole;
  activePortalResidentId: string;
  activePortalOwnerId: string;
}): AsyncAccessContextSnapshot {
  return {
    environmentId: state.activeEnvironmentId,
    environmentSwitchToken: state.environmentSwitchToken,
    portalRole: state.portalRole,
    activePortalResidentId: state.activePortalResidentId,
    activePortalOwnerId: state.activePortalOwnerId,
  };
}

/**
 * Strictly validates that role, active resident/owner identity, environment ID,
 * and environment switch token did not change while an async operation was in flight.
 */
export function isAsyncAccessContextValid(
  captured: AsyncAccessContextSnapshot,
  current: {
    activeEnvironmentId: string;
    environmentSwitchToken: number;
    portalRole: PortalRole;
    activePortalResidentId: string;
    activePortalOwnerId: string;
  }
): boolean {
  if (current.activeEnvironmentId !== captured.environmentId) return false;
  if (current.environmentSwitchToken !== captured.environmentSwitchToken) return false;
  if (current.portalRole !== captured.portalRole) return false;
  if (
    captured.portalRole === 'resident' &&
    current.activePortalResidentId !== captured.activePortalResidentId
  ) {
    return false;
  }
  if (
    captured.portalRole === 'owner' &&
    current.activePortalOwnerId !== captured.activePortalOwnerId
  ) {
    return false;
  }
  return true;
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

/**
 * Active resident leases ONLY (`status === 'Active'`).
 * Used for current property-wide documents, current community calendar events,
 * current announcements, and active resident maintenance request relationships.
 *
 * Local simulator safeguard: where Buildium's exact portal policy for Past/Future leases
 * is unverified in the reference corpus, former and future tenants are conservatively
 * excluded from current property-wide documents, announcements, and community calendars.
 */
export function getResidentActiveLeases(leases: Lease[], tenantId: string): Lease[] {
  if (!tenantId) return [];
  return leases.filter((l) => l.status === 'Active' && l.tenantIds.includes(tenantId));
}

/**
 * Historical & current leases for payment history and balance lookup (`Active` + `Past`).
 * Preserves historical accounting visibility without rewriting past ledgers,
 * while excluding `Draft` and `Future` leases from past payment history.
 */
export function getResidentHistoricalLeases(leases: Lease[], tenantId: string): Lease[] {
  if (!tenantId) return [];
  return leases.filter(
    (l) => (l.status === 'Active' || l.status === 'Past') && l.tenantIds.includes(tenantId)
  );
}

/**
 * Back-compatible alias for active leases (current residency scope).
 * Callers needing historical payment records should use `getResidentHistoricalLeases`.
 */
export function getResidentLeases(leases: Lease[], tenantId: string): Lease[] {
  return getResidentActiveLeases(leases, tenantId);
}

export function getResidentActivePropertyIds(leases: Lease[], tenantId: string): string[] {
  return Array.from(new Set(getResidentActiveLeases(leases, tenantId).map((l) => l.propertyId)));
}

export function getResidentActiveUnitIds(leases: Lease[], tenantId: string): string[] {
  return Array.from(new Set(getResidentActiveLeases(leases, tenantId).map((l) => l.unitId)));
}

export function getResidentPropertyIds(leases: Lease[], tenantId: string): string[] {
  return getResidentActivePropertyIds(leases, tenantId);
}

export function getResidentUnitIds(leases: Lease[], tenantId: string): string[] {
  return getResidentActiveUnitIds(leases, tenantId);
}

/**
 * Computes live resident balance directly from actual historical + active lease ledger entries.
 * Never hardcoded! For TRAINING-05 (Lesson 5 tenant), $1,200.00 charge - $750.00 payment = $450.00.
 */
export function computeResidentBalanceSummary(
  leases: Lease[],
  properties: Property[],
  units: Unit[],
  tenantId: string
): ResidentBalanceSummary {
  const activeLeases = getResidentActiveLeases(leases, tenantId);
  const historicalLeases = getResidentHistoricalLeases(leases, tenantId);
  const primaryLease = activeLeases[0] ?? historicalLeases[0] ?? null;

  let currentBalance = 0;
  let totalCharges = 0;
  let totalPayments = 0;

  for (const lease of historicalLeases) {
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
    hasActiveLease: activeLeases.length > 0,
  };
}

/**
 * Historical + active payment history for a resident (Active and Past leases).
 */
export function getResidentPaymentHistory(
  leases: Lease[],
  tenantId: string
): ResidentPaymentHistoryItem[] {
  const historicalLeases = getResidentHistoricalLeases(leases, tenantId);
  const items: ResidentPaymentHistoryItem[] = [];

  for (const lease of historicalLeases) {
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
 * Current property-wide document isolation (Phase 6.1 tightened):
 * - Only returns files explicitly shared with `Tenants` (`sharedWithTenants === true`)
 * - Scoped strictly to properties where this resident currently has an `Active` lease
 *   (former `Past` and `Future` tenants do NOT receive current property-wide documents)
 * - Excludes metadata-only observations without durable bytes and staff-only files
 */
export function getResidentVisibleFiles(
  propertyFiles: PropertyFile[],
  leases: Lease[],
  tenantId: string
): PropertyFile[] {
  const activePropertyIds = new Set(getResidentActivePropertyIds(leases, tenantId));
  if (activePropertyIds.size === 0) return [];
  return propertyFiles.filter((file) => {
    if (file.isMetadataOnlySnapshot) return false;
    if (!file.sharedWithTenants) return false;
    if (!file.propertyId || !activePropertyIds.has(file.propertyId)) return false;
    return true;
  });
}

/**
 * Resident requests isolation (Phase 6.1 hardened):
 * - Strictly requires `task.taskType === 'Resident request'` (never exposes staff To-dos,
 *   Owner requests, Contact requests, or Unknown task types).
 * - Strictly requires an explicit, non-empty `task.requesterId === tenantId`
 *   (missing or unknown requester IDs NEVER grant access to any occupant).
 * - Rejects explicit non-resident requester types (`owner`, `contact`).
 * - Strictly requires a valid active resident lease relationship matching `task.propertyId`,
 *   and when `task.unitId` is present, matching that exact `(propertyId, unitId)` active lease.
 * - Prevents exposure across properties, across units, or between former and current occupants
 *   of the same unit.
 */
export function getResidentVisibleRequests(
  tasks: TaskItem[],
  leases: Lease[],
  tenantId: string
): TaskItem[] {
  const trimmedTenantId = (tenantId ?? '').trim();
  if (!trimmedTenantId) return [];

  const activeLeases = getResidentActiveLeases(leases, trimmedTenantId);
  if (activeLeases.length === 0) return [];

  return tasks.filter((task) => {
    // 1. Task type must strictly be Resident request
    if (task.taskType !== 'Resident request') return false;

    // 2. Requester identity must explicitly match this tenant (missing/unknown requester never grants access)
    const reqId = (task.requesterId ?? '').trim();
    if (!reqId || reqId !== trimmedTenantId) return false;

    // 3. Reject non-resident requester types if present
    if (task.requesterType && task.requesterType !== 'resident') return false;

    // 4. Property/unit location must match an active lease held by this resident
    if (!task.propertyId) return false;

    if (task.unitId) {
      return activeLeases.some(
        (lease) => lease.propertyId === task.propertyId && lease.unitId === task.unitId
      );
    }

    return activeLeases.some((lease) => lease.propertyId === task.propertyId);
  });
}

/**
 * Current Community calendar isolation (Phase 6.1 tightened):
 * Only community calendar events scoped to properties where the resident holds an `Active` lease.
 * Former (`Past`) and `Future` tenants do not receive current community calendar events.
 */
export function getResidentVisibleCalendarEvents(
  events: CommunityCalendarEvent[],
  leases: Lease[],
  tenantId: string
): CommunityCalendarEvent[] {
  const activePropertyIds = new Set(getResidentActivePropertyIds(leases, tenantId));
  if (activePropertyIds.size === 0) return [];
  return events.filter(
    (ev) => !ev.isPreviewOnly && ev.propertyId !== null && activePropertyIds.has(ev.propertyId)
  );
}

/**
 * Current Announcements isolation (Phase 6.1 local simulator safeguard):
 * Only residents with at least one `Active` lease receive current announcements.
 * Former (`Past`) and `Future` tenants receive an empty list.
 */
export function getResidentVisibleAnnouncements(
  announcements: ImportedAnnouncementObservation[],
  leases: Lease[],
  tenantId: string
): ImportedAnnouncementObservation[] {
  const activeLeases = getResidentActiveLeases(leases, tenantId);
  if (activeLeases.length === 0) return [];
  return announcements;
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

/**
 * Async post-await revalidation helper for resident document retrieval.
 * Verifies role, environment, switch token, resident identity, and that the file is
 * still actively shared and authorized for this resident after async binary loading completes.
 */
export function revalidateResidentDocumentAfterAwait(
  captured: AsyncAccessContextSnapshot,
  currentState: {
    activeEnvironmentId: string;
    environmentSwitchToken: number;
    portalRole: PortalRole;
    activePortalResidentId: string;
    activePortalOwnerId: string;
    propertyFiles: PropertyFile[];
    leases: Lease[];
  },
  fileId: string
): { ok: true; file: PropertyFile } | { ok: false; reason: string } {
  if (captured.portalRole !== 'resident' || !isAsyncAccessContextValid(captured, currentState)) {
    return {
      ok: false,
      reason: 'Document operation cancelled because the active role, resident, or environment changed.',
    };
  }
  const allowed = getResidentVisibleFiles(
    currentState.propertyFiles,
    currentState.leases,
    captured.activePortalResidentId
  );
  const stillAuthorized = allowed.find((f) => f.id === fileId);
  if (!stillAuthorized) {
    return {
      ok: false,
      reason: 'Access revoked: this document is no longer authorized for the active resident.',
    };
  }
  return { ok: true, file: stillAuthorized };
}

/**
 * Async post-await revalidation helper for rental owner document retrieval.
 */
export function revalidateOwnerDocumentAfterAwait(
  captured: AsyncAccessContextSnapshot,
  currentState: {
    activeEnvironmentId: string;
    environmentSwitchToken: number;
    portalRole: PortalRole;
    activePortalResidentId: string;
    activePortalOwnerId: string;
    rentalOwners: RentalOwner[];
    propertyFiles: PropertyFile[];
    sharedOwnerFiles: SharedOwnerFile[];
  },
  fileId: string,
  kind: 'shared-report' | 'property-file'
): { ok: true } | { ok: false; reason: string } {
  if (captured.portalRole !== 'owner' || !isAsyncAccessContextValid(captured, currentState)) {
    return {
      ok: false,
      reason: 'Document operation cancelled because the active role, owner, or environment changed.',
    };
  }
  if (kind === 'shared-report') {
    const allowed = getOwnerVisibleSharedReports(
      currentState.sharedOwnerFiles,
      currentState.rentalOwners,
      captured.activePortalOwnerId
    );
    if (!allowed.some((f) => f.id === fileId)) {
      return {
        ok: false,
        reason: 'Access revoked: this shared report is no longer authorized for the active owner.',
      };
    }
    return { ok: true };
  }
  const allowedProps = getOwnerVisiblePropertyFiles(
    currentState.propertyFiles,
    currentState.rentalOwners,
    captured.activePortalOwnerId
  );
  if (!allowedProps.some((f) => f.id === fileId)) {
    return {
      ok: false,
      reason: 'Access revoked: this property file is no longer shared with the active owner.',
    };
  }
  return { ok: true };
}
