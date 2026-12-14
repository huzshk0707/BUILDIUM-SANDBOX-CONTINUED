import type { SeedData, VendorBill } from '../../types/domain';
import { createSeedSnapshot } from '../../data/seed';
import {
  createCleanScenarioContext,
  type ScenarioAccountingContext,
} from '../../utils/scenarioAccounting';
import { computeSha256Hex } from '../../utils/documentBlobStore';

export const EXP01_TASK_ID = 'EXP-01';
export const EXP01_TASK_VERSION = '1.0.0';
export const EXP01_SCENARIO_ID = 'exp-01-cedar-court-cc318';
export const EXP01_SCENARIO_VERSION = '1.0.0';

/**
 * Original fictional vendor invoice supplied verbatim in Pam-Phase-8-planning-kit.zip
 * and served for learner inspection/download from public/task-assets/EXP-01/CC-318.pdf.
 */
export const EXP01_INVOICE_FILENAME = 'CC-318.pdf';
export const EXP01_INVOICE_ASSET_PATH = '/task-assets/EXP-01/CC-318.pdf';
export const EXP01_INVOICE_SIZE_BYTES = 65819;
export const EXP01_INVOICE_SHA256 =
  'b40ff4af1fab67b9aaf9f55a2bac22f7d901c306aacdbc2f354b0f9afe10fdfc';

export const EXP01_INITIAL_CEDAR_BILL: VendorBill = {
  id: 'bill-exp01-cc201',
  date: '10/10/2026',
  dueDate: '10/20/2026',
  vendorId: 'vnd-sample',
  referenceNumber: 'CC-201',
  memo: 'Cedar Court exterior lighting repair — prior unpaid invoice',
  applyMarkups: false,
  status: 'Overdue',
  hasAlert: false,
  lineItems: [
    {
      id: 'li-exp01-cc201-1',
      propertyId: 'prop-cedar-court',
      unitId: 'property-level',
      accountId: 'repairs',
      description: 'Exterior lighting repair',
      amount: 90,
    },
  ],
  totalAmount: 90,
};

export const EXP01_DISTRACTOR_SAMPLE_BILL: VendorBill = {
  id: 'bill-exp01-mc102',
  date: '11/12/2026',
  dueDate: '11/22/2026',
  vendorId: 'vnd-sample',
  referenceNumber: 'MC-102',
  memo: 'Sample property hallway maintenance — unrelated property bill',
  applyMarkups: false,
  status: 'Overdue',
  hasAlert: false,
  lineItems: [
    {
      id: 'li-exp01-mc102-1',
      propertyId: 'prop-sample',
      unitId: 'property-level',
      accountId: 'repairs',
      description: 'Hallway fixture replacement',
      amount: 75,
    },
  ],
  totalAmount: 75,
};

export interface BuiltTaskScenario {
  scenarioId: string;
  scenarioVersion: string;
  seedData: SeedData;
  scenarioContext: ScenarioAccountingContext;
}

/**
 * Builds the controlled, isolated starting dataset for EXP-01:
 * - Cedar Court [TRAINING] (Unit 1) with existing unpaid CC-201 ($90, due 10/20/2026) and NO other Cedar bills
 * - Unrelated Sample property distractor bill MC-102 ($75, unpaid)
 * - No CC-318 bill initially
 * - Clean scenario accounting context (includeLegacySampleNovemberBaseline: false) with explicit opening cash
 * - Zero shared owner files, zero batched reports, zero email drafts, zero bank payment transactions
 */
