import rawBundle from '../data/portfolioSnapshot2026Raw.json';
import { DEFAULT_REPORT_SETTINGS } from '../data/seed';
import { reportCatalog } from '../data/reportCatalog';
import type {
  Applicant,
  BankAccount,
  BankTransaction,
  EmailDraft,
  ImportedAnnouncementObservation,
  ImportedConfigurationObservation,
  ImportedPaymentCouponObservation,
  ImportedResidentContactObservation,
  Lease,
  LeaseType,
  MoveOutRecord,
  ProjectItem,
  ProjectStatus,
  Property,
  PropertyFile,
  Prospect,
  ReconciliationRecord,
  RenewalOffer,
  RenewalOfferStatus,
  RentalOwner,
  SeedData,
  StaffMember,
  StaffRole,
  TaskItem,
  TaskPriority,
  TaskProjectLink,
  TaskStatus,
  TaskType,
  Tenant,
  Unit,
  Vendor,
  VendorBill,
  WorkOrderItem,
  WorkOrderStatus,
} from '../types/domain';

export type DatasetTableClassification =
  | 'lookup-master'
  | 'relationship'
  | 'operational-observation'
  | 'financial-event'
  | 'financial-report-observation'
  | 'configuration-observation';

export const DATASET_PROVENANCE = Object.freeze({
  profileId: 'portfolio-2026-12' as const,
  profileName: 'Buildium Portfolio Snapshot — December 2026',
  importVersion: '2026.12.13-p6.0',
  sourceRepository: 'https://github.com/huzshk0707/BUILDIUM-TUTORIAL',
  sourceCommit: 'bdca17d64573f1508b191f07f7569633235d3468',
  archiveName: 'post-workflows-2026-12-13-sandbox.zip',
  archiveSha256:
    '0cda5a5dfd82cc4a729a12396a52252c8a6b90c87feac18080c97b2059cb52f3',
  expectedTableCount: 52,
  expectedRowCount: 3810,
  manifestEntryCount: rawBundle.manifestEntryCount,
  dataDictionaryRowCount: rawBundle.dataDictionaryRowCount,
  applicantDiscrepancy: Object.freeze({
    uiVisibleCount: 10,
    exportRowCount: 11,
    note: 'All 11 sanitized applicant export rows are preserved verbatim; 10 were visible under default UI filters during trial capture.',
  }),
});

/**
 * Explicit classification of all 52 sanitized trial dataset tables into the 6 required categories.
 */
export const TABLE_CLASSIFICATIONS: Readonly<
  Record<string, DatasetTableClassification>
> = Object.freeze({
  // 1. Lookup / Master (10)
  properties: 'lookup-master',
  units: 'lookup-master',
  'rental-owners': 'lookup-master',
  tenants: 'lookup-master',
  vendors: 'lookup-master',
  'bank-accounts': 'lookup-master',
  'chart-of-accounts': 'lookup-master',
  'staff-identity-aliases': 'lookup-master',
  'staff-roles': 'lookup-master',
  'report-catalog': 'lookup-master',

  // 2. Relationship (5)
  'ownership-links': 'relationship',
  'lease-participants': 'relationship',
  'draft-applicant-links': 'relationship',
  'incoming-request-membership': 'relationship',
  'task-project-links': 'relationship',

  // 3. Operational Observation (19)
  leases: 'operational-observation',
  'draft-leases': 'operational-observation',
  listings: 'operational-observation',
  prospects: 'operational-observation',
  applicants: 'operational-observation',
  'renewals-not-started': 'operational-observation',
  'renewal-offers': 'operational-observation',
  'accepted-offers': 'operational-observation',
  'move-outs': 'operational-observation',
  'move-ins': 'operational-observation',
  vacancies: 'operational-observation',
  'file-metadata': 'operational-observation',
  'esignature-documents': 'operational-observation',
  tasks: 'operational-observation',
  projects: 'operational-observation',
  'work-orders': 'operational-observation',
  'email-drafts': 'operational-observation',
  announcements: 'operational-observation',
  'resident-center-contacts': 'operational-observation',

  // 4. Financial Event (6)
  'bank-transactions': 'financial-event',
  'bank-reconciliations': 'financial-event',
  bills: 'financial-event',
  'tenant-ledger-entries': 'financial-event',
  'recurring-transactions': 'financial-event',
  'payment-coupon-fixtures': 'financial-event',

  // 5. Financial Report Observation (11 — strictly separated from live accounting postings!)
  'report-runs': 'financial-report-observation',
  'general-ledger-lines': 'financial-report-observation',
  'general-ledger-account-totals': 'financial-report-observation',
  'financial-report-postings': 'financial-report-observation',
  'balance-sheet-report-lines': 'financial-report-observation',
  'cash-flow-display-totals': 'financial-report-observation',
  'report-owner-statements': 'financial-report-observation',
  'report-rent-roll': 'financial-report-observation',
  'report-delinquent-tenants': 'financial-report-observation',
  'report-unpaid-bills': 'financial-report-observation',
  'report-open-tasks': 'financial-report-observation',

  // 6. Configuration Observation (1)
  'configuration-observations': 'configuration-observation',
});

const PRIMARY_KEY_BY_TABLE: Record<string, string> = {
  'accepted-offers': 'accepted_offer_queue_id',
  announcements: 'announcement_id',
  applicants: 'applicant_id',
  'balance-sheet-report-lines': 'balance_report_line_id',
  'bank-accounts': 'bank_account_id',
  'bank-reconciliations': 'reconciliation_id',
  'bank-transactions': 'bank_transaction_id',
  bills: 'bill_id',
  'cash-flow-display-totals': 'report_total_id',
  'chart-of-accounts': 'gl_account_id',
  'configuration-observations': 'configuration_id',
  'draft-applicant-links': 'draft_applicant_link_id',
  'draft-leases': 'draft_id',
  'email-drafts': 'email_draft_id',
  'esignature-documents': 'esignature_document_id',
  'file-metadata': 'file_id',
  'financial-report-postings': 'report_posting_id',
  'general-ledger-account-totals': 'general_ledger_total_id',
  'general-ledger-lines': 'general_ledger_line_id',
  'incoming-request-membership': 'incoming_request_membership_id',
  'lease-participants': 'participant_link_id',
  leases: 'lease_id',
  listings: 'listing_id',
  'move-ins': 'move_in_id',
  'move-outs': 'move_out_id',
  'ownership-links': 'ownership_link_id',
  'payment-coupon-fixtures': 'payment_coupon_id',
  projects: 'project_id',
  properties: 'property_id',
  prospects: 'prospect_id',
  'recurring-transactions': 'recurring_transaction_id',
  'renewal-offers': 'offer_id',
  'renewals-not-started': 'renewal_queue_id',
  'rental-owners': 'owner_id',
  'report-catalog': 'report_catalog_id',
  'report-delinquent-tenants': 'report_row_id',
  'report-open-tasks': 'report_row_id',
  'report-owner-statements': 'owner_statement_row_id',
  'report-rent-roll': 'report_row_id',
  'report-runs': 'report_run_id',
  'report-unpaid-bills': 'report_row_id',
  'resident-center-contacts': 'resident_center_contact_id',
  'staff-identity-aliases': 'staff_id',
  'staff-roles': 'role_id',
  'task-project-links': 'task_project_link_id',
  tasks: 'task_id',
  'tenant-ledger-entries': 'ledger_entry_id',
  tenants: 'tenant_id',
  units: 'unit_id',
  vacancies: 'vacancy_id',
  vendors: 'vendor_id',
  'work-orders': 'work_order_id',
};

type CsvRow = Record<string, string>;

export interface TableValidationSummary {
  tableName: string;
  classification: DatasetTableClassification;
  rowCount: number;
  primaryKeyColumn: string;
  duplicatePrimaryKeys: number;
  missingRequiredKeys: number;
}

