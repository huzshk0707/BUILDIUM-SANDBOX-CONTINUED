import type { JournalEntry, JournalPostingLine, AccountCategory } from './doubleEntryLedger';
import { isValidUsDate } from './ledger';

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export interface OpeningAccountBalance {
  propertyId: string;
  accountId: string;
  accountName: string;
  category: AccountCategory;
  /** Positive balance in the account's normal direction (Debit for Asset/Expense; Credit for Liability/Equity/Income) */
  amount: number;
  basis?: 'Cash' | 'Accrual' | 'Both';
  scope?: 'property' | 'company';
}

export interface ScenarioInitialRecordsMetadata {
  propertyIds?: string[];
  unitIds?: string[];
  leaseIds?: string[];
  tenantIds?: string[];
  vendorBillIds?: string[];
  bankTransactionIds?: string[];
  documentReferences?: Array<{
    id: string;
    fileName: string;
    sha256?: string;
    description?: string;
  }>;
}

/**
 * Explicit scenario-specific accounting context decoupling opening balances, property reserves,
 * controlled dates, and baseline reconstructions from hardcoded property IDs such as `prop-sample`.
 *
 * - Legacy November exercises explicitly opt into `LEGACY_NOVEMBER_EXERCISE_SCENARIO`
 *   (`includeLegacySampleNovemberBaseline: true`).
 * - Future accounting task scenarios (e.g., Phase 8A) start clean with
 *   `includeLegacySampleNovemberBaseline: false` and explicit scenario opening balances.
 */
export interface ScenarioAccountingContext {
  scenarioId: string;
  scenarioVersion: string;
  label: string;
  controlledDate: string;
  openingBalanceDate: string;
  /**
   * When true, includes the reconstructed pre-November 2026 baseline for `prop-sample`
   * required to preserve existing Lesson 5–9 November exercise tie-outs.
   * Clean task scenarios MUST set this to false.
   */
  includeLegacySampleNovemberBaseline: boolean;
  /** Optional scenario-specific opening account balances (converted into balanced journal entries). */
  openingAccountBalances: OpeningAccountBalance[];
  /** Optional explicit balanced opening journal entries supplied directly by the scenario. */
  openingJournalEntries: JournalEntry[];
  /** Scenario-defined property reserves keyed by propertyId (e.g., for Rental Owner Statement). */
  propertyReserves: Record<string, number>;
  /** Optional metadata referencing initial domain records & documents owned by this scenario. */
  initialRecords?: ScenarioInitialRecordsMetadata;
}

/**
 * Legacy November 2026 training scenario context preserving all existing Lesson 5–9
 * tie-outs ($6,650.00 beginning cash, $2,250.00 security deposit, $400.00 reserve,
 * $2,095.95 Cash Net Income, $3,265.00 Accrual Net Income, $22,885.95 Accrual Assets).
 */
export const LEGACY_NOVEMBER_EXERCISE_SCENARIO: ScenarioAccountingContext = {
  scenarioId: 'legacy-november-2026-exercises',
  scenarioVersion: '1.0.0',
  label: 'Legacy November 2026 Training Baseline',
  controlledDate: '12/13/2026',
  openingBalanceDate: '10/31/2026',
  includeLegacySampleNovemberBaseline: true,
  openingAccountBalances: [],
  openingJournalEntries: [],
  propertyReserves: {
    'prop-sample': 400,
  },
};

/**
 * Builds balanced double-entry opening journal entries from a scenario's `openingAccountBalances`.
 * Groups by `(propertyId, scope, basis)` and checks whether debits === credits; if an explicit
 * equity offset wasn't provided, posts the exact offsetting balance to `Opening Balance Equity`
 * (`eq-opening`) so every generated opening entry is strictly double-entry balanced.
 */
