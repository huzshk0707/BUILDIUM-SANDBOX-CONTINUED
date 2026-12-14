import type {
  BankDeposit,
  BankTransaction,
  Lease,
  LedgerEntry,
  SeedData,
  Tenant,
  UndepositedPayment,
  VendorBill,
} from '../../types/domain';
import type {
  BuiltTaskScenario,
  GradingCheckResult,
  TaskSourceArtifactSpec,
} from '../../types/taskMode';
import { createSeedSnapshot } from '../../data/seed';
import { createCleanScenarioContext } from '../../utils/scenarioAccounting';
import { parseUsDate } from '../../utils/ledger';
import { loadAndVerifyArtifactBytes } from '../../utils/documentBlobStore';
import { round2 } from '../engine/gradingHelpers';

export interface CleanScenarioOptions {
  scenarioId: string;
  scenarioVersion?: string;
  label: string;
  controlledDate?: string;
  openingBalanceDate?: string;
  trustOpeningCash?: number;
  rentOpeningCash?: number;
  /** Map of leaseId -> initial ledgerEntries (other leases cleared to []) */
  leaseLedgers?: Record<string, LedgerEntry[]>;
  /** Optional overrides for lease rentAmount / tenantIds / displayName */
  leaseOverrides?: Record<string, Partial<Lease>>;
  /** Optional extra/overridden tenants */
  extraTenants?: Tenant[];
  undepositedPayments?: UndepositedPayment[];
  bankDeposits?: BankDeposit[];
  bankTransactions?: BankTransaction[];
  vendorBills?: VendorBill[];
  sourceArtifacts?: TaskSourceArtifactSpec[];
}

/**
 * Creates a completely clean, deterministic, isolated task scenario starting from canonical
 * properties, units, tenants, leases, vendors, and bank accounts with zero unrelated legacy noise.
 */
export function buildCleanTaskScenario(opts: CleanScenarioOptions): BuiltTaskScenario {
  const base = createSeedSnapshot();
  const scenarioVersion = opts.scenarioVersion ?? '1.0.0';
  const controlledDate = opts.controlledDate ?? '11/30/2026';
  const openingBalanceDate = opts.openingBalanceDate ?? '10/31/2026';
  const trustOpeningCash = opts.trustOpeningCash ?? 1500;
  const rentOpeningCash = opts.rentOpeningCash ?? 2500;

  // Merge optional extra/overridden tenants cleanly
  const tenantMap = new Map(base.tenants.map((t) => [t.id, structuredClone(t)]));
  if (opts.extraTenants) {
    for (const t of opts.extraTenants) {
      tenantMap.set(t.id, structuredClone(t));
    }
  }

  // Clear all lease ledgers first, then populate exact scenario entries
  const leases: Lease[] = base.leases.map((lease) => {
    const override = opts.leaseOverrides?.[lease.id];
    const entries = opts.leaseLedgers?.[lease.id]
      ? structuredClone(opts.leaseLedgers[lease.id])
      : [];
    return {
      ...structuredClone(lease),
      ...(override ? structuredClone(override) : {}),
      ledgerEntries: entries,
    };
  });

  const seedData: SeedData = {
    ...base,
    tenants: Array.from(tenantMap.values()),
    leases,
    vendorBills: structuredClone(opts.vendorBills ?? []),
    bankTransactions: structuredClone(opts.bankTransactions ?? []),
    bankDeposits: structuredClone(opts.bankDeposits ?? []),
    undepositedPayments: structuredClone(opts.undepositedPayments ?? []),
    reconciliations: [],
    cashFlowRecords: [],
    propertyGroups: [],
    batchedReports: [],
    sharedOwnerFiles: [],
    propertyFiles: [],
    propertyNotes: [],
    emailDrafts: [],
    announcements: [],
    tasks: [],
    workOrders: [],
    projects: [],
    taskProjectLinks: [],
    calendarEvents: [],
    bankAccounts: base.bankAccounts.map((acct) => ({
      ...acct,
      balance: acct.id === 'acct-trust' ? trustOpeningCash : rentOpeningCash,
    })),
  };

  const scenarioContext = createCleanScenarioContext({
    scenarioId: opts.scenarioId,
    scenarioVersion,
    label: opts.label,
    controlledDate,
    openingBalanceDate,
    includeLegacySampleNovemberBaseline: false,
    openingAccountBalances: [
      {
        propertyId: 'prop-cedar-court',
        accountId: 'asset-cash',
        accountName: 'Operating Trust Cash',
        category: 'asset',
        amount: trustOpeningCash,
        basis: 'Both',
      },
      {
        propertyId: 'prop-sample',
        accountId: 'asset-cash',
        accountName: 'Rent Account Cash',
        category: 'asset',
        amount: rentOpeningCash,
        basis: 'Both',
      },
    ],
    propertyReserves: {
      'prop-cedar-court': 0,
      'prop-sample': 0,
    },
    initialRecords: {
      propertyIds: seedData.properties.map((p) => p.id),
      unitIds: seedData.units.map((u) => u.id),
      vendorBillIds: seedData.vendorBills.map((b) => b.id),
      bankTransactionIds: seedData.bankTransactions.map((t) => t.id),
      documentReferences: (opts.sourceArtifacts ?? []).map((doc) => ({
        id: doc.id,
        fileName: doc.fileName,
        sha256: doc.sha256,
        description: doc.description,
      })),
    },
  });

  return {
    scenarioId: opts.scenarioId,
    scenarioVersion,
    seedData,
    scenarioContext,
  };
}