export interface DatasetValidationReport {
  ok: boolean;
  tableCount: number;
  totalRowCount: number;
  classificationCounts: Record<DatasetTableClassification, number>;
  tables: TableValidationSummary[];
  entityCounts: {
    properties: number;
    units: number;
    leases: number;
    draftLeases: number;
    tenants: number;
    rentalOwners: number;
    ownershipLinks: number;
    applicants: number;
    prospects: number;
    listings: number;
    renewalOffers: number;
    moveOuts: number;
    moveIns: number;
    vacancies: number;
    bankAccounts: number;
    bankReconciliations: number;
    bankTransactions: number;
    bills: number;
    vendors: number;
    fileMetadata: number;
    generalLedgerLines: number;
    reportRuns: number;
  };
  unknownValueCounts: {
    propertiesWithoutOwnershipLink: number;
    propertiesWithoutYearBuilt: number;
    propertiesWithoutBankAccountLink: number;
    unitsWithUnknownOccupancy: number;
    unitsWithBlankMarketRent: number;
    leasesWithoutScheduledRent: number;
    leasesWithUnknownSignatureStatus: number;
    draftsWithoutApplicantLink: number;
    draftsWithoutContractualRent: number;
    renewalOffersWithoutExpirationDate: number;
    incompleteBillObservations: number;
    reconciliationsWithoutOpeningBreakdown: number;
    metadataOnlyFiles: number;
  };
  /** Explicit 4-category reconciliation summary required by Phase 4.2 */
  reconciliationSummary: {
    sourceObservations: {
      totalTables: number;
      totalRows: number;
      manifestEntries: number;
      dictionaryEntries: number;
      properties: number;
      units: number;
      primaryLeases: number;
      draftLeases: number;
      tenants: number;
      rentalOwners: number;
      ownershipLinks: number;
      applicants: number;
      bills: number;
      generalLedgerLines: number;
      reportRuns: number;
    };
    validatedOperationalRecords: {
      properties: number;
      units: number;
      rentalOwners: number;
      tenants: number;
      applicants: number;
      prospects: number;
      primaryLeases: number;
      draftLeases: number;
      renewalOffers: number;
      moveOuts: number;
      vendors: number;
      bankAccounts: number;
      tasks: number;
      incomingRequests: number;
      projects: number;
      taskProjectLinks: number;
      workOrders: number;
      staffMembers: number;
      staffRoles: number;
    };
    fullySupportedAccountingTransactions: {
      bankTransactions: number;
      authoritativeVendorBills: number;
      total: number;
    };
    unresolvedOrNonPostingRecords: {
      incompleteBillObservations: number;
      reconciliationObservations: number;
      unlinkedProperties: number;
      unknownOccupancyUnits: number;
      unlinkedDraftParties: number;
      metadataOnlyFiles: number;
      generalLedgerLines: number;
      capturedReportRuns: number;
    };
  };
  errors: string[];
  warnings: string[];
}

export interface CapturedReportRunObservation {
  reportRunId: string;
  title: string;
  asOfDate: string;
  rangeStart: string;
  rangeEnd: string;
  accountingBasis: string;
  activeFilters: string;
  currency: string;
  linkedObservationRowCount: number;
}

export interface CapturedFinancialObservations {
  /** Strictly read-only captured report runs (NEVER mixed across Cash/Accrual or summed with GL) */
  reportRuns: CapturedReportRunObservation[];
  generalLedgerLineCount: number;
  generalLedgerAccountTotalCount: number;
  financialReportPostingCount: number;
  balanceSheetLineCount: number;
  cashFlowDisplayTotalCount: number;
  ownerStatementRowCount: number;
  rentRollRowCount: number;
  delinquentTenantRowCount: number;
  unpaidBillsRowCount: number;
  openTasksReportRowCount: number;
  safeguardNotice: string;
}

export interface FuturePhaseStagingSummary {
  tasksCount: number;
  projectsCount: number;
  workOrdersCount: number;
  incomingRequestsCount: number;
  taskProjectLinksCount: number;
  emailDraftsCount: number;
  announcementsCount: number;
  residentCenterContactsCount: number;
  paymentCouponFixturesCount: number;
  recurringTransactionsCount: number;
  chartOfAccountsCount: number;
  staffAliasesCount: number;
  staffRolesCount: number;
  configurationObservationsCount: number;
  reportCatalogCount: number;
  esignatureDocumentsCount: number;
}

export interface PortfolioImportResult {
  ok: boolean;
  provenance: typeof DATASET_PROVENANCE;
  validationReport: DatasetValidationReport;
  /** Read-only frozen normalized source tables */
  normalizedSource: Readonly<Record<string, readonly CsvRow[]>>;
  /** Writable exploration SeedData copy for the Dec 2026 environment */
  seedData: SeedData;
  /** Read-only captured trial financial report observations (strictly isolated from live postings) */
  capturedReports: CapturedFinancialObservations;
  /** Phase 5/6/7 staged observation counts */
  futurePhaseStaging: FuturePhaseStagingSummary;
}

function isoToUsDate(iso: string | undefined): string {
  const trimmed = (iso ?? '').trim();
  if (!trimmed || trimmed.toLowerCase() === 'unknown') return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!m) return trimmed;
  return `${Number(m[2])}/${Number(m[3])}/${m[1]}`;
}

function parseNullableNumber(val: string | undefined): number | null {
  const trimmed = (val ?? '').trim();
  if (!trimmed || trimmed.toLowerCase() === 'unknown') return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
}

function mapLeaseType(raw: string | undefined): LeaseType {
  const normalized = (raw ?? '').trim().toLowerCase();
  if (normalized.includes('rollover')) return 'Fixed w/rollover';
  if (normalized.includes('at') && normalized.includes('will')) return 'At will';
  return 'Fixed';
}

function mapRenewalStatus(raw: string | undefined): RenewalOfferStatus {
  const trimmed = (raw ?? '').trim();
  if (
    trimmed === 'Waiting response' ||
    trimmed === 'Not sent' ||
    trimmed === 'Review needed' ||
    trimmed === 'Accepted' ||
    trimmed === 'Declined'
  ) {
    return trimmed;
  }
  return 'Not sent';
}

function mapPropertyType(raw: string | undefined): Property['propertyType'] {
  const normalized = (raw ?? '').toLowerCase();
  if (normalized.includes('commercial')) return 'Commercial';
  if (normalized.includes('condo')) return 'Condo/Townhome';
  if (normalized.includes('single')) return 'Single-Family';
  return 'Multi-Family';
}

function mapApplicantDecisionStatus(
  raw: string | undefined
): Applicant['decisionStatus'] {
  const trimmed = (raw ?? '').trim();
  if (
    trimmed === 'Approved' ||
    trimmed === 'Rejected' ||
    trimmed === 'Deferred' ||
    trimmed === 'Undecided'
  ) {
    return trimmed;
  }
  return 'Undecided';
}

function splitName(label: string): { firstName: string; lastName: string } {
  const parts = label.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: 'Unknown', lastName: 'Party' };
  if (parts.length === 1) return { firstName: parts[0], lastName: '' };
  return {
    firstName: parts.slice(0, -1).join(' '),
    lastName: parts[parts.length - 1],
  };
}

/**
 * Phase 5.1 operational data accuracy normalizers:
 * Unknown or unsupported source values remain identifiable as 'Unknown' observations
 * instead of being coerced into invented operational states ('To do', 'New', 'Normal').
 */
export function normalizeImportedTaskType(raw: string | undefined): {
  value: TaskType;
  rawObserved?: string;
} {
  const trimmed = (raw ?? '').trim();
  if (
    trimmed === 'To do' ||
    trimmed === 'Resident request' ||
    trimmed === 'Rental owner request' ||
    trimmed === 'Contact request'
  ) {
    return { value: trimmed };
  }
  return { value: 'Unknown', rawObserved: trimmed || 'blank' };
}

export function normalizeImportedTaskStatus(raw: string | undefined): {
  value: TaskStatus;
  rawObserved?: string;
} {
  const trimmed = (raw ?? '').trim();
  const lower = trimmed.toLowerCase();
  if (lower === 'new') return { value: 'New' };
  if (lower === 'in progress') return { value: 'In progress' };
  if (lower === 'deferred') return { value: 'Deferred' };
  if (lower === 'completed') return { value: 'Completed' };
  if (lower === 'closed') return { value: 'Closed' };
  return { value: 'Unknown', rawObserved: trimmed || 'blank' };
}

export function normalizeImportedTaskPriority(raw: string | undefined): {
  value: TaskPriority;
  rawObserved?: string;
} {
  const trimmed = (raw ?? '').trim();
  const lower = trimmed.toLowerCase();
  if (lower === 'high') return { value: 'High' };
  if (lower === 'normal') return { value: 'Normal' };
  if (lower === 'low') return { value: 'Low' };
  return { value: 'Unknown', rawObserved: trimmed || 'blank' };
}

