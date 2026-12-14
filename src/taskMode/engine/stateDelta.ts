import type {
  BankAccount,
  BankDeposit,
  BankTransaction,
  BatchedReportItem,
  EmailDraft,
  Lease,
  Property,
  PropertyFile,
  SeedData,
  SharedOwnerFile,
  UndepositedPayment,
  Unit,
  Vendor,
  VendorBill,
} from '../../types/domain';
import { computeSha256Hex } from '../../utils/documentBlobStore';
import { migrateVendorBill } from '../../utils/billPayments';
import type { ScenarioAccountingContext } from '../../utils/scenarioAccounting';

/**
 * Canonical record-level state comparison and accounting-state digest utilities.
 *
 * Replaces count-only mutation checks so that modifying, replacing, or deleting an existing
 * record while preserving total array length is deterministically detected.
 * Harmless UI-only state (global search, sort direction, modal open state) is excluded by
 * comparing only canonical accounting & operational domain collections.
 */

export interface StateDeltaAllowlist {
  /** IDs of existing leases allowed to gain new ledger entries (existing entries still immutable unless listed) */
  allowedNewLedgerEntryLeaseIds?: string[];
  /** Specific existing ledger entry IDs allowed to change ONLY their depositId link */
  allowedDepositLinkLedgerEntryIds?: string[];
  /** Specific existing undeposited payment IDs allowed to be removed via deposit */
  allowedRemovedUndepositedPaymentIds?: string[];
  /** Allow newly created undeposited payments belonging to these lease IDs */
  allowedNewUndepositedPaymentLeaseIds?: string[];
  /** Allow new bank deposits */
  allowNewBankDeposits?: boolean;
  /** Allow new bank transactions */
  allowNewBankTransactions?: boolean;
  /** Allow new vendor bills */
  allowNewVendorBills?: boolean;
  /** Existing vendor bill IDs allowed to receive payments (core coding/amount/ref still checked separately) */
  allowedPaidBillIds?: string[];
  /** Existing vendor bill IDs allowed to change ONLY their attachments array (all financial fields immutable) */
  allowedAttachmentOnlyBillIds?: string[];
}

export interface StateDeltaViolation {
  collection: string;
  recordId: string;
  kind: 'modified' | 'deleted' | 'added';
  detail: string;
}

export interface StateDeltaReport {
  ok: boolean;
  violations: StateDeltaViolation[];
  summary: string;
}