export function buildExp01Scenario(): BuiltTaskScenario {
  const base = createSeedSnapshot();

  const seedData: SeedData = {
    ...base,
    vendorBills: [
      structuredClone(EXP01_INITIAL_CEDAR_BILL),
      structuredClone(EXP01_DISTRACTOR_SAMPLE_BILL),
    ],
    bankTransactions: [],
    bankDeposits: [],
    undepositedPayments: [],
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
      balance: acct.id === 'acct-trust' ? 1500 : 2000,
    })),
  };

  const scenarioContext = createCleanScenarioContext({
    scenarioId: EXP01_SCENARIO_ID,
    scenarioVersion: EXP01_SCENARIO_VERSION,
    label: 'EXP-01 — Cedar Court CC-318 Vendor Bill',
    controlledDate: '11/30/2026',
    openingBalanceDate: '10/31/2026',
    includeLegacySampleNovemberBaseline: false,
    openingAccountBalances: [
      {
        propertyId: 'prop-cedar-court',
        accountId: 'asset-cash',
        accountName: 'Operating Trust Cash',
        category: 'asset',
        amount: 1500,
        basis: 'Both',
      },
      {
        propertyId: 'prop-sample',
        accountId: 'asset-cash',
        accountName: 'Rent Account Cash',
        category: 'asset',
        amount: 2000,
        basis: 'Both',
      },
    ],
    propertyReserves: {
      'prop-cedar-court': 0,
      'prop-sample': 0,
    },
    initialRecords: {
      propertyIds: ['prop-cedar-court', 'prop-sample'],
      unitIds: ['unit-cedar-1', 'unit-a', 'unit-b', 'unit-training-05'],
      vendorBillIds: [EXP01_INITIAL_CEDAR_BILL.id, EXP01_DISTRACTOR_SAMPLE_BILL.id],
      bankTransactionIds: [],
      documentReferences: [
        {
          id: 'src-exp01-cc318',
          fileName: EXP01_INVOICE_FILENAME,
          sha256: EXP01_INVOICE_SHA256,
          description: 'Original fictional vendor invoice CC-318.pdf',
        },
      ],
    },
  });

  return {
    scenarioId: EXP01_SCENARIO_ID,
    scenarioVersion: EXP01_SCENARIO_VERSION,
    seedData,
    scenarioContext,
  };
}

/**
 * Computes a deterministic SHA-256 hash of a scenario's immutable initial accounting records
 * for audit provenance on each TaskAttemptRecord.
 */
export async function computeCanonicalScenarioHash(
  seedData: SeedData,
  scenarioContext: ScenarioAccountingContext
): Promise<string> {
  const payload = JSON.stringify({
    scenarioId: scenarioContext.scenarioId,
    scenarioVersion: scenarioContext.scenarioVersion,
    controlledDate: scenarioContext.controlledDate,
    openingBalanceDate: scenarioContext.openingBalanceDate,
    properties: seedData.properties.map((p) => p.id),
    units: seedData.units.map((u) => u.id),
    vendors: seedData.vendors.map((v) => v.id),
    vendorBills: seedData.vendorBills,
    bankTransactions: seedData.bankTransactions,
    sharedOwnerFiles: seedData.sharedOwnerFiles,
  });
  return computeSha256Hex(new TextEncoder().encode(payload));
}

/**
 * Loads the original unmodified CC-318.pdf bytes and strictly verifies its SHA-256 digest
 * and exact byte length before returning it to the learner or automated test.
 */
export async function loadVerifiedExp01InvoiceBytes(): Promise<{
  bytes: Uint8Array;
  sha256: string;
  sizeBytes: number;
}> {
  let bytes: Uint8Array;

  if (typeof window !== 'undefined' && typeof fetch === 'function') {
    const res = await fetch(EXP01_INVOICE_ASSET_PATH);
    if (!res.ok) {
      throw new Error(`Unable to load original invoice ${EXP01_INVOICE_FILENAME} (HTTP ${res.status}).`);
    }
    bytes = new Uint8Array(await res.arrayBuffer());
  } else {
    const { readFile } = await import('node:fs/promises');
    const { resolve } = await import('node:path');
    const filePath = resolve(process.cwd(), 'public', 'task-assets', 'EXP-01', EXP01_INVOICE_FILENAME);
    bytes = new Uint8Array(await readFile(filePath));
  }

  const sha256 = await computeSha256Hex(bytes);
  if (bytes.byteLength !== EXP01_INVOICE_SIZE_BYTES || sha256 !== EXP01_INVOICE_SHA256) {
    throw new Error(
      `Integrity error for ${EXP01_INVOICE_FILENAME}: expected ${EXP01_INVOICE_SIZE_BYTES} bytes / ${EXP01_INVOICE_SHA256.slice(0, 12)}, got ${bytes.byteLength} bytes / ${sha256.slice(0, 12)}.`
    );
  }

  return {
    bytes,
    sha256,
    sizeBytes: bytes.byteLength,
  };
}