export function normalizeImportedWorkOrderStatus(raw: string | undefined): {
  value: WorkOrderStatus;
  rawObserved?: string;
} {
  const trimmed = (raw ?? '').trim();
  const lower = trimmed.toLowerCase();
  if (lower === 'new') return { value: 'New' };
  if (lower === 'in progress') return { value: 'In progress' };
  if (lower === 'completed') return { value: 'Completed' };
  if (lower === 'cancelled' || lower === 'canceled') return { value: 'Cancelled' };
  return { value: 'Unknown', rawObserved: trimmed || 'blank' };
}

export function normalizeImportedProjectStatus(raw: string | undefined): {
  value: ProjectStatus;
  rawObserved?: string;
} {
  const trimmed = (raw ?? '').trim();
  const lower = trimmed.toLowerCase();
  if (lower === 'in progress') return { value: 'In progress' };
  if (lower === 'not started') return { value: 'Not started' };
  if (lower === 'completed') return { value: 'Completed' };
  if (lower === 'on hold') return { value: 'On hold' };
  return { value: 'Unknown', rawObserved: trimmed || 'blank' };
}

let cachedFrozenSource: Readonly<Record<string, readonly CsvRow[]>> | null = null;
let cachedValidationAndObservations:
  | {
      validationReport: DatasetValidationReport;
      capturedReports: CapturedFinancialObservations;
      futurePhaseStaging: FuturePhaseStagingSummary;
    }
  | null = null;

function getRawTables(): Record<string, CsvRow[]> {
  return (rawBundle as { tables: Record<string, CsvRow[]> }).tables;
}

function getFrozenNormalizedSource(): Readonly<Record<string, readonly CsvRow[]>> {
  if (cachedFrozenSource) return cachedFrozenSource;
  const tables = getRawTables();
  const frozen: Record<string, readonly CsvRow[]> = {};
  for (const [name, rows] of Object.entries(tables)) {
    frozen[name] = Object.freeze(rows.map((r) => Object.freeze({ ...r })));
  }
  cachedFrozenSource = Object.freeze(frozen);
  return cachedFrozenSource;
}

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const key of Object.keys(value as Record<string, unknown>)) {
      deepFreeze((value as Record<string, unknown>)[key]);
    }
  }
  return value;
}

