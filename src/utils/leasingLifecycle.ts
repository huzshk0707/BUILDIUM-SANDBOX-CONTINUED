import type {
  Applicant,
  Lease,
  LeaseType,
  MoveOutRecord,
  Property,
  RenewalOffer,
  RenewalOfferStatus,
  Tenant,
  Unit,
  VacancyComment,
} from '../types/domain';

const SANDBOX_NOW = new Date(2026, 11, 9);

/**
 * Strict US date parser (M/D/YYYY or MM/DD/YYYY).
 * Rejects malformed strings, out-of-range months/days, and calendar rollovers like 2/30/2026.
 */
export function parseStrictUsDate(str: string): Date | null {
  const trimmed = str.trim();
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(trimmed);
  if (!match) return null;
  const month = Number(match[1]);
  const day = Number(match[2]);
  const year = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 1900 || year > 2100) {
    return null;
  }
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

function parseUsDate(str: string): Date | null {
  return parseStrictUsDate(str);
}

/**
 * Exact 5 Buildium renewal offer statuses verified in PR #13 (09-update-offer-status-modal.png).
 */
export const RENEWAL_OFFER_STATUS_OPTIONS: RenewalOfferStatus[] = [
  'Waiting response',
  'Not sent',
  'Review needed',
  'Accepted',
  'Declined',
];

/**
 * Exact 8 Buildium Days left buckets from 241+ days through Expired
 * verified in Lesson 13 (01-renewals.png) and PR #13, plus 'all', 'no-end-date',
 * and legacy '121-plus' compatibility alias.
 */
export type EightDaysLeftBucket =
  | '241-plus'
  | '181-240'
  | '121-180'
  | '91-120'
  | '61-90'
  | '31-60'
  | '0-30'
  | 'expired';

export type DaysLeftBucket =
  | 'all'
  | EightDaysLeftBucket
  | 'no-end-date'
  | '121-plus';

export const EIGHT_DAYS_LEFT_BUCKETS: Array<{ value: EightDaysLeftBucket; label: string }> = [
  { value: '241-plus', label: '241+ days' },
  { value: '181-240', label: '181-240 days' },
  { value: '121-180', label: '121-180 days' },
  { value: '91-120', label: '91-120 days' },
  { value: '61-90', label: '61-90 days' },
  { value: '31-60', label: '31-60 days' },
  { value: '0-30', label: '0-30 days' },
  { value: 'expired', label: 'Expired' },
];

export const DAYS_LEFT_BUCKET_OPTIONS: Array<{ value: DaysLeftBucket; label: string }> = [
  { value: 'all', label: '(8) 241+ days, 181-240 days...' },
  ...EIGHT_DAYS_LEFT_BUCKETS,
  { value: 'no-end-date', label: 'No end date (At-will)' },
];

/**
 * Formats a unit street address by automatically appending `- <unitLabel>` to the property's
 * street address (observed Buildium Add Unit behavior in Lesson 14).
 */
export function buildUnitStreetAddress(propertyStreetAddress: string, unitLabel: string): string {
  const base = propertyStreetAddress.trim();
  const unit = unitLabel.trim();
  if (!base) return unit;
  if (!unit) return base;
  return `${base} - ${unit}`;
}

export function buildFullUnitAddress(property: Property, unitLabel: string): string {
  const street = property.streetAddress
    ? buildUnitStreetAddress(property.streetAddress, unitLabel)
    : property.address
      ? (() => {
          const parts = property.address.split(',');
          const head = buildUnitStreetAddress(parts[0] ?? '', unitLabel);
          return parts.length > 1 ? `${head},${parts.slice(1).join(',')}` : head;
        })()
      : unitLabel;

  if (property.streetAddress) {
    const cityStateZip = [
      property.city,
      [property.state, property.postalCode].filter(Boolean).join(' '),
    ]
      .filter(Boolean)
      .join(', ');
    return cityStateZip ? `${street}, ${cityStateZip}` : street;
  }
  return street;
}

export function formatUsDateFromDate(d: Date): string {
  return `${d.getMonth() + 1}/${d.getDate()}/${d.getFullYear()}`;
}