function stableStringify(value: unknown): string {
  if (value === null || value === undefined) return JSON.stringify(value);
  if (typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  const entries: string[] = [];
  for (const key of keys) {
    const val = obj[key];
    if (val === undefined) continue;
    entries.push(`${JSON.stringify(key)}:${stableStringify(val)}`);
  }
  return `{${entries.join(',')}}`;
}

function canonicalizeCollectionById<T extends { id: string }>(items: T[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const item of items) {
    map.set(item.id, stableStringify(item));
  }
  return map;
}

function compareSimpleCollection<T extends { id: string }>(
  collection: string,
  initialItems: T[],
  currentItems: T[],
  allowNew = false
): StateDeltaViolation[] {
  const violations: StateDeltaViolation[] = [];
  const initMap = canonicalizeCollectionById(initialItems);
  const currMap = canonicalizeCollectionById(currentItems);

  for (const [id, initJson] of initMap.entries()) {
    const currJson = currMap.get(id);
    if (currJson === undefined) {
      violations.push({
        collection,
        recordId: id,
        kind: 'deleted',
        detail: `Existing ${collection} record "${id}" was deleted or replaced.`,
      });
    } else if (currJson !== initJson) {
      violations.push({
        collection,
        recordId: id,
        kind: 'modified',
        detail: `Existing ${collection} record "${id}" was modified.`,
      });
    }
  }

  if (!allowNew) {
    for (const id of currMap.keys()) {
      if (!initMap.has(id)) {
        violations.push({
          collection,
          recordId: id,
          kind: 'added',
          detail: `Unexpected ${collection} record "${id}" was added.`,
        });
      }
    }
  }

  return violations;
}

function stripBillAttachments(bill: VendorBill): Omit<VendorBill, 'attachments'> {
  const { attachments: _omit, ...rest } = migrateVendorBill(bill);
  return rest;
}

function compareVendorBills(
  initialBills: VendorBill[],
  currentBills: VendorBill[],
  allowlist: StateDeltaAllowlist
): StateDeltaViolation[] {
  const violations: StateDeltaViolation[] = [];
  const allowedPaid = new Set(allowlist.allowedPaidBillIds ?? []);
  const allowedAttachOnly = new Set(allowlist.allowedAttachmentOnlyBillIds ?? []);
  const initById = new Map(initialBills.map((b) => [b.id, migrateVendorBill(b)]));
  const currById = new Map(currentBills.map((b) => [b.id, migrateVendorBill(b)]));

  for (const [id, initBill] of initById.entries()) {
    const currBill = currById.get(id);
    if (!currBill) {
      violations.push({
        collection: 'vendorBills',
        recordId: id,
        kind: 'deleted',
        detail: `Existing vendor bill "${initBill.referenceNumber || id}" (${id}) was deleted or replaced.`,
      });
      continue;
    }

    if (allowedPaid.has(id)) {
      // Core immutable fields (vendor, ref, billDate, dueDate, totalAmount, lineItems) must remain identical
      const initCore = stableStringify({
        id: initBill.id,
        date: initBill.date,
        dueDate: initBill.dueDate,
        vendorId: initBill.vendorId,
        referenceNumber: initBill.referenceNumber,
        totalAmount: initBill.totalAmount,
        lineItems: initBill.lineItems,
      });
      const currCore = stableStringify({
        id: currBill.id,
        date: currBill.date,
        dueDate: currBill.dueDate,
        vendorId: currBill.vendorId,
        referenceNumber: currBill.referenceNumber,
        totalAmount: currBill.totalAmount,
        lineItems: currBill.lineItems,
      });
      if (initCore !== currCore) {
        violations.push({
          collection: 'vendorBills',
          recordId: id,
          kind: 'modified',
          detail: `Core invoice coding/amounts on payable bill "${initBill.referenceNumber || id}" were altered.`,
        });
      }
      continue;
    }

    if (allowedAttachOnly.has(id)) {
      if (stableStringify(stripBillAttachments(initBill)) !== stableStringify(stripBillAttachments(currBill))) {
        violations.push({
          collection: 'vendorBills',
          recordId: id,
          kind: 'modified',
          detail: `Financial fields or payment status on bill "${initBill.referenceNumber || id}" changed during attachment update.`,
        });
      }
      continue;
    }

    if (stableStringify(initBill) !== stableStringify(currBill)) {
      violations.push({
        collection: 'vendorBills',
        recordId: id,
        kind: 'modified',
        detail: `Unrelated existing vendor bill "${initBill.referenceNumber || id}" (${id}) was modified.`,
      });
    }
  }

  if (!allowlist.allowNewVendorBills) {
    for (const [id, currBill] of currById.entries()) {
      if (!initById.has(id)) {
        violations.push({
          collection: 'vendorBills',
          recordId: id,
          kind: 'added',
          detail: `Unexpected new vendor bill "${currBill.referenceNumber || id}" (${id}) was created.`,
        });
      }
    }
  }

  return violations;
}

function compareLeases(
  initialLeases: Lease[],
  currentLeases: Lease[],
  allowlist: StateDeltaAllowlist
): StateDeltaViolation[] {
  const violations: StateDeltaViolation[] = [];
  const allowedNewEntryLeases = new Set(allowlist.allowedNewLedgerEntryLeaseIds ?? []);
  const allowedDepositLinkEntries = new Set(allowlist.allowedDepositLinkLedgerEntryIds ?? []);

  const initById = new Map(initialLeases.map((l) => [l.id, l]));
  const currById = new Map(currentLeases.map((l) => [l.id, l]));

  for (const [id, initLease] of initById.entries()) {
    const currLease = currById.get(id);
    if (!currLease) {
      violations.push({
        collection: 'leases',
        recordId: id,
        kind: 'deleted',
        detail: `Existing lease "${id}" was deleted or replaced.`,
      });
      continue;
    }

    // Lease metadata (excluding ledgerEntries) must always stay untouched
    const { ledgerEntries: initEntries, ...initMeta } = initLease;
    const { ledgerEntries: currEntries, ...currMeta } = currLease;
    if (stableStringify(initMeta) !== stableStringify(currMeta)) {
      violations.push({
        collection: 'leases',
        recordId: id,
        kind: 'modified',
        detail: `Lease metadata on "${id}" was modified.`,
      });
    }

    const initEntryMap = new Map(initEntries.map((e) => [e.id, e]));
    const currEntryMap = new Map(currEntries.map((e) => [e.id, e]));

    for (const [entryId, initEntry] of initEntryMap.entries()) {
      const currEntry = currEntryMap.get(entryId);
      if (!currEntry) {
        violations.push({
          collection: 'leaseLedgerEntries',
          recordId: `${id}:${entryId}`,
          kind: 'deleted',
          detail: `Existing ledger entry "${entryId}" on lease "${id}" was deleted or replaced.`,
        });
        continue;
      }

      if (allowedDepositLinkEntries.has(entryId)) {
        const { depositId: _a, ...initRest } = initEntry;
        const { depositId: _b, ...currRest } = currEntry;
        if (stableStringify(initRest) !== stableStringify(currRest)) {
          violations.push({
            collection: 'leaseLedgerEntries',
            recordId: `${id}:${entryId}`,
            kind: 'modified',
            detail: `Existing ledger entry "${entryId}" on lease "${id}" was altered beyond deposit linkage.`,
          });
        }
      } else if (stableStringify(initEntry) !== stableStringify(currEntry)) {
        violations.push({
          collection: 'leaseLedgerEntries',
          recordId: `${id}:${entryId}`,
          kind: 'modified',
          detail: `Existing ledger entry "${entryId}" on lease "${id}" was modified.`,
        });
      }
    }

    for (const entryId of currEntryMap.keys()) {
      if (!initEntryMap.has(entryId) && !allowedNewEntryLeases.has(id)) {
        violations.push({
          collection: 'leaseLedgerEntries',
          recordId: `${id}:${entryId}`,
          kind: 'added',
          detail: `Unexpected ledger entry "${entryId}" was posted to lease "${id}".`,
        });
      }
    }
  }

  for (const id of currById.keys()) {
    if (!initById.has(id)) {
      violations.push({
        collection: 'leases',
        recordId: id,
        kind: 'added',
        detail: `Unexpected lease "${id}" was added.`,
      });
    }
  }

  return violations;
}

function compareUndepositedPayments(
  initialItems: UndepositedPayment[],
  currentItems: UndepositedPayment[],
  allowlist: StateDeltaAllowlist
): StateDeltaViolation[] {
  const violations: StateDeltaViolation[] = [];
  const allowedRemoved = new Set(allowlist.allowedRemovedUndepositedPaymentIds ?? []);
  const allowedNewLeases = new Set(allowlist.allowedNewUndepositedPaymentLeaseIds ?? []);

  const initById = new Map(initialItems.map((p) => [p.id, p]));
  const currById = new Map(currentItems.map((p) => [p.id, p]));

  for (const [id, initP] of initById.entries()) {
    const currP = currById.get(id);
    if (!currP) {
      if (!allowedRemoved.has(id)) {
        violations.push({
          collection: 'undepositedPayments',
          recordId: id,
          kind: 'deleted',
          detail: `Existing undeposited payment "${id}" was unexpectedly removed or deposited.`,
        });
      }
      continue;
    }
    if (stableStringify(initP) !== stableStringify(currP)) {
      violations.push({
        collection: 'undepositedPayments',
        recordId: id,
        kind: 'modified',
        detail: `Existing undeposited payment "${id}" was modified.`,
      });
    }
  }

  for (const [id, currP] of currById.entries()) {
    if (!initById.has(id) && !allowedNewLeases.has(currP.leaseId)) {
      violations.push({
        collection: 'undepositedPayments',
        recordId: id,
        kind: 'added',
        detail: `Unexpected undeposited payment "${id}" was added for lease "${currP.leaseId}".`,
      });
    }
  }

  return violations;
}

/**
 * Compares canonical accounting and operational records between initial scenario state and
 * current workspace state, allowing ONLY changes explicitly declared in `allowlist`.
 */
export function compareCanonicalAccountingState(
  initialState: SeedData,
  currentState: SeedData,
  allowlist: StateDeltaAllowlist = {},
  initialContext?: ScenarioAccountingContext,
  currentContext?: ScenarioAccountingContext
): StateDeltaReport {
  const violations: StateDeltaViolation[] = [
    ...compareSimpleCollection<Property>('properties', initialState.properties, currentState.properties, false),
    ...compareSimpleCollection<Unit>('units', initialState.units, currentState.units, false),
    ...compareSimpleCollection('tenants', initialState.tenants, currentState.tenants, false),
    ...compareSimpleCollection<Vendor>('vendors', initialState.vendors, currentState.vendors, false),
    ...compareSimpleCollection<BankAccount>(
      'bankAccounts',
      initialState.bankAccounts,
      currentState.bankAccounts,
      false
    ),
    ...compareLeases(initialState.leases, currentState.leases, allowlist),
    ...compareUndepositedPayments(
      initialState.undepositedPayments,
      currentState.undepositedPayments,
      allowlist
    ),
    ...compareVendorBills(initialState.vendorBills, currentState.vendorBills, allowlist),
    ...compareSimpleCollection<BankTransaction>(
      'bankTransactions',
      initialState.bankTransactions,
      currentState.bankTransactions,
      Boolean(allowlist.allowNewBankTransactions)
    ),
    ...compareSimpleCollection<BankDeposit>(
      'bankDeposits',
      initialState.bankDeposits,
      currentState.bankDeposits,
      Boolean(allowlist.allowNewBankDeposits)
    ),
    ...compareSimpleCollection<SharedOwnerFile>(
      'sharedOwnerFiles',
      initialState.sharedOwnerFiles,
      currentState.sharedOwnerFiles,
      false
    ),
    ...compareSimpleCollection<BatchedReportItem>(
      'batchedReports',
      initialState.batchedReports,
      currentState.batchedReports,
      false
    ),
    ...compareSimpleCollection<PropertyFile>(
      'propertyFiles',
      initialState.propertyFiles,
      currentState.propertyFiles,
      false
    ),
    ...compareSimpleCollection<EmailDraft>(
      'emailDrafts',
      initialState.emailDrafts,
      currentState.emailDrafts,
      false
    ),
    ...compareSimpleCollection(
      'announcements',
      initialState.announcements,
      currentState.announcements,
      false
    ),
    ...compareSimpleCollection('tasks', initialState.tasks, currentState.tasks, false),
    ...compareSimpleCollection('workOrders', initialState.workOrders, currentState.workOrders, false),
    ...compareSimpleCollection('projects', initialState.projects, currentState.projects, false),
    ...compareSimpleCollection(
      'calendarEvents',
      initialState.calendarEvents,
      currentState.calendarEvents,
      false
    ),
  ];

  if (initialContext && currentContext) {
    const initCtx = stableStringify({
      scenarioId: initialContext.scenarioId,
      scenarioVersion: initialContext.scenarioVersion,
      controlledDate: initialContext.controlledDate,
      openingBalanceDate: initialContext.openingBalanceDate,
      includeLegacySampleNovemberBaseline: initialContext.includeLegacySampleNovemberBaseline,
      openingAccountBalances: initialContext.openingAccountBalances,
    });
    const currCtx = stableStringify({
      scenarioId: currentContext.scenarioId,
      scenarioVersion: currentContext.scenarioVersion,
      controlledDate: currentContext.controlledDate,
      openingBalanceDate: currentContext.openingBalanceDate,
      includeLegacySampleNovemberBaseline: currentContext.includeLegacySampleNovemberBaseline,
      openingAccountBalances: currentContext.openingAccountBalances,
    });
    if (initCtx !== currCtx) {
      violations.push({
        collection: 'scenarioContext',
        recordId: initialContext.scenarioId,
        kind: 'modified',
        detail: 'Scenario accounting settings or controlled clock were altered.',
      });
    }
  }

  return {
    ok: violations.length === 0,
    violations,
    summary:
      violations.length === 0
        ? 'All unrelated accounting, property, vendor, lease, and sharing records match the canonical initial state.'
        : violations.map((v) => v.detail).join(' '),
  };
}

/**
 * Computes a deterministic SHA-256 digest of the canonical accounting state for provenance
 * verification on generated artifacts, submissions, and scenario initial-state checks.
 */
export async function computeAccountingStateDigest(
  state: SeedData,
  scenarioContext?: ScenarioAccountingContext
): Promise<string> {
  const canonicalPayload = stableStringify({
    scenarioContext: scenarioContext
      ? {
          scenarioId: scenarioContext.scenarioId,
          scenarioVersion: scenarioContext.scenarioVersion,
          controlledDate: scenarioContext.controlledDate,
          openingBalanceDate: scenarioContext.openingBalanceDate,
          includeLegacySampleNovemberBaseline: scenarioContext.includeLegacySampleNovemberBaseline,
          openingAccountBalances: scenarioContext.openingAccountBalances,
        }
      : null,
    properties: state.properties,
    units: state.units,
    tenants: state.tenants,
    leases: state.leases,
    undepositedPayments: state.undepositedPayments,
    bankAccounts: state.bankAccounts,
    bankTransactions: state.bankTransactions,
    bankDeposits: state.bankDeposits,
    vendors: state.vendors,
    vendorBills: state.vendorBills.map((b) => migrateVendorBill(b)),
    sharedOwnerFiles: state.sharedOwnerFiles,
    batchedReports: state.batchedReports,
    propertyFiles: state.propertyFiles,
    emailDrafts: state.emailDrafts,
    announcements: state.announcements,
  });

  return computeSha256Hex(new TextEncoder().encode(canonicalPayload));
}