/**
 * Computes net lease balance (positive = tenant owes, negative = tenant credit)
 * optionally filtered to entries dated on or before `asOfDate`.
 */
export function computeLeaseBalanceAsOf(lease: Lease, asOfDate?: string): number {
  const cutoffMs = asOfDate ? parseUsDate(asOfDate) : 0;
  let total = 0;
  for (const entry of lease.ledgerEntries) {
    if (cutoffMs) {
      const entryMs = parseUsDate(entry.date);
      if (!entryMs || entryMs > cutoffMs) continue;
    }
    total = round2(total + entry.amount);
  }
  return round2(total);
}

/**
 * Returns newly added ledger entries on a specific lease compared against the initial snapshot.
 */
export function getNewLedgerEntries(
  initialState: SeedData,
  currentState: SeedData,
  leaseId: string
): LedgerEntry[] {
  const initLease = initialState.leases.find((l) => l.id === leaseId);
  const currLease = currentState.leases.find((l) => l.id === leaseId);
  if (!currLease) return [];
  const initIds = new Set((initLease?.ledgerEntries ?? []).map((e) => e.id));
  return currLease.ledgerEntries.filter((e) => !initIds.has(e.id));
}

/**
 * Verifies that a VendorBill has an attachment stored in the attempt namespace whose verified
 * binary bytes match the expected source artifact's exact byte length and SHA-256 hash.
 */
export async function verifyBillMatchesSourceArtifact(input: {
  bill: VendorBill | undefined;
  expectedDoc: TaskSourceArtifactSpec;
  namespace: string;
  checkId: string;
  label: string;
}): Promise<GradingCheckResult> {
  const { bill, expectedDoc, namespace, checkId, label } = input;
  if (!bill) {
    return {
      id: checkId,
      label,
      passed: false,
      severity: 'critical',
      detail: `Cannot verify attachment (${expectedDoc.fileName}) because the target bill was not found.`,
    };
  }
  const attachments = bill.attachments ?? [];
  if (attachments.length === 0) {
    return {
      id: checkId,
      label,
      passed: false,
      severity: 'critical',
      detail: `Bill ${bill.referenceNumber || bill.id} has no attached file. Attach ${expectedDoc.fileName}.`,
    };
  }

  const reasons: string[] = [];
  for (const att of attachments) {
    if (att.environmentId !== namespace) {
      reasons.push(`attachment "${att.fileName}" belongs to a different environment namespace`);
      continue;
    }
    const verified = await loadAndVerifyArtifactBytes(
      att.artifactId,
      att.sha256,
      att.fileName,
      namespace
    );
    if (!verified.ok) {
      reasons.push(verified.error);
      continue;
    }
    if (
      verified.sha256 === expectedDoc.sha256 &&
      verified.bytes.byteLength === expectedDoc.sizeBytes
    ) {
      return {
        id: checkId,
        label,
        passed: true,
        severity: 'critical',
        detail: `Verified ${expectedDoc.fileName} attached (${expectedDoc.sizeBytes} bytes, SHA-256 ${expectedDoc.sha256.slice(0, 12)}…).`,
      };
    }
    reasons.push(
      `attached file "${att.fileName}" (${verified.bytes.byteLength} bytes, SHA-256 ${verified.sha256.slice(0, 12)}) does not match ${expectedDoc.fileName}`
    );
  }

  return {
    id: checkId,
    label,
    passed: false,
    severity: 'critical',
    detail: reasons.join('; '),
  };
}

export function isRentIncomeAccount(accountIdOrName: string | undefined): boolean {
  const norm = (accountIdOrName ?? '').trim().toLowerCase();
  return (
    norm === 'rent-income' ||
    norm === 'rent income' ||
    norm === 'acct-rent-income' ||
    norm === '4000'
  );
}

export function isRepairsAccount(accountId: string | undefined): boolean {
  const norm = (accountId ?? '').trim().toLowerCase();
  return norm === 'repairs' || norm === 'repairs & maintenance' || norm === 'repairs-maintenance';
}