export function formatFriendlyDate(usDate: string): string {
  if (!usDate || usDate === 'At will') return '—';
  const parsed = parseUsDate(usDate);
  if (!parsed) return usDate;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

/**
 * Computes integer days left from referenceDate (defaults to SANDBOX_NOW = 12/9/2026)
 * until a lease's endDate. Returns null for At-will / blank end dates.
 */
export function computeLeaseDaysLeft(
  lease: Pick<Lease, 'endDate' | 'leaseType' | 'daysLeft'>,
  referenceDate: Date = SANDBOX_NOW
): number | null {
  if (lease.leaseType === 'At will' || !lease.endDate || lease.endDate === 'At will') {
    return null;
  }
  const end = parseUsDate(lease.endDate);
  if (!end) return lease.daysLeft;
  const refUtc = Date.UTC(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  const endUtc = Date.UTC(end.getFullYear(), end.getMonth(), end.getDate());
  return Math.round((endUtc - refUtc) / (1000 * 60 * 60 * 24));
}

export function matchesDaysLeftBucket(
  daysLeft: number | null,
  bucket: DaysLeftBucket
): boolean {
  if (bucket === 'all') return true;
  if (bucket === 'no-end-date') return daysLeft === null;
  if (daysLeft === null) return false;
  switch (bucket) {
    case 'expired':
      return daysLeft < 0;
    case '0-30':
      return daysLeft >= 0 && daysLeft <= 30;
    case '31-60':
      return daysLeft >= 31 && daysLeft <= 60;
    case '61-90':
      return daysLeft >= 61 && daysLeft <= 90;
    case '91-120':
      return daysLeft >= 91 && daysLeft <= 120;
    case '121-180':
      return daysLeft >= 121 && daysLeft <= 180;
    case '181-240':
      return daysLeft >= 181 && daysLeft <= 240;
    case '241-plus':
      return daysLeft >= 241;
    case '121-plus':
      return daysLeft >= 121;
  }
}

/**
 * Computes the end date for a Fixed / Fixed w/rollover renewal offer given startDate and durationMonths.
 * Returns empty string for At-will offers (where Duration and End Date are disabled in Buildium).
 */
export function computeOfferEndDate(
  startDate: string,
  leaseType: LeaseType,
  durationMonths: number | null
): string {
  if (leaseType === 'At will' || !durationMonths || durationMonths <= 0) {
    return '';
  }
  const start = parseUsDate(startDate);
  if (!start) return '';
  const end = new Date(start.getFullYear(), start.getMonth() + durationMonths, start.getDate() - 1);
  return formatUsDateFromDate(end);
}

/**
 * Computes the day after an existing lease's endDate as default renewal start date.
 */
export function computeNextDayUsDate(usDate: string, fallback = '1/1/2027'): string {
  const parsed = parseUsDate(usDate);
  if (!parsed) return fallback;
  const next = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate() + 1);
  return formatUsDateFromDate(next);
}

/**
 * Prospect validation (Lesson 11): Buildium requires at least an email address OR a phone number.
 */
export function validateProspectContact(email?: string, phone?: string): {
  valid: boolean;
  error?: string;
} {
  const hasEmail = Boolean(email && email.trim().length > 0);
  const hasPhone = Boolean(phone && phone.trim().length > 0);
  if (!hasEmail && !hasPhone) {
    return {
      valid: false,
      error: 'Please enter either an email address or a phone number for this prospect.',
    };
  }
  if (hasEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email!.trim())) {
    return {
      valid: false,
      error: 'Please enter a valid email address.',
    };
  }
  return { valid: true };
}

/**
 * Applicant creation rule (Lesson 11): When email and phone are both blank,
 * "Email link to online rental application" must be disabled.
 */
export function canSendOnlineApplicationLink(email?: string, phone?: string): boolean {
  return Boolean(email?.trim()) || Boolean(phone?.trim());
}

/**
 * Builds canonical participant identity key using explicit IDs (never display names).
 */
function buildParticipantIdentityKey(candidate: {
  tenantIds?: string[];
  applicantIds?: string[];
}): string {
  const tenantTokens = [...(candidate.tenantIds ?? [])].sort().map((id) => `t:${id}`);
  const appTokens = [...(candidate.applicantIds ?? [])].sort().map((id) => `a:${id}`);
  return [...tenantTokens, ...appTokens].join(',');
}