function validateTables(tables: Record<string, CsvRow[]>): {
  validationReport: DatasetValidationReport;
  capturedReports: CapturedFinancialObservations;
  futurePhaseStaging: FuturePhaseStagingSummary;
} {
  if (cachedValidationAndObservations) {
    return cachedValidationAndObservations;
  }

  const errors: string[] = [];
  const warnings: string[] = [];
  const tableSummaries: TableValidationSummary[] = [];
  const classificationCounts: Record<DatasetTableClassification, number> = {
    'lookup-master': 0,
    relationship: 0,
    'operational-observation': 0,
    'financial-event': 0,
    'financial-report-observation': 0,
    'configuration-observation': 0,
  };

  let totalRowCount = 0;
  const tableNames = Object.keys(tables).sort();
  if (tableNames.length !== DATASET_PROVENANCE.expectedTableCount) {
    errors.push(
      `Expected ${DATASET_PROVENANCE.expectedTableCount} tables, found ${tableNames.length}.`
    );
  }

  const pkSets = new Map<string, Set<string>>();

  for (const tableName of tableNames) {
    const rows = tables[tableName] ?? [];
    totalRowCount += rows.length;
    const classification = TABLE_CLASSIFICATIONS[tableName];
    if (!classification) {
      errors.push(`Unclassified table: ${tableName}`);
      continue;
    }
    classificationCounts[classification] += 1;
    const pkCol = PRIMARY_KEY_BY_TABLE[tableName] ?? Object.keys(rows[0] ?? {})[0] ?? 'id';
    const seen = new Set<string>();
    let duplicatePrimaryKeys = 0;
    let missingRequiredKeys = 0;

    for (const row of rows) {
      const pkVal = (row[pkCol] ?? '').trim();
      if (!pkVal) {
        missingRequiredKeys += 1;
      } else if (seen.has(pkVal)) {
        duplicatePrimaryKeys += 1;
      } else {
        seen.add(pkVal);
      }
    }

    pkSets.set(tableName, seen);
    if (duplicatePrimaryKeys > 0) {
      errors.push(`Table ${tableName} has ${duplicatePrimaryKeys} duplicate primary key(s).`);
    }
    if (missingRequiredKeys > 0) {
      errors.push(`Table ${tableName} has ${missingRequiredKeys} blank primary key(s).`);
    }

    tableSummaries.push({
      tableName,
      classification,
      rowCount: rows.length,
      primaryKeyColumn: pkCol,
      duplicatePrimaryKeys,
      missingRequiredKeys,
    });
  }

  if (totalRowCount !== DATASET_PROVENANCE.expectedRowCount) {
    errors.push(
      `Expected ${DATASET_PROVENANCE.expectedRowCount} total rows, found ${totalRowCount}.`
    );
  }

  // Referential integrity checks (FK validation on non-empty values)
  const fkChecks: Array<{
    childTable: string;
    childCol: string;
    parentTable: string;
    severity: 'error' | 'warning';
  }> = [
    { childTable: 'units', childCol: 'property_id', parentTable: 'properties', severity: 'error' },
    { childTable: 'ownership-links', childCol: 'owner_id', parentTable: 'rental-owners', severity: 'warning' },
    { childTable: 'ownership-links', childCol: 'property_id', parentTable: 'properties', severity: 'error' },
    { childTable: 'leases', childCol: 'property_id', parentTable: 'properties', severity: 'error' },
    { childTable: 'leases', childCol: 'unit_id', parentTable: 'units', severity: 'error' },
    { childTable: 'draft-leases', childCol: 'property_id', parentTable: 'properties', severity: 'error' },
    { childTable: 'draft-leases', childCol: 'unit_id', parentTable: 'units', severity: 'error' },
    { childTable: 'draft-applicant-links', childCol: 'draft_id', parentTable: 'draft-leases', severity: 'error' },
    { childTable: 'draft-applicant-links', childCol: 'applicant_id', parentTable: 'applicants', severity: 'error' },
    { childTable: 'lease-participants', childCol: 'lease_id', parentTable: 'leases', severity: 'error' },
    { childTable: 'lease-participants', childCol: 'tenant_id', parentTable: 'tenants', severity: 'error' },
    { childTable: 'bills', childCol: 'vendor_id', parentTable: 'vendors', severity: 'error' },
    { childTable: 'bank-transactions', childCol: 'bank_account_id', parentTable: 'bank-accounts', severity: 'error' },
    { childTable: 'bank-reconciliations', childCol: 'bank_account_id', parentTable: 'bank-accounts', severity: 'error' },
    { childTable: 'renewal-offers', childCol: 'lease_id', parentTable: 'leases', severity: 'error' },
    { childTable: 'move-outs', childCol: 'lease_id', parentTable: 'leases', severity: 'error' },
    { childTable: 'file-metadata', childCol: 'property_id', parentTable: 'properties', severity: 'error' },
    { childTable: 'tasks', childCol: 'property_id', parentTable: 'properties', severity: 'error' },
    { childTable: 'tasks', childCol: 'unit_id', parentTable: 'units', severity: 'error' },
    { childTable: 'tasks', childCol: 'assignee_staff_id', parentTable: 'staff-identity-aliases', severity: 'error' },
    { childTable: 'incoming-request-membership', childCol: 'task_id', parentTable: 'tasks', severity: 'error' },
    { childTable: 'projects', childCol: 'property_id', parentTable: 'properties', severity: 'error' },
    { childTable: 'projects', childCol: 'lead_staff_id', parentTable: 'staff-identity-aliases', severity: 'error' },
    { childTable: 'task-project-links', childCol: 'task_id', parentTable: 'tasks', severity: 'error' },
    { childTable: 'task-project-links', childCol: 'project_id', parentTable: 'projects', severity: 'error' },
    { childTable: 'work-orders', childCol: 'task_id', parentTable: 'tasks', severity: 'error' },
    { childTable: 'work-orders', childCol: 'vendor_id', parentTable: 'vendors', severity: 'error' },
  ];

  for (const check of fkChecks) {
    const parentKeys = pkSets.get(check.parentTable) ?? new Set<string>();
    const childRows = tables[check.childTable] ?? [];
    let missingCount = 0;
    for (const row of childRows) {
      const val = (row[check.childCol] ?? '').trim();
      if (!val || val.toLowerCase() === 'unknown') continue;
      if (!parentKeys.has(val)) {
        missingCount += 1;
      }
    }
    if (missingCount > 0) {
      const msg = `FK ${check.childTable}.${check.childCol} -> ${check.parentTable}: ${missingCount} reference(s) outside parent table (preserved verbatim without fabricating parent rows).`;
      if (check.severity === 'error') {
        errors.push(msg);
      } else {
        warnings.push(msg);
      }
    }
  }

  // Documented unknown-value counts
  const ownershipPropIds = new Set(
    (tables['ownership-links'] ?? []).map((r) => r.property_id)
  );
  const propertiesWithoutOwnershipLink = (tables['properties'] ?? []).filter(
    (p) => !ownershipPropIds.has(p.property_id)
  ).length;
  const propertiesWithoutYearBuilt = (tables['properties'] ?? []).filter(
    (p) => !p.year_built?.trim()
  ).length;

  const vacancyUnitIds = new Set((tables['vacancies'] ?? []).map((v) => v.unit_id));
  const activeLeaseUnitIds = new Set(
    (tables['leases'] ?? [])
      .filter((l) => l.lease_status === 'Active')
      .map((l) => l.unit_id)
  );
  const unitsWithUnknownOccupancy = (tables['units'] ?? []).filter((u) => {
    const rawOcc = (u.occupancy_when_displayed ?? '').trim();
    if (rawOcc === 'Occupied' || rawOcc === 'Vacant') return false;
    if (vacancyUnitIds.has(u.unit_id) || activeLeaseUnitIds.has(u.unit_id)) return false;
    return true;
  }).length;
  const unitsWithBlankMarketRent = (tables['units'] ?? []).filter(
    (u) => parseNullableNumber(u.market_rent) === null
  ).length;

  // Build captured report observations (count rows linked to each report_run_id)
  const reportObservationTables = [
    'general-ledger-lines',
    'general-ledger-account-totals',
    'financial-report-postings',
    'balance-sheet-report-lines',
    'cash-flow-display-totals',
    'report-owner-statements',
    'report-rent-roll',
    'report-delinquent-tenants',
    'report-unpaid-bills',
    'report-open-tasks',
  ];
  const runRowCounts = new Map<string, number>();
  for (const tName of reportObservationTables) {
    for (const row of tables[tName] ?? []) {
      const rid = (row.report_run_id ?? '').trim();
      if (rid) runRowCounts.set(rid, (runRowCounts.get(rid) ?? 0) + 1);
    }
  }

  const reportRuns: CapturedReportRunObservation[] = (tables['report-runs'] ?? []).map((r) => ({
    reportRunId: r.report_run_id,
    title: r.title,
    asOfDate: isoToUsDate(r.as_of_date) || r.as_of_date || '—',
    rangeStart: isoToUsDate(r.range_start) || r.range_start || '—',
    rangeEnd: isoToUsDate(r.range_end) || r.range_end || '—',
    accountingBasis: r.accounting_basis || 'Not applicable',
    activeFilters: r.active_filters || '',
    currency: r.currency || 'USD',
    linkedObservationRowCount: runRowCounts.get(r.report_run_id) ?? 0,
  }));

  const capturedReports: CapturedFinancialObservations = {
    reportRuns,
    generalLedgerLineCount: (tables['general-ledger-lines'] ?? []).length,
    generalLedgerAccountTotalCount: (tables['general-ledger-account-totals'] ?? []).length,
    financialReportPostingCount: (tables['financial-report-postings'] ?? []).length,
    balanceSheetLineCount: (tables['balance-sheet-report-lines'] ?? []).length,
    cashFlowDisplayTotalCount: (tables['cash-flow-display-totals'] ?? []).length,
    ownerStatementRowCount: (tables['report-owner-statements'] ?? []).length,
    rentRollRowCount: (tables['report-rent-roll'] ?? []).length,
    delinquentTenantRowCount: (tables['report-delinquent-tenants'] ?? []).length,
    unpaidBillsRowCount: (tables['report-unpaid-bills'] ?? []).length,
    openTasksReportRowCount: (tables['report-open-tasks'] ?? []).length,
    safeguardNotice:
      'Captured trial financial reports and the 2,458 visible GL lines are stored strictly as read-only historical observations. They are NEVER imported as additive live accounting postings, NEVER summed across Cash and Accrual bases, and NEVER combined with live computed reports.',
  };

  const futurePhaseStaging: FuturePhaseStagingSummary = {
    tasksCount: (tables['tasks'] ?? []).length,
    projectsCount: (tables['projects'] ?? []).length,
    workOrdersCount: (tables['work-orders'] ?? []).length,
    incomingRequestsCount: (tables['incoming-request-membership'] ?? []).length,
    taskProjectLinksCount: (tables['task-project-links'] ?? []).length,
    emailDraftsCount: (tables['email-drafts'] ?? []).length,
    announcementsCount: (tables['announcements'] ?? []).length,
    residentCenterContactsCount: (tables['resident-center-contacts'] ?? []).length,
    paymentCouponFixturesCount: (tables['payment-coupon-fixtures'] ?? []).length,
    recurringTransactionsCount: (tables['recurring-transactions'] ?? []).length,
    chartOfAccountsCount: (tables['chart-of-accounts'] ?? []).length,
    staffAliasesCount: (tables['staff-identity-aliases'] ?? []).length,
    staffRolesCount: (tables['staff-roles'] ?? []).length,
    configurationObservationsCount: (tables['configuration-observations'] ?? []).length,
    reportCatalogCount: (tables['report-catalog'] ?? []).length,
    esignatureDocumentsCount: (tables['esignature-documents'] ?? []).length,
  };

  const draftLinkedIds = new Set(
    (tables['draft-applicant-links'] ?? []).map((l) => l.draft_id)
  );
  const draftsWithoutApplicantLink = (tables['draft-leases'] ?? []).filter(
    (d) => !draftLinkedIds.has(d.draft_id)
  ).length;
  const leasesWithoutScheduledRent = (tables['leases'] ?? []).filter(
    (l) => parseNullableNumber(l.rent_roll_scheduled_rent) === null
  ).length;
  const propertiesCount = (tables['properties'] ?? []).length;
  const unitsCount = (tables['units'] ?? []).length;
  const leasesCount = (tables['leases'] ?? []).length;
  const draftLeasesCount = (tables['draft-leases'] ?? []).length;
  const tenantsCount = (tables['tenants'] ?? []).length;
  const rentalOwnersCount = (tables['rental-owners'] ?? []).length;
  const ownershipLinksCount = (tables['ownership-links'] ?? []).length;
  const applicantsCount = (tables['applicants'] ?? []).length;
  const prospectsCount = (tables['prospects'] ?? []).length;
  const renewalOffersCount = (tables['renewal-offers'] ?? []).length;
  const moveOutsCount = (tables['move-outs'] ?? []).length;
  const bankAccountsCount = (tables['bank-accounts'] ?? []).length;
  const bankReconciliationsCount = (tables['bank-reconciliations'] ?? []).length;
  const bankTransactionsCount = (tables['bank-transactions'] ?? []).length;
  const billsCount = (tables['bills'] ?? []).length;
  const vendorsCount = (tables['vendors'] ?? []).length;
  const fileMetadataCount = (tables['file-metadata'] ?? []).length;
  const glLinesCount = (tables['general-ledger-lines'] ?? []).length;
  const reportRunsCount = (tables['report-runs'] ?? []).length;

  const validationReport: DatasetValidationReport = {
    ok: errors.length === 0,
    tableCount: tableNames.length,
    totalRowCount,
    classificationCounts,
    tables: tableSummaries,
    entityCounts: {
      properties: propertiesCount,
      units: unitsCount,
      leases: leasesCount,
      draftLeases: draftLeasesCount,
      tenants: tenantsCount,
      rentalOwners: rentalOwnersCount,
      ownershipLinks: ownershipLinksCount,
      applicants: applicantsCount,
      prospects: prospectsCount,
      listings: (tables['listings'] ?? []).length,
      renewalOffers: renewalOffersCount,
      moveOuts: moveOutsCount,
      moveIns: (tables['move-ins'] ?? []).length,
      vacancies: (tables['vacancies'] ?? []).length,
      bankAccounts: bankAccountsCount,
      bankReconciliations: bankReconciliationsCount,
      bankTransactions: bankTransactionsCount,
      bills: billsCount,
      vendors: vendorsCount,
      fileMetadata: fileMetadataCount,
      generalLedgerLines: glLinesCount,
      reportRuns: reportRunsCount,
    },
    unknownValueCounts: {
      propertiesWithoutOwnershipLink,
      propertiesWithoutYearBuilt,
      propertiesWithoutBankAccountLink: propertiesCount,
      unitsWithUnknownOccupancy,
      unitsWithBlankMarketRent,
      leasesWithoutScheduledRent,
      leasesWithUnknownSignatureStatus: leasesCount,
      draftsWithoutApplicantLink,
      draftsWithoutContractualRent: draftLeasesCount,
      renewalOffersWithoutExpirationDate: renewalOffersCount,
      incompleteBillObservations: billsCount,
      reconciliationsWithoutOpeningBreakdown: bankReconciliationsCount,
      metadataOnlyFiles: fileMetadataCount,
    },
    reconciliationSummary: {
      sourceObservations: {
        totalTables: tableNames.length,
        totalRows: totalRowCount,
        manifestEntries: DATASET_PROVENANCE.manifestEntryCount,
        dictionaryEntries: DATASET_PROVENANCE.dataDictionaryRowCount,
        properties: propertiesCount,
        units: unitsCount,
        primaryLeases: leasesCount,
        draftLeases: draftLeasesCount,
        tenants: tenantsCount,
        rentalOwners: rentalOwnersCount,
        ownershipLinks: ownershipLinksCount,
        applicants: applicantsCount,
        bills: billsCount,
        generalLedgerLines: glLinesCount,
        reportRuns: reportRunsCount,
      },
      validatedOperationalRecords: {
        properties: propertiesCount,
        units: unitsCount,
        rentalOwners: rentalOwnersCount,
        tenants: tenantsCount,
        applicants: applicantsCount,
        prospects: prospectsCount,
        primaryLeases: leasesCount,
        draftLeases: draftLeasesCount,
        renewalOffers: renewalOffersCount,
        moveOuts: moveOutsCount,
        vendors: vendorsCount,
        bankAccounts: bankAccountsCount,
        tasks: (tables['tasks'] ?? []).length,
        incomingRequests: (tables['incoming-request-membership'] ?? []).length,
        projects: (tables['projects'] ?? []).length,
        taskProjectLinks: (tables['task-project-links'] ?? []).length,
        workOrders: (tables['work-orders'] ?? []).length,
        staffMembers: (tables['staff-identity-aliases'] ?? []).length,
        staffRoles: (tables['staff-roles'] ?? []).length,
      },
      fullySupportedAccountingTransactions: {
        bankTransactions: bankTransactionsCount,
        authoritativeVendorBills: 0,
        total: bankTransactionsCount,
      },
      unresolvedOrNonPostingRecords: {
        incompleteBillObservations: billsCount,
        reconciliationObservations: bankReconciliationsCount,
        unlinkedProperties: propertiesWithoutOwnershipLink,
        unknownOccupancyUnits: unitsWithUnknownOccupancy,
        unlinkedDraftParties: draftsWithoutApplicantLink,
        metadataOnlyFiles: fileMetadataCount,
        generalLedgerLines: glLinesCount,
        capturedReportRuns: reportRunsCount,
      },
    },
    errors,
    warnings,
  };

  cachedValidationAndObservations = {
    validationReport: deepFreeze(validationReport),
    capturedReports: deepFreeze(capturedReports),
    futurePhaseStaging: deepFreeze(futurePhaseStaging),
  };
  return cachedValidationAndObservations;
}