export function buildOpeningJournalEntriesFromBalances(
  scenarioId: string,
  openingBalanceDate: string,
  balances: OpeningAccountBalance[]
): JournalEntry[] {
  if (!balances.length) return [];
  const safeDate = isValidUsDate(openingBalanceDate) ? openingBalanceDate : '1/1/2026';

  const groups = new Map<
    string,
    {
      propertyId: string;
      scope: 'property' | 'company';
      basis: 'Cash' | 'Accrual' | 'Both';
      items: OpeningAccountBalance[];
    }
  >();

  for (const item of balances) {
    const amt = round2(item.amount);
    if (!Number.isFinite(amt) || Math.abs(amt) < 0.005) continue;
    const scope = item.scope ?? 'property';
    const basis = item.basis ?? 'Both';
    const key = `${item.propertyId}::${scope}::${basis}`;
    const existing = groups.get(key);
    if (existing) {
      existing.items.push({ ...item, amount: amt });
    } else {
      groups.set(key, {
        propertyId: item.propertyId,
        scope,
        basis,
        items: [{ ...item, amount: amt }],
      });
    }
  }

  const result: JournalEntry[] = [];
  let idx = 0;

  for (const group of groups.values()) {
    idx += 1;
    const lines: JournalPostingLine[] = [];
    let totalDebits = 0;
    let totalCredits = 0;

    for (const item of group.items) {
      const isDebitNormal = item.category === 'asset' || item.category === 'expense';
      let debit = 0;
      let credit = 0;
      if (isDebitNormal) {
        if (item.amount >= 0) debit = item.amount;
        else credit = Math.abs(item.amount);
      } else {
        if (item.amount >= 0) credit = item.amount;
        else debit = Math.abs(item.amount);
      }
      totalDebits = round2(totalDebits + debit);
      totalCredits = round2(totalCredits + credit);
      lines.push({
        accountId: item.accountId,
        accountName: item.accountName,
        category: item.category,
        debit,
        credit,
      });
    }

    const diff = round2(totalDebits - totalCredits);
    if (Math.abs(diff) >= 0.005) {
      lines.push({
        accountId: 'eq-opening',
        accountName: 'Opening Balance Equity',
        category: 'equity',
        debit: diff < 0 ? Math.abs(diff) : 0,
        credit: diff > 0 ? diff : 0,
      });
    }

    if (lines.length >= 2) {
      result.push({
        id: `je-scenario-open-${scenarioId}-${group.propertyId}-${group.basis.toLowerCase()}-${idx}`,
        date: safeDate,
        propertyId: group.propertyId,
        scope: group.scope,
        basis: group.basis,
        source: 'reconstructed-opening',
        memo: `Scenario opening balances (${scenarioId}, ${safeDate})`,
        lines,
      });
    }
  }

  return result;
}

/**
 * Creates a clean, isolated scenario accounting context with `includeLegacySampleNovemberBaseline: false`
 * by default so scenarios sharing property IDs (including `prop-sample`) never inherit legacy November
 * opening balances or reconstructed transactions.
 */
export function createCleanScenarioContext(config: {
  scenarioId: string;
  scenarioVersion?: string;
  label?: string;
  controlledDate: string;
  openingBalanceDate: string;
  openingAccountBalances?: OpeningAccountBalance[];
  openingJournalEntries?: JournalEntry[];
  propertyReserves?: Record<string, number>;
  initialRecords?: ScenarioInitialRecordsMetadata;
  includeLegacySampleNovemberBaseline?: boolean;
}): ScenarioAccountingContext {
  const balances = config.openingAccountBalances ?? [];
  const derivedOpening = buildOpeningJournalEntriesFromBalances(
    config.scenarioId,
    config.openingBalanceDate,
    balances
  );

  return {
    scenarioId: config.scenarioId,
    scenarioVersion: config.scenarioVersion ?? '1.0.0',
    label: config.label ?? config.scenarioId,
    controlledDate: config.controlledDate,
    openingBalanceDate: config.openingBalanceDate,
    includeLegacySampleNovemberBaseline: config.includeLegacySampleNovemberBaseline ?? false,
    openingAccountBalances: balances,
    openingJournalEntries: [
      ...derivedOpening,
      ...(config.openingJournalEntries ?? []),
    ],
    propertyReserves: config.propertyReserves ?? {},
    initialRecords: config.initialRecords,
  };
}

/**
 * Resolves the effective ScenarioAccountingContext, defaulting to the legacy November exercise
 * context only when neither `scenarioContext` nor an explicit `includeSampleBaseline: false` is supplied.
 */
export function resolveScenarioContext(
  scenarioContext?: ScenarioAccountingContext,
  includeSampleBaseline?: boolean
): ScenarioAccountingContext {
  if (scenarioContext) {
    if (
      scenarioContext.openingAccountBalances.length > 0 &&
      scenarioContext.openingJournalEntries.length === 0
    ) {
      return {
        ...scenarioContext,
        openingJournalEntries: buildOpeningJournalEntriesFromBalances(
          scenarioContext.scenarioId,
          scenarioContext.openingBalanceDate,
          scenarioContext.openingAccountBalances
        ),
      };
    }
    return scenarioContext;
  }
  if (includeSampleBaseline === false) {
    return createCleanScenarioContext({
      scenarioId: 'clean-ad-hoc-scenario',
      controlledDate: '12/13/2026',
      openingBalanceDate: '10/31/2026',
    });
  }
  return LEGACY_NOVEMBER_EXERCISE_SCENARIO;
}