/**
 * Duplicate draft lease guard (PR #12 + Phase 4.1 ID-based identity):
 * Prevents accidentally creating duplicate unsigned Draft leases for the same unit,
 * start date, end date, and explicit participant IDs (never matching by name).
 */
export function hasDuplicateDraftLease(
  leases: Lease[],
  candidate: {
    unitId: string;
    startDate: string;
    endDate: string;
    tenantIds: string[];
    applicantIds?: string[];
  }
): boolean {
  const candKey = buildParticipantIdentityKey(candidate);
  return leases.some((lease) => {
    if (lease.status !== 'Draft') return false;
    if (lease.unitId !== candidate.unitId) return false;
    if (lease.startDate.trim() !== candidate.startDate.trim()) return false;
    if (lease.endDate.trim() !== candidate.endDate.trim()) return false;
    const existingKey = buildParticipantIdentityKey(lease);
    return existingKey === candKey;
  });
}

function leasesOverlap(
  a: Pick<Lease, 'startDate' | 'endDate' | 'leaseType'>,
  b: Pick<Lease, 'startDate' | 'endDate' | 'leaseType'>
): boolean {
  const aStart = parseStrictUsDate(a.startDate);
  const bStart = parseStrictUsDate(b.startDate);
  if (!aStart || !bStart) return false;

  const aEnd =
    a.leaseType === 'At will' || !a.endDate || a.endDate === 'At will'
      ? Number.POSITIVE_INFINITY
      : (parseStrictUsDate(a.endDate)?.getTime() ?? Number.POSITIVE_INFINITY);
  const bEnd =
    b.leaseType === 'At will' || !b.endDate || b.endDate === 'At will'
      ? Number.POSITIVE_INFINITY
      : (parseStrictUsDate(b.endDate)?.getTime() ?? Number.POSITIVE_INFINITY);

  return aStart.getTime() <= bEnd && bStart.getTime() <= aEnd;
}

/**
 * Atomic lease validation (Phase 4.1):
 * Runs BEFORE creating any tenant, applicant, or lease record so rejected submissions
 * leave zero orphaned records behind.
 */
export function validateLeaseProposal(
  lease: Lease,
  context: {
    properties: Property[];
    units: Unit[];
    leases: Lease[];
  }
): { valid: boolean; error?: string } {
  const property = context.properties.find((p) => p.id === lease.propertyId);
  if (!property) {
    return { valid: false, error: 'Selected property was not found.' };
  }
  const unit = context.units.find((u) => u.id === lease.unitId);
  if (!unit) {
    return { valid: false, error: 'Selected unit was not found.' };
  }
  if (unit.propertyId !== lease.propertyId) {
    return {
      valid: false,
      error: 'Selected unit does not belong to the selected property.',
    };
  }

  const parsedStart = parseStrictUsDate(lease.startDate);
  if (!parsedStart) {
    return {
      valid: false,
      error: 'Start date must be a valid calendar date in MM/DD/YYYY format.',
    };
  }

  if (lease.leaseType !== 'At will') {
    const parsedEnd = parseStrictUsDate(lease.endDate);
    if (!parsedEnd) {
      return {
        valid: false,
        error: 'End date must be a valid calendar date in MM/DD/YYYY format for Fixed leases.',
      };
    }
    if (parsedEnd.getTime() < parsedStart.getTime()) {
      return {
        valid: false,
        error: 'End date cannot be earlier than the lease start date.',
      };
    }
  }

  if (
    lease.rentAmount === null ||
    !Number.isFinite(lease.rentAmount) ||
    lease.rentAmount < 0
  ) {
    return {
      valid: false,
      error: 'Monthly rent must be a valid non-negative amount.',
    };
  }

  if (
    lease.securityDeposit !== undefined &&
    (!Number.isFinite(lease.securityDeposit) || lease.securityDeposit < 0)
  ) {
    return {
      valid: false,
      error: 'Security deposit must be a valid non-negative amount.',
    };
  }

  const totalParticipants =
    (lease.tenantIds?.length ?? 0) +
    (lease.applicantIds?.length ?? 0) +
    (lease.cosignerIds?.length ?? 0) +
    (lease.participants?.length ?? 0);
  if (totalParticipants === 0) {
    return {
      valid: false,
      error: 'At least one tenant or applicant must be attached to the lease.',
    };
  }

  if (
    lease.status === 'Draft' &&
    hasDuplicateDraftLease(context.leases, {
      unitId: lease.unitId,
      startDate: lease.startDate,
      endDate: lease.endDate,
      tenantIds: lease.tenantIds,
      applicantIds: lease.applicantIds,
    })
  ) {
    return {
      valid: false,
      error:
        'A matching draft lease already exists for this unit, lease dates, and participant selection.',
    };
  }

  if (lease.status === 'Active') {
    const overlappingActive = context.leases.find(
      (existing) =>
        existing.id !== lease.id &&
        existing.status === 'Active' &&
        existing.unitId === lease.unitId &&
        leasesOverlap(existing, lease)
    );
    if (overlappingActive) {
      return {
        valid: false,
        error: `This unit already has an overlapping Active lease (${overlappingActive.startDate} – ${overlappingActive.endDate || 'At will'}). Save as an Unsigned draft lease or choose non-overlapping dates.`,
      };
    }
  }

  return { valid: true };
}