/**
 * Builds a fresh writable exploration copy (`SeedData`) from the sanitized December 2026
 * Buildium trial portfolio snapshot. Idempotent on every call.
 *
 * Accounting & Unknown-Value Safeguards:
 * - Never imports the 2,458 GL lines or captured report rows as additive live ledger postings.
 * - Preserves blank/unknown marketRent, yearBuilt, occupancyStatus, and ownership without
 *   converting blanks into 0 or fabricating records.
 * - Preserves all 11 sanitized applicant rows.
 * - Marks imported file-metadata rows as `isMetadataOnlySnapshot: true` (no fabricated binary bytes).
 */
export function importSanitizedPortfolioSnapshot(): PortfolioImportResult {
  const tables = getRawTables();
  const normalizedSource = getFrozenNormalizedSource();
  const { validationReport, capturedReports, futurePhaseStaging } = validateTables(tables);

  // 1. Rental owners + ownership links (7 owners, 10 links; never fabricate missing links for the 5 unlinked properties)
  const ownerPropsMap = new Map<string, string[]>();
  const propPrimaryOwnerMap = new Map<string, string>();
  for (const link of tables['ownership-links'] ?? []) {
    const list = ownerPropsMap.get(link.owner_id) ?? [];
    if (!list.includes(link.property_id)) list.push(link.property_id);
    ownerPropsMap.set(link.owner_id, list);
    if (!propPrimaryOwnerMap.has(link.property_id)) {
      propPrimaryOwnerMap.set(link.property_id, link.owner_id);
    }
  }

  const rentalOwners: RentalOwner[] = (tables['rental-owners'] ?? []).map((o) => ({
    id: o.owner_id,
    name: o.display_label,
    propertyIds: [...(ownerPropsMap.get(o.owner_id) ?? [])],
    agreementStartDate: isoToUsDate(o.agreement_start) || undefined,
    agreementEndDate: isoToUsDate(o.agreement_end) || undefined,
    isActive: true,
    notes: 'Imported from sanitized December 2026 trial snapshot.',
  }));

  const ownerNameMap = new Map(rentalOwners.map((o) => [o.id, o.name]));

  // 2. Bank accounts (11 accounts — preserve exact displayed balances without fabricating transactions)
  const bankAccounts: BankAccount[] = (tables['bank-accounts'] ?? []).map((b) => ({
    id: b.bank_account_id,
    name: b.display_label,
    accountType: b.display_label.toLowerCase().includes('savings') ? 'Savings' : 'Checking',
    maskedNumber: `****${b.bank_account_id.slice(-4).toUpperCase()}`,
    propertyIds: [],
    isActive: b.status !== 'Inactive',
  }));

  const mapPropertySubType = (raw: string | undefined): Property['propertySubType'] => {
    const t = (raw ?? '').trim().toLowerCase();
    if (t.includes('condo') || t.includes('town')) return 'Condo/Townhome';
    if (t.includes('single')) return 'Single-Family';
    if (t.includes('multi')) return 'Multi-Family';
    if (t.includes('commercial')) return 'Commercial';
    return undefined;
  };

  // 3. Properties (15 properties; keep blank yearBuilt, unlinked owners, bank accounts, and managers strictly undefined)
  const properties: Property[] = (tables['properties'] ?? []).map((p) => {
    const reserve = parseNullableNumber(p.reserve_amount);
    const yearBuiltNum = parseNullableNumber(p.year_built);
    const linkedOwnerId = propPrimaryOwnerMap.get(p.property_id);
    return {
      id: p.property_id,
      name: p.display_label,
      ownerName: linkedOwnerId ? (ownerNameMap.get(linkedOwnerId) ?? linkedOwnerId) : '',
      address: `${p.property_id} · ${p.property_type || 'Rental'}`,
      propertyType: mapPropertyType(p.property_type),
      propertySubType: mapPropertySubType(p.building_type),
      yearBuilt: yearBuiltNum !== null ? String(yearBuiltNum) : undefined,
      propertyReserve: reserve ?? undefined,
      // Source properties.csv has no verified bank-account or property-manager link; never invent one
      defaultBankAccountId: undefined,
      operatingBankAccountId: undefined,
      depositTrustBankAccountId: undefined,
      managerName: undefined,
      ownerId: linkedOwnerId,
      isActive: true,
    };
  });

  // 4. Units (46 units; keep unknown occupancy as 'Unknown' and blank marketRent as null)
  const listingByUnit = new Map((tables['listings'] ?? []).map((l) => [l.unit_id, l]));
  const vacancyByUnit = new Map((tables['vacancies'] ?? []).map((v) => [v.unit_id, v]));
  const activeLeaseUnits = new Set(
    (tables['leases'] ?? [])
      .filter((l) => l.lease_status === 'Active')
      .map((l) => l.unit_id)
  );
  const propMap = new Map(properties.map((p) => [p.id, p]));

  const units: Unit[] = (tables['units'] ?? []).map((u) => {
    const listing = listingByUnit.get(u.unit_id);
    const vacancy = vacancyByUnit.get(u.unit_id);
    const rawOcc = (u.occupancy_when_displayed ?? '').trim();
    let occupancyStatus: Unit['occupancyStatus'] = 'Unknown';
    if (rawOcc === 'Occupied' || activeLeaseUnits.has(u.unit_id)) {
      occupancyStatus = 'Occupied';
    } else if (rawOcc === 'Vacant' || vacancy) {
      occupancyStatus = 'Vacant';
    }

    const beds = u.beds && u.beds !== 'unknown' ? u.beds : listing?.beds && listing.beds !== 'unknown' ? listing.beds : undefined;
    const baths = u.baths && u.baths !== 'unknown' ? u.baths : listing?.baths && listing.baths !== 'unknown' ? listing.baths : undefined;
    const sqft = parseNullableNumber(u.square_feet) ?? parseNullableNumber(listing?.square_feet);
    const marketRent = parseNullableNumber(u.market_rent);
    const listingRent = parseNullableNumber(listing?.listing_rent) ?? parseNullableNumber(vacancy?.listing_rent);
    const prop = propMap.get(u.property_id);

    return {
      id: u.unit_id,
      propertyId: u.property_id,
      label: u.unit_label || u.unit_id,
      address: prop ? `${prop.name} - ${u.unit_label || u.unit_id}` : u.unit_id,
      bedBath: `${beds ?? '-'} / ${baths ?? '-'}`,
      bedrooms: beds,
      bathrooms: baths,
      squareFeet: sqft,
      marketRent,
      listingRent,
      occupancyStatus,
      listingStatus: listing ? 'Listed' : 'Unlisted',
      availableDate: isoToUsDate(listing?.available_date || vacancy?.available_date) || undefined,
    };
  });

  // 5. Tenants (27 tenants)
  const tenants: Tenant[] = (tables['tenants'] ?? []).map((t) => ({
    id: t.tenant_id,
    name: t.display_label,
    status: t.status === 'Past' ? 'Past' : t.status === 'Future' ? 'Future' : 'Active',
    notes: t.communication_preference
      ? `Communication preference: ${t.communication_preference}`
      : undefined,
  }));

  // 6. Applicants (all 11 sanitized export rows preserved without inventing missing dates)
  const applicants: Applicant[] = (tables['applicants'] ?? []).map((a) => {
    const { firstName, lastName } = splitName(a.display_label);
    return {
      id: a.applicant_id,
      firstName,
      lastName,
      name: a.display_label,
      propertyId: a.property_id || '',
      unitId: a.unit_id || '',
      decisionStatus: mapApplicantDecisionStatus(a.status),
      applicationStatus: a.application_received_date ? 'Submitted' : 'Not started',
      onlineApplicationInviteSent: false,
      screeningStatus: 'Not requested',
      createdAt: isoToUsDate(a.application_received_date) || '',
    };
  });

  // 7. Prospects (18 prospects — preserve blank dates as empty, never invent a fallback date)
  const prospects: Prospect[] = (tables['prospects'] ?? []).map((pr) => {
    const { firstName, lastName } = splitName(pr.display_label);
    return {
      id: pr.prospect_id,
      firstName,
      lastName,
      name: pr.display_label,
      status: pr.prospect_status === 'Closed' ? 'Closed' : 'In Progress',
      createdAt: isoToUsDate(pr.created_date) || '',
      notes:
        pr.has_pets === 'Yes'
          ? 'Pets reported (sanitized snapshot).'
          : undefined,
    };
  });

  // 8. Leases (24 active/past/future leases + 9 draft leases = 33 lease objects)
  const participantsByLease = new Map<string, string[]>();
  for (const lp of tables['lease-participants'] ?? []) {
    const list = participantsByLease.get(lp.lease_id) ?? [];
    if (!list.includes(lp.tenant_id)) list.push(lp.tenant_id);
    participantsByLease.set(lp.lease_id, list);
  }
  const ledgerByLease = new Map<string, CsvRow[]>();
  for (const tle of tables['tenant-ledger-entries'] ?? []) {
    const list = ledgerByLease.get(tle.lease_id) ?? [];
    list.push(tle);
    ledgerByLease.set(tle.lease_id, list);
  }
  const unitMap = new Map(units.map((u) => [u.id, u]));
  const tenantMap = new Map(tenants.map((t) => [t.id, t]));
  const applicantMap = new Map(applicants.map((a) => [a.id, a]));

  const primaryLeases: Lease[] = (tables['leases'] ?? []).map((l) => {
    const tIds = participantsByLease.get(l.lease_id) ?? [];
    const prop = propMap.get(l.property_id);
    const unit = unitMap.get(l.unit_id);
    const tNames = tIds.map((id) => tenantMap.get(id)?.name).filter(Boolean).join(', ');
    // Never coerce blank scheduled rent to 0 or borrow unit market rent
    const rent = parseNullableNumber(l.rent_roll_scheduled_rent);
    const rawLedger = ledgerByLease.get(l.lease_id) ?? [];
    const ledgerEntries = rawLedger.map((entry) => {
      const signed = parseNullableNumber(entry.signed_amount) ?? 0;
      const isPayment = entry.transaction_kind === 'Payment' || signed < 0;
      return {
        id: entry.ledger_entry_id,
        date: isoToUsDate(entry.transaction_date) || entry.transaction_date,
        type: isPayment ? ('payment' as const) : ('charge' as const),
        amount: isPayment ? -Math.abs(signed) : Math.abs(signed),
        memo: `Imported ledger observation (${entry.gl_account_id})`,
        statusLabel: isPayment ? 'Imported payment' : 'Charge',
        allocations: [
          {
            accountId: entry.gl_account_id || 'rent-income',
            accountName: 'Rent Income',
            amount: Math.abs(signed),
          },
        ],
        depositId: null,
      };
    });

    const status: Lease['status'] =
      l.lease_status === 'Future'
        ? 'Future'
        : l.lease_status === 'Past'
          ? 'Past'
          : 'Active';

    return {
      id: l.lease_id,
      displayName: `${prop?.name ?? l.property_id} - ${unit?.label ?? l.unit_id}${tNames ? ` | ${tNames}` : ''}`,
      status,
      leaseType: l.lease_type ? mapLeaseType(l.lease_type) : 'Unknown',
      // Never invent fallback lease dates when source CSV is blank
      startDate: isoToUsDate(l.lease_start) || '',
      endDate: isoToUsDate(l.lease_end) || '',
      daysLeft: null,
      rentAmount: rent,
      // Observed Active status is NOT proof of eSignature or execution status
      signatureStatus: 'Unknown',
      eSignatureStatus: 'Unknown',
      leaseExecutionStatus: 'Unknown',
      propertyId: l.property_id,
      unitId: l.unit_id,
      tenantIds: tIds,
      applicantIds: [],
      isImportedObservation: true,
      ledgerEntries,
    };
  });

  const draftApplicantsMap = new Map<string, string[]>();
  for (const link of tables['draft-applicant-links'] ?? []) {
    const list = draftApplicantsMap.get(link.draft_id) ?? [];
    if (!list.includes(link.applicant_id)) list.push(link.applicant_id);
    draftApplicantsMap.set(link.draft_id, list);
  }

  const draftLeases: Lease[] = (tables['draft-leases'] ?? []).map((d) => {
    const appIds = draftApplicantsMap.get(d.draft_id) ?? [];
    const prop = propMap.get(d.property_id);
    const unit = unitMap.get(d.unit_id);
    // Only attach verified applicant links; NEVER synthesize a fake applicant ID from draft_party_label
    const participants = appIds.map((aid) => {
      const app = applicantMap.get(aid);
      return {
        kind: 'applicant' as const,
        id: aid,
        name: app?.name ?? aid,
      };
    });

    const rawEsign = (d.esignature_status ?? '').trim();
    const eSignatureStatus: Lease['eSignatureStatus'] =
      rawEsign === 'Not sent' || rawEsign === 'Sent' || rawEsign === 'Signed'
        ? rawEsign
        : 'Unknown';

    const rawExec = (d.execution_status ?? '').trim();
    const leaseExecutionStatus: Lease['leaseExecutionStatus'] =
      rawExec === 'Executed' || rawExec === 'Not executed' ? rawExec : 'Unknown';

    const signatureStatus: Lease['signatureStatus'] =
      rawExec === 'Not executed'
        ? 'Unsigned'
        : rawEsign === 'Signed'
          ? 'Signed'
          : 'Unknown';

    return {
      id: d.draft_id,
      displayName: `${prop?.name ?? d.property_id} - ${unit?.label ?? d.unit_id} | ${d.draft_party_label || 'Draft party'}`,
      status: 'Draft',
      leaseType: d.end_date ? 'Fixed' : 'Unknown',
      // Preserve source dates without inventing default start dates
      startDate: isoToUsDate(d.start_date) || '',
      endDate: isoToUsDate(d.end_date) || '',
      daysLeft: null,
      // Market rent is NOT contractual lease rent — leave null when absent from draft-leases.csv
      rentAmount: null,
      signatureStatus,
      eSignatureStatus,
      leaseExecutionStatus,
      propertyId: d.property_id,
      unitId: d.unit_id,
      tenantIds: [],
      applicantIds: appIds,
      participants,
      unlinkedDraftPartyLabel: appIds.length === 0 ? d.draft_party_label || undefined : undefined,
      isImportedObservation: true,
      ledgerEntries: [],
    };
  });

  // 9. Renewal offers (1) & Move-outs (1) — never hardcode expiration or fallback dates
  const renewalOffers: RenewalOffer[] = (tables['renewal-offers'] ?? []).map((ro) => ({
    id: ro.offer_id,
    leaseId: ro.lease_id,
    propertyId: ro.property_id,
    unitId: ro.unit_id,
    status: mapRenewalStatus(ro.offer_status),
    offerExpirationDate: null,
    createdAt: isoToUsDate(ro.last_updated) || '',
    updatedAt: isoToUsDate(ro.last_updated) || '',
    comments: ro.comments || undefined,
    offers: [],
    movedToAcceptedOffersQueue: false,
    isImportedObservation: true,
  }));

  const moveOutRecords: MoveOutRecord[] = (tables['move-outs'] ?? []).map((mo) => {
    const lease = primaryLeases.find((l) => l.id === mo.lease_id);
    return {
      id: mo.move_out_id,
      leaseId: mo.lease_id,
      propertyId: mo.property_id,
      unitId: mo.unit_id,
      tenantIds: lease?.tenantIds ?? [],
      status: 'Notice given',
      noticeGivenDate: isoToUsDate(mo.notice_date) || '',
      moveOutDate: isoToUsDate(mo.move_out_date) || '',
      reason: 'Scheduled move-out (sanitized snapshot)',
      queueComments: mo.comments || '',
      createdAt: isoToUsDate(mo.notice_date) || '',
    };
  });

  // 10. Vendors (33) & Bills (18 incomplete imported observations — NEVER fabricate bill date, property, unit, or GL account!)
  const vendors: Vendor[] = (tables['vendors'] ?? []).map((v) => ({
    id: v.vendor_id,
    name: v.display_label,
    category: v.category || undefined,
    isActive: true,
  }));

  const vendorBills: VendorBill[] = (tables['bills'] ?? []).map((b) => {
    const amount = parseNullableNumber(b.displayed_amount) ?? 0;
    const statusRaw = (b.displayed_status ?? '').trim();
    const status: VendorBill['status'] =
      statusRaw === 'Paid'
        ? 'Paid'
        : statusRaw === 'Overdue'
          ? 'Overdue'
          : statusRaw === 'Partially paid'
            ? 'Partially paid'
            : 'Due';
    const dueDate = isoToUsDate(b.due_date) || '';
    const paidDate = isoToUsDate(b.paid_date) || undefined;
    return {
      id: b.bill_id,
      // Original bill date is absent from bills.csv — keep empty/unknown instead of borrowing paidDate or dueDate
      date: '',
      dueDate,
      vendorId: b.vendor_id,
      referenceNumber: b.training_reference || b.bill_id,
      memo: b.memo || '',
      applyMarkups: false,
      status,
      hasAlert: status === 'Overdue',
      paidDate,
      // Missing source property, unit, and GL account allocation — NEVER fabricate a Repairs line on properties[0]
      lineItems: [],
      totalAmount: amount,
      isIncompleteObservation: true,
      sourceObservationStatus: statusRaw || 'Unknown',
      billDateUnknown: true,
      propertyAccountUnknown: true,
    };
  });

  // 11. Bank transactions (4 explicit bank register rows ONLY — NEVER the 2,458 GL lines!) & Reconciliations (2)
  const bankTransactions: BankTransaction[] = (tables['bank-transactions'] ?? []).map((bt) => ({
    id: bt.bank_transaction_id,
    bankAccountId: bt.bank_account_id,
    scope: 'company',
    date: isoToUsDate(bt.transaction_date) || bt.transaction_date,
    num: bt.deposit ? 'DEPS' : 'CHK',
    paidBy: bt.deposit ? 'Snapshot Deposit' : '',
    paidTo: bt.payment ? 'Snapshot Payment' : '',
    memo: bt.memo || '',
    paymentAmount: parseNullableNumber(bt.payment),
    depositAmount: parseNullableNumber(bt.deposit),
    cleared: bt.cleared_display === 'R' || bt.cleared_display === 'C',
    isReconciled: bt.cleared_display === 'R',
  }));

  // Bank reconciliations: source CSV has ONLY ending date & ending balance — leave opening & cleared figures strictly undefined
  const reconciliations: ReconciliationRecord[] = (tables['bank-reconciliations'] ?? []).map(
    (rec) => ({
      id: rec.reconciliation_id,
      bankAccountId: rec.bank_account_id,
      statementEndingDate: isoToUsDate(rec.statement_ending_date) || rec.statement_ending_date,
      statementEndingBalance: parseNullableNumber(rec.statement_ending_balance) ?? 0,
      fileCount: 0,
      beginningBalance: undefined,
      clearedChecksTotal: undefined,
      clearedDepositsTotal: undefined,
      unclearedChecksTotal: undefined,
      unclearedDepositsTotal: undefined,
      bookBalance: undefined,
      clearedTransactionIds: undefined,
      unclearedTransactionIds: undefined,
      completedAt: isoToUsDate(rec.statement_ending_date) || undefined,
      isImportedObservation: true,
    })
  );

  // 12. Staff identity aliases (5 read-only alias observations — NEVER treated as verified active users
  // or assigned invented roles/permissions), staff roles (10), & file metadata (1 metadata-only record)
  const staffMembers: StaffMember[] = (tables['staff-identity-aliases'] ?? []).map((s) => ({
    id: s.staff_id,
    name: s.display_label,
    role: undefined,
    isCurrentUser: false,
    isActive: false,
    isImportedAlias: true,
    verificationStatus: 'alias-observation',
  }));
  const staffMap = new Map(staffMembers.map((s) => [s.id, s.name]));

  const staffRoles: StaffRole[] = (tables['staff-roles'] ?? []).map((r) => {
    const rawPerm = (r.visible_permission_summary ?? '').trim();
    const isUnknown = !rawPerm || rawPerm.toLowerCase() === 'unknown';
    return {
      id: r.role_id,
      name: r.display_role,
      displayedUsers: parseNullableNumber(r.displayed_users) ?? undefined,
      permissionSummary: isUnknown ? undefined : rawPerm,
      permissionSummaryUnknown: isUnknown,
    };
  });

  const propertyFiles: PropertyFile[] = (tables['file-metadata'] ?? []).map((f) => ({
    id: f.file_id,
    propertyId: f.property_id || null,
    locationType: f.property_id ? 'Rental' : 'Account',
    title: f.filename,
    fileName: f.filename,
    category: f.category || 'Uncategorized',
    sharing: f.sharing_display || '',
    sharedWithOwners: false,
    sharedWithTenants: false,
    sizeBytes: 0,
    sizeLabel: 'Metadata only',
    mimeType: 'text/plain',
    uploadedAt: '',
    uploadedBy: staffMap.get(f.last_modified_by_staff_id) || f.last_modified_by_staff_id || 'Unknown',
    isMetadataOnlySnapshot: true,
  }));

  // 13. Phase 5 operational records: Tasks (22), Incoming queue membership (3), Projects (1),
  // Task-project links (1), Work orders (4). report-open-tasks.csv (22) stays strictly read-only in capturedReports!
  const incomingTaskIds = new Set(
    (tables['incoming-request-membership'] ?? []).map((m) => m.task_id)
  );

  const tasks: TaskItem[] = (tables['tasks'] ?? []).map((t) => {
    const ref = (t.training_reference ?? '').trim() || undefined;
    const rawSubject = (t.subject ?? '').trim() || '[redacted text]';
    const subject = ref ? `[TRAINING] ${ref} | ${rawSubject}` : rawSubject;
    const amountNum = parseNullableNumber(t.amount);
    const parsedType = normalizeImportedTaskType(t.task_type);
    const parsedStatus = normalizeImportedTaskStatus(t.status);
    const parsedPriority = normalizeImportedTaskPriority(t.priority);
    return {
      id: t.task_id,
      trainingReference: ref,
      subject,
      taskType: parsedType.value,
      status: parsedStatus.value,
      priority: parsedPriority.value,
      rawObservedTaskType: parsedType.rawObserved,
      rawObservedStatus: parsedStatus.rawObserved,
      rawObservedPriority: parsedPriority.rawObserved,
      category: (t.category ?? '').trim() || 'Uncategorized',
      propertyId: t.property_id?.trim() ? t.property_id.trim() : null,
      unitId: t.unit_id?.trim() ? t.unit_id.trim() : null,
      assigneeId: t.assignee_staff_id?.trim() ? t.assignee_staff_id.trim() : null,
      // Strictly derived from incoming-request-membership.csv (3 rows — never auto-derived from taskType!)
      inIncomingQueue: incomingTaskIds.has(t.task_id),
      createdDate: isoToUsDate(t.created_date) || '',
      dueDate: isoToUsDate(t.due_date) || null,
      lastUpdatedDate: isoToUsDate(t.last_updated_date) || undefined,
      estimatedAmount: amountNum !== null && amountNum > 0 ? amountNum : null,
      comments: [],
      isImportedObservation: true,
    };
  });

  const projects: ProjectItem[] = (tables['projects'] ?? []).map((p) => {
    const parsedStatus = normalizeImportedProjectStatus(p.status);
    return {
      id: p.project_id,
      name: p.display_label,
      category: 'Uncategorized',
      propertyId: p.property_id,
      unitId: null,
      status: parsedStatus.value,
      rawObservedStatus: parsedStatus.rawObserved,
      leadStaffId: p.lead_staff_id?.trim() ? p.lead_staff_id.trim() : null,
      createdDate: isoToUsDate(p.created_date) || '',
      dueDate: isoToUsDate(p.due_date) || null,
      closedDate: isoToUsDate(p.closed_date) || null,
      budget: parseNullableNumber(p.budget),
      isImportedObservation: true,
    };
  });

  const taskProjectLinks: TaskProjectLink[] = (tables['task-project-links'] ?? []).map((l) => ({
    id: l.task_project_link_id,
    taskId: l.task_id,
    projectId: l.project_id,
  }));

  const taskById = new Map(tasks.map((t) => [t.id, t]));
  const workOrders: WorkOrderItem[] = (tables['work-orders'] ?? []).map((wo) => {
    const parentTask = taskById.get(wo.task_id);
    const ref = (wo.training_reference ?? '').trim() || undefined;
    const amountNum = parseNullableNumber(wo.amount);
    const parsedStatus = normalizeImportedWorkOrderStatus(wo.status);
    const parsedPriority = normalizeImportedTaskPriority(wo.priority);
    return {
      id: wo.work_order_id,
      taskId: wo.task_id,
      trainingReference: ref,
      propertyId: wo.property_id?.trim() ? wo.property_id.trim() : null,
      unitId: wo.unit_id?.trim() ? wo.unit_id.trim() : null,
      vendorId: wo.vendor_id,
      assigneeId: wo.assignee_staff_id?.trim() ? wo.assignee_staff_id.trim() : null,
      subject:
        ref
          ? `[TRAINING] ${ref} | Work order (${wo.work_order_id})`
          : parentTask?.subject || `Work order ${wo.work_order_id}`,
      status: parsedStatus.value,
      rawObservedStatus: parsedStatus.rawObserved,
      vendorStatus: wo.vendor_status?.trim() || undefined,
      priority: parsedPriority.value,
      rawObservedPriority: parsedPriority.rawObserved,
      createdDate: isoToUsDate(wo.created_date) || '',
      dueDate: isoToUsDate(wo.due_date) || null,
      estimatedAmount: amountNum !== null && amountNum > 0 ? amountNum : null,
      makeVendorPreferred: false,
      sendWorkOrderLinkToVendor: false,
      linkedWorkOrderIds: [],
      isImportedObservation: true,
    };
  });

  // 14. Phase 6 read-only observations: email-drafts (1), announcements (1), resident-center-contacts (2),
  // payment-coupon-fixtures (40 — 20 without property/unit/lease links preserved as null), configuration-observations (4).
  // esignature-documents.csv has 0 rows (explicitly preserved as empty).
  const emailDrafts: EmailDraft[] = (tables['email-drafts'] ?? []).map((ed) => ({
    id: ed.email_draft_id,
    fromName: staffMap.get(ed.created_by_staff_id) || ed.created_by_staff_id || 'Unknown',
    fromEmail: '',
    recipientPropertyIds: [],
    individualRecipients: [],
    subject: (ed.list_display ?? '').trim() || '[redacted text]',
    body: '',
    attachments: [],
    createdBy: staffMap.get(ed.created_by_staff_id) || ed.created_by_staff_id || 'Unknown',
    createdAt: isoToUsDate(ed.last_edited) || ed.last_edited || '',
    lastEdited: isoToUsDate(ed.last_edited) || ed.last_edited || '',
    status: 'Draft',
    isImportedObservation: true,
    recipientSelectionNote: (ed.recipient_selection ?? '').trim() || 'unknown',
    attachmentsObservationNote: (ed.attachments ?? '').trim() || 'unknown',
  }));

  const announcements: ImportedAnnouncementObservation[] = (tables['announcements'] ?? []).map(
    (an) => ({
      id: an.announcement_id,
      displayLabel: (an.display_label ?? '').trim() || '[redacted title]',
      createdDate: isoToUsDate(an.created_date) || an.created_date || '',
      expirationDate: (an.expiration_date ?? '').trim() || 'unknown',
      status: (an.status ?? '').trim() || 'Unknown',
      isImportedObservation: true,
    })
  );

  const residentCenterContacts: ImportedResidentContactObservation[] = (
    tables['resident-center-contacts'] ?? []
  ).map((rc) => ({
    id: rc.resident_center_contact_id,
    category: (rc.category ?? '').trim() || 'Unknown',
    displayLabel: (rc.display_label ?? '').trim() || rc.resident_center_contact_id,
    isImportedObservation: true,
  }));

  const paymentCouponFixtures: ImportedPaymentCouponObservation[] = (
    tables['payment-coupon-fixtures'] ?? []
  ).map((cp) => ({
    id: cp.payment_coupon_id,
    propertyId: cp.property_id?.trim() ? cp.property_id.trim() : null,
    unitId: cp.unit_id?.trim() ? cp.unit_id.trim() : null,
    leaseId: cp.lease_id?.trim() ? cp.lease_id.trim() : null,
    frequency: (cp.frequency ?? '').trim() || 'Unknown',
    amount: parseNullableNumber(cp.payment_amount ?? cp.amount),
    isImportedObservation: true,
  }));

  const configurationObservations: ImportedConfigurationObservation[] = (
    tables['configuration-observations'] ?? []
  ).map((cfg) => ({
    id: cfg.configuration_id,
    area: (cfg.feature ?? cfg.area ?? '').trim() || cfg.configuration_id,
    status: (cfg.observed_status ?? cfg.status ?? '').trim() || 'Unknown',
    observedDetail: (cfg.note ?? cfg.observed_detail ?? '').trim() || '',
    isImportedObservation: true,
  }));

  const seedData: SeedData = {
    properties,
    rentalOwners,
    units,
    tenants,
    leases: [...primaryLeases, ...draftLeases],
    undepositedPayments: [],
    bankAccounts,
    bankTransactions,
    bankDeposits: [],
    reconciliations,
    vendors: vendors.map((v) => ({ ...v, isImportedObservation: true })),
    vendorBills,
    cashFlowRecords: [],
    reportCatalog: structuredClone(reportCatalog),
    propertyGroups: [],
    batchedReports: [],
    sharedOwnerFiles: [],
    reportSettings: structuredClone(DEFAULT_REPORT_SETTINGS),
    propertyNotes: [],
    propertyFiles,
    prospects,
    propertyRequests: [],
    applicants,
    renewalOffers,
    moveOutRecords,
    vacancyComments: [],
    staffMembers,
    staffRoles,
    tasks,
    workOrders,
    projects,
    taskProjectLinks,
    calendarEvents: [],
    emailDrafts,
    announcements,
    residentCenterContacts,
    paymentCouponFixtures,
    configurationObservations,
  };

  return {
    ok: validationReport.ok,
    provenance: DATASET_PROVENANCE,
    validationReport,
    normalizedSource,
    seedData,
    capturedReports,
    futurePhaseStaging,
  };
}