/**
 * Resolves display names for a lease across explicit participants, tenants, and applicants
 * without ever merging records by name.
 */
export function resolveLeaseParticipantNames(
  lease: Lease,
  tenants: Tenant[],
  applicants: Applicant[] = []
): string[] {
  const tenantMap = new Map(tenants.map((t) => [t.id, t.name]));
  const appMap = new Map(
    applicants.map((a) => [a.id, `${a.firstName} ${a.lastName}`.trim() || a.name])
  );

  if (lease.participants && lease.participants.length > 0) {
    return lease.participants.map((p) => {
      if (p.kind === 'tenant') return tenantMap.get(p.id) ?? p.name;
      if (p.kind === 'applicant') return appMap.get(p.id) ?? p.name;
      return p.name;
    });
  }

  const names: string[] = [];
  for (const tid of lease.tenantIds) {
    const name = tenantMap.get(tid);
    if (name) names.push(name);
  }
  for (const aid of lease.applicantIds ?? []) {
    const name = appMap.get(aid);
    if (name) names.push(name);
  }
  return names;
}

export interface LeaseManagementFilter {
  propertyId: string; // 'all' or propertyId
  daysLeftBucket?: DaysLeftBucket;
  offerStatus?: RenewalOfferStatus | 'all';
  search?: string;
}

export interface QueueResult<T> {
  /** Unfiltered tab badge count (independent of narrow filter selections, matching Buildium!) */
  tabCount: number;
  /** Filtered visible rows */
  rows: T[];
  /** Filtered match count label (`N matches`) */
  filteredMatchCount: number;
}

export interface NotStartedRenewalRow {
  lease: Lease;
  property: Property | undefined;
  unit: Unit | undefined;
  tenants: Tenant[];
  daysLeft: number | null;
}

export interface RenewalOfferQueueRow {
  offer: RenewalOffer;
  lease: Lease;
  property: Property | undefined;
  unit: Unit | undefined;
  tenants: Tenant[];
  daysLeft: number | null;
}

export interface MoveOutQueueRow {
  record: MoveOutRecord;
  lease: Lease | undefined;
  property: Property | undefined;
  unit: Unit | undefined;
  tenants: Tenant[];
  /** PR #14 observed readback: Next lease remains blank when incoming lease is still a Draft */
  nextLeaseLabel: string;
}

export interface MoveInQueueRow {
  lease: Lease;
  property: Property | undefined;
  unit: Unit | undefined;
  tenants: Tenant[];
  participantNames: string[];
  moveInDateLabel: string;
  statusLabel: string;
}

export interface VacancyQueueRow {
  unit: Unit;
  property: Property | undefined;
  marketRent: number | null;
  listingStatus: 'Listed' | 'Unlisted';
  comment: string;
}

function matchesPropertyAndSearch(
  propertyId: string,
  haystack: string,
  filter: LeaseManagementFilter
): boolean {
  if (filter.propertyId !== 'all' && propertyId !== filter.propertyId) {
    return false;
  }
  if (filter.search && filter.search.trim().length > 0) {
    const q = filter.search.trim().toLowerCase();
    if (!haystack.toLowerCase().includes(q)) return false;
  }
  return true;
}

/**
 * Queue 1: Renewals -> Not Started
 * Active leases (excluding leases that already have a renewal offer or scheduled move-out).
 */
export function selectNotStartedRenewals(
  data: {
    leases: Lease[];
    properties: Property[];
    units: Unit[];
    tenants: Tenant[];
    renewalOffers: RenewalOffer[];
    moveOutRecords: MoveOutRecord[];
  },
  filter: LeaseManagementFilter,
  referenceDate: Date = SANDBOX_NOW
): QueueResult<NotStartedRenewalRow> {
  const offerLeaseIds = new Set(data.renewalOffers.map((o) => o.leaseId));
  const moveOutLeaseIds = new Set(data.moveOutRecords.map((m) => m.leaseId));
  const propMap = new Map(data.properties.map((p) => [p.id, p]));
  const unitMap = new Map(data.units.map((u) => [u.id, u]));
  const tenantMap = new Map(data.tenants.map((t) => [t.id, t]));

  const allEligible: NotStartedRenewalRow[] = data.leases
    .filter(
      (l) =>
        l.status === 'Active' &&
        !offerLeaseIds.has(l.id) &&
        !moveOutLeaseIds.has(l.id)
    )
    .map((lease) => {
      const property = propMap.get(lease.propertyId);
      const unit = unitMap.get(lease.unitId);
      const tenants = lease.tenantIds
        .map((id) => tenantMap.get(id))
        .filter((t): t is Tenant => Boolean(t));
      const daysLeft = computeLeaseDaysLeft(lease, referenceDate);
      return { lease, property, unit, tenants, daysLeft };
    });

  const rows = allEligible.filter((row) => {
    const bucket = filter.daysLeftBucket ?? 'all';
    if (!matchesDaysLeftBucket(row.daysLeft, bucket)) return false;
    const haystack = `${row.lease.displayName} ${row.property?.name ?? ''} ${row.unit?.label ?? ''} ${row.tenants.map((t) => t.name).join(' ')}`;
    return matchesPropertyAndSearch(row.lease.propertyId, haystack, filter);
  });

  return {
    tabCount: allEligible.length,
    rows,
    filteredMatchCount: rows.length,
  };
}

/**
 * Queue 2: Renewals -> Renewal offers
 * PR #13 exact semantics:
 * - Saving a renewal offer without email/mailing records status `'Not sent'`.
 * - Updating status to `'Accepted'` via `Update offer status` keeps the row inside
 *   `Renewal offers` with status `'Accepted'` and a `Renew Lease` action;
 *   it does NOT automatically move to `Accepted offers`.
 */
export function selectRenewalOffersQueue(
  data: {
    leases: Lease[];
    properties: Property[];
    units: Unit[];
    tenants: Tenant[];
    renewalOffers: RenewalOffer[];
  },
  filter: LeaseManagementFilter,
  referenceDate: Date = SANDBOX_NOW
): QueueResult<RenewalOfferQueueRow> {
  const leaseMap = new Map(data.leases.map((l) => [l.id, l]));
  const propMap = new Map(data.properties.map((p) => [p.id, p]));
  const unitMap = new Map(data.units.map((u) => [u.id, u]));
  const tenantMap = new Map(data.tenants.map((t) => [t.id, t]));

  const allInQueue: RenewalOfferQueueRow[] = data.renewalOffers
    .filter((offer) => !offer.movedToAcceptedOffersQueue)
    .map((offer) => {
      const lease = leaseMap.get(offer.leaseId);
      if (!lease) return null;
      const property = propMap.get(offer.propertyId);
      const unit = unitMap.get(offer.unitId);
      const tenants = lease.tenantIds
        .map((id) => tenantMap.get(id))
        .filter((t): t is Tenant => Boolean(t));
      const daysLeft = computeLeaseDaysLeft(lease, referenceDate);
      return { offer, lease, property, unit, tenants, daysLeft };
    })
    .filter((r): r is RenewalOfferQueueRow => Boolean(r));

  const rows = allInQueue.filter((row) => {
    const bucket = filter.daysLeftBucket ?? 'all';
    if (!matchesDaysLeftBucket(row.daysLeft, bucket)) return false;
    if (filter.offerStatus && filter.offerStatus !== 'all' && row.offer.status !== filter.offerStatus) {
      return false;
    }
    const haystack = `${row.lease.displayName} ${row.property?.name ?? ''} ${row.unit?.label ?? ''} ${row.offer.status}`;
    return matchesPropertyAndSearch(row.offer.propertyId, haystack, filter);
  });

  return {
    tabCount: allInQueue.length,
    rows,
    filteredMatchCount: rows.length,
  };
}

/**
 * Queue 3: Renewals -> Accepted offers
 * PR #13 exact semantics: Remains at 0 matches after status-only `Update offer status -> Accepted`!
 * Only populated if an offer explicitly transitions via `movedToAcceptedOffersQueue: true`.
 */
export function selectAcceptedOffersQueue(
  data: {
    leases: Lease[];
    properties: Property[];
    units: Unit[];
    tenants: Tenant[];
    renewalOffers: RenewalOffer[];
  },
  filter: LeaseManagementFilter,
  referenceDate: Date = SANDBOX_NOW
): QueueResult<RenewalOfferQueueRow> {
  const leaseMap = new Map(data.leases.map((l) => [l.id, l]));
  const propMap = new Map(data.properties.map((p) => [p.id, p]));
  const unitMap = new Map(data.units.map((u) => [u.id, u]));
  const tenantMap = new Map(data.tenants.map((t) => [t.id, t]));

  const allAccepted: RenewalOfferQueueRow[] = data.renewalOffers
    .filter((offer) => offer.status === 'Accepted' && Boolean(offer.movedToAcceptedOffersQueue))
    .map((offer) => {
      const lease = leaseMap.get(offer.leaseId);
      if (!lease) return null;
      const property = propMap.get(offer.propertyId);
      const unit = unitMap.get(offer.unitId);
      const tenants = lease.tenantIds
        .map((id) => tenantMap.get(id))
        .filter((t): t is Tenant => Boolean(t));
      const daysLeft = computeLeaseDaysLeft(lease, referenceDate);
      return { offer, lease, property, unit, tenants, daysLeft };
    })
    .filter((r): r is RenewalOfferQueueRow => Boolean(r));

  const rows = allAccepted.filter((row) => {
    const haystack = `${row.lease.displayName} ${row.property?.name ?? ''} ${row.unit?.label ?? ''}`;
    return matchesPropertyAndSearch(row.offer.propertyId, haystack, filter);
  });

  return {
    tabCount: allAccepted.length,
    rows,
    filteredMatchCount: rows.length,
  };
}

/**
 * Queue 4: Leasing -> Move outs
 * PR #14 exact semantics: Scheduled future move-out shows `Notice given`, blank `Comments`
 * (unless explicitly added in the queue), and blank `Next lease` when the incoming lease is
 * still an unsigned `Draft` lease (only links an executed `Future` lease).
 */
export function selectMoveOutsQueue(
  data: {
    moveOutRecords: MoveOutRecord[];
    leases: Lease[];
    properties: Property[];
    units: Unit[];
    tenants: Tenant[];
  },
  filter: LeaseManagementFilter
): QueueResult<MoveOutQueueRow> {
  const leaseMap = new Map(data.leases.map((l) => [l.id, l]));
  const propMap = new Map(data.properties.map((p) => [p.id, p]));
  const unitMap = new Map(data.units.map((u) => [u.id, u]));
  const tenantMap = new Map(data.tenants.map((t) => [t.id, t]));

  const allMoveOuts: MoveOutQueueRow[] = data.moveOutRecords.map((record) => {
    const lease = leaseMap.get(record.leaseId);
    const property = propMap.get(record.propertyId);
    const unit = unitMap.get(record.unitId);
    const tenants = record.tenantIds
      .map((id) => tenantMap.get(id))
      .filter((t): t is Tenant => Boolean(t));

    // Only an executed Future lease populates Next lease; Draft leases leave Next lease blank (PR #14)
    const executedNextLease = data.leases.find(
      (l) =>
        l.unitId === record.unitId &&
        l.id !== record.leaseId &&
        l.status === 'Future'
    );

    return {
      record,
      lease,
      property,
      unit,
      tenants,
      nextLeaseLabel: executedNextLease ? executedNextLease.displayName : '',
    };
  });

  const rows = allMoveOuts.filter((row) => {
    const haystack = `${row.property?.name ?? ''} ${row.unit?.label ?? ''} ${row.tenants.map((t) => t.name).join(' ')} ${row.record.status}`;
    return matchesPropertyAndSearch(row.record.propertyId, haystack, filter);
  });

  return {
    tabCount: allMoveOuts.length,
    rows,
    filteredMatchCount: rows.length,
  };
}

/**
 * Queue 5: Leasing -> Move ins
 * Shows incoming `Future` and `Draft` leases awaiting move-in (PR #14: Draft lease with start date
 * appears in Move ins showing `Dec 31, 2026` / `Draft lease`).
 */
export function selectMoveInsQueue(
  data: {
    leases: Lease[];
    properties: Property[];
    units: Unit[];
    tenants: Tenant[];
    applicants?: Applicant[];
  },
  filter: LeaseManagementFilter
): QueueResult<MoveInQueueRow> {
  const propMap = new Map(data.properties.map((p) => [p.id, p]));
  const unitMap = new Map(data.units.map((u) => [u.id, u]));
  const tenantMap = new Map(data.tenants.map((t) => [t.id, t]));
  const applicants = data.applicants ?? [];

  const allMoveIns: MoveInQueueRow[] = data.leases
    .filter((l) => l.status === 'Future' || l.status === 'Draft')
    .map((lease) => {
      const property = propMap.get(lease.propertyId);
      const unit = unitMap.get(lease.unitId);
      const tenants = lease.tenantIds
        .map((id) => tenantMap.get(id))
        .filter((t): t is Tenant => Boolean(t));
      const participantNames = resolveLeaseParticipantNames(lease, data.tenants, applicants);
      return {
        lease,
        property,
        unit,
        tenants,
        participantNames,
        moveInDateLabel: formatFriendlyDate(lease.startDate),
        statusLabel: lease.status === 'Draft' ? 'Draft lease' : 'Future lease',
      };
    });

  const rows = allMoveIns.filter((row) => {
    const haystack = `${row.lease.displayName} ${row.property?.name ?? ''} ${row.unit?.label ?? ''} ${row.participantNames.join(' ')}`;
    return matchesPropertyAndSearch(row.lease.propertyId, haystack, filter);
  });

  return {
    tabCount: allMoveIns.length,
    rows,
    filteredMatchCount: rows.length,
  };
}

/**
 * Queue 6: Leasing -> Vacancies
 * Shows units whose occupancyStatus is 'Vacant' (PR #14: a unit with a scheduled future move-out
 * stays 'Occupied' and does NOT appear in Vacancies until move-out is actually completed;
 * units with 'Unknown' occupancy in imported snapshots are never fabricated as Vacant).
 */
export function selectVacanciesQueue(
  data: {
    units: Unit[];
    properties: Property[];
    vacancyComments: VacancyComment[];
  },
  filter: LeaseManagementFilter
): QueueResult<VacancyQueueRow> {
  const propMap = new Map(data.properties.map((p) => [p.id, p]));
  const commentMap = new Map(data.vacancyComments.map((c) => [c.unitId, c.comment]));

  const allVacant: VacancyQueueRow[] = data.units
    .filter((u) => (u.occupancyStatus ?? 'Vacant') === 'Vacant')
    .map((unit) => ({
      unit,
      property: propMap.get(unit.propertyId),
      marketRent: unit.marketRent,
      listingStatus: unit.listingStatus ?? 'Unlisted',
      comment: commentMap.get(unit.id) ?? '',
    }));

  const rows = allVacant.filter((row) => {
    const haystack = `${row.property?.name ?? ''} ${row.unit.label} ${row.unit.address ?? ''}`;
    return matchesPropertyAndSearch(row.unit.propertyId, haystack, filter);
  });

  return {
    tabCount: allVacant.length,
    rows,
    filteredMatchCount: rows.length,
  };
}
