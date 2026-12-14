import type {
  BankAccount,
  BankDeposit,
  BankTransaction,
  Lease,
  Property,
  Vendor,
  VendorBill,
} from '../types/domain';
import { getExpenseAccountName } from './accounting';
import { getBillPayments, isAuthoritativePostingBill } from './billPayments';
import { isValidUsDate, parseUsDate } from './ledger';
import {
  resolveScenarioContext,
  type ScenarioAccountingContext,
} from './scenarioAccounting';

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function isCashAssetAccount(accountId: string): boolean {
  return (
    accountId === 'asset-trust-cash' ||
    accountId === 'asset-sec-dep-cash' ||
    accountId === 'asset-undeposited-funds' ||
    accountId.startsWith('asset-bank-') ||
    accountId.startsWith('asset-cash')
  );
}

export type AccountCategory = 'asset' | 'liability' | 'equity' | 'income' | 'expense';

export interface JournalPostingLine {
  accountId: string;
  accountName: string;
  category: AccountCategory;
  debit: number;
  credit: number;
}

export interface JournalEntry {
  id: string;
  date: string;
  propertyId: string;
  scope: 'property' | 'company';
  basis: 'Cash' | 'Accrual' | 'Both';
  source:
    | 'reconstructed-opening'
    | 'reconstructed-baseline'
    | 'live-lease-charge'
    | 'live-lease-payment'
    | 'live-bank-deposit'
    | 'live-vendor-bill'
    | 'live-vendor-bill-payment'
    | 'live-bank-check'
    | 'live-bank-opening'
    | 'live-owner-equity'
    | 'live-other-income';
  memo: string;
  lines: JournalPostingLine[];
}

export interface JournalValidationIssue {
  entryId: string;
  date: string;
  memo: string;
  totalDebits: number;
  totalCredits: number;
  difference: number;
}

export interface DoubleEntryBalanceSheetLine {
  accountId: string;
  label: string;
  amount: number;
}

export interface DoubleEntryBalanceSheetReport {
  propertyLabel: string;
  asOfDate: string;
  basis: 'Cash' | 'Accrual';
  assets: DoubleEntryBalanceSheetLine[];
  totalAssets: number;
  liabilities: DoubleEntryBalanceSheetLine[];
  totalLiabilities: number;
  equity: DoubleEntryBalanceSheetLine[];
  openingBalanceEquity: number;
  retainedEarnings: number;
  ownerContributions: number;
  ownerDistributions: number;
  currentPeriodNetIncome: number;
  totalEquity: number;
  totalLiabilitiesAndEquity: number;
  outOfBalanceAmount: number;
  isBalanced: boolean;
  unbalancedEntries: JournalValidationIssue[];
  journalEntryCount: number;
  liveAccountsReceivable: number;
  liveAccountsPayable: number;
}

/**
 * Validates every journal entry independently to verify Sum(Debits) === Sum(Credits).
 * Returns all out-of-balance entries rather than silently plugging them.
 */
export function validateJournalEntries(entries: JournalEntry[]): JournalValidationIssue[] {
  const issues: JournalValidationIssue[] = [];
  for (const entry of entries) {
    let debits = 0;
    let credits = 0;
    for (const line of entry.lines) {
      debits = round2(debits + (line.debit || 0));
      credits = round2(credits + (line.credit || 0));
    }
    const diff = round2(debits - credits);
    if (Math.abs(diff) >= 0.005 || entry.lines.length < 2) {
      issues.push({
        entryId: entry.id,
        date: entry.date,
        memo: entry.memo,
        totalDebits: debits,
        totalCredits: credits,
        difference: diff,
      });
    }
  }
  return issues;
}

/**
 * Reconstructed fictional opening balance entries as of 10/31/2026 for `prop-sample`.
 *
 * IMPORTANT TRANSPARENCY NOTE:
 * Buildium trial Lesson 7 & 8 screenshots captured ending November 2026 whole-property totals
 * ($6,650.00 beginning cash, $2,250.00 security deposit cash/liability, $14,140.00 ending Accrual AR,
 * $2,095.95 Cash Net Income, $3,265.00 Accrual Net Income, $22,885.95 Accrual Assets) but did not
 * export the pre-November historical general ledger. The balanced opening entries below are explicitly
 * reconstructed fictional opening balances that support those documented November balances without
 * using any Balance Sheet equity plug.
 */
export function buildReconstructedSamplePropertyJournalEntries(): JournalEntry[] {
  return [
    // Cash-basis opening balance as of 10/31/2026:
    // Operating Trust Cash $4,400.00 + Security Deposit Cash $2,250.00 = $6,650.00 Beginning Cash
    {
      id: 'je-open-sample-cash',
      date: '10/31/2026',
      propertyId: 'prop-sample',
      scope: 'property',
      basis: 'Cash',
      source: 'reconstructed-opening',
      memo: 'Reconstructed fictional opening balances (Cash basis, 10/31/2026)',
      lines: [
        {
          accountId: 'asset-trust-cash',
          accountName: 'Trust account',
          category: 'asset',
          debit: 4400,
          credit: 0,
        },
        {
          accountId: 'asset-sec-dep-cash',
          accountName: 'Security deposit bank account',
          category: 'asset',
          debit: 2250,
          credit: 0,
        },
        {
          accountId: 'liab-sec-dep',
          accountName: 'Security Deposit Liability',
          category: 'liability',
          debit: 0,
          credit: 2250,
        },
        {
          accountId: 'eq-opening',
          accountName: 'Opening Balance Equity',
          category: 'equity',
          debit: 0,
          credit: 4400,
        },
      ],
    },
    // Accrual-basis opening balance as of 10/31/2026:
    // Opening AR $13,600.00 (Units A/B prior balance), Trust $4,400.00, SecDep Cash $2,250.00
    // vs Opening AP $704.05 (prior bills settled Nov 14), SecDep Liab $2,250.00,
    // Opening Balance Equity $4,400.00, Retained Earnings $12,895.95.
    // Debits = $20,250.00 === Credits = $20,250.00.
    {
      id: 'je-open-sample-accrual',
      date: '10/31/2026',
      propertyId: 'prop-sample',
      scope: 'property',
      basis: 'Accrual',
      source: 'reconstructed-opening',
      memo: 'Reconstructed fictional opening balances (Accrual basis, 10/31/2026)',
      lines: [
        {
          accountId: 'asset-ar',
          accountName: 'Accounts Receivable',
          category: 'asset',
          debit: 13600,
          credit: 0,
        },
        {
          accountId: 'asset-trust-cash',
          accountName: 'Trust account',
          category: 'asset',
          debit: 4400,
          credit: 0,
        },
        {
          accountId: 'asset-sec-dep-cash',
          accountName: 'Security deposit bank account',
          category: 'asset',
          debit: 2250,
          credit: 0,
        },
        {
          accountId: 'liab-ap',
          accountName: 'Accounts Payable',
          category: 'liability',
          debit: 0,
          credit: 704.05,
        },
        {
          accountId: 'liab-sec-dep',
          accountName: 'Security Deposit Liability',
          category: 'liability',
          debit: 0,
          credit: 2250,
        },
        {
          accountId: 'eq-opening',
          accountName: 'Opening Balance Equity',
          category: 'equity',
          debit: 0,
          credit: 4400,
        },
        {
          accountId: 'eq-retained',
          accountName: 'Retained Earnings',
          category: 'equity',
          debit: 0,
          credit: 12895.95,
        },
      ],
    },
    // Reconstructed baseline November 2026 recurring charges (Accrual only: Units A & B = $2,290.00)
    {
      id: 'je-base-accrual-rent-a',
      date: '11/1/2026',
      propertyId: 'prop-sample',
      scope: 'property',
      basis: 'Accrual',
      source: 'reconstructed-baseline',
      memo: 'November recurring rent - Unit A',
      lines: [
        { accountId: 'asset-ar', accountName: 'Accounts Receivable', category: 'asset', debit: 1100, credit: 0 },
        { accountId: 'inc-rent', accountName: 'Rent Income', category: 'income', debit: 0, credit: 1100 },
      ],
    },
    {
      id: 'je-base-accrual-rent-b',
      date: '11/1/2026',
      propertyId: 'prop-sample',
      scope: 'property',
      basis: 'Accrual',
      source: 'reconstructed-baseline',
      memo: 'November recurring rent - Unit B',
      lines: [
        { accountId: 'asset-ar', accountName: 'Accounts Receivable', category: 'asset', debit: 1150, credit: 0 },
        { accountId: 'inc-rent', accountName: 'Rent Income', category: 'income', debit: 0, credit: 1150 },
      ],
    },
    {
      id: 'je-base-accrual-late-b',
      date: '11/6/2026',
      propertyId: 'prop-sample',
      scope: 'property',
      basis: 'Accrual',
      source: 'reconstructed-baseline',
      memo: 'November late fee - Unit B',
      lines: [
        { accountId: 'asset-ar', accountName: 'Accounts Receivable', category: 'asset', debit: 40, credit: 0 },
        { accountId: 'inc-late-fee', accountName: 'Late Fee Income', category: 'income', debit: 0, credit: 40 },
      ],
    },
    // Reconstructed baseline November 2026 rent collections ($2,200.00)
    // Cash basis: Dr Trust / Cr Rent Income. Accrual basis: Dr Trust / Cr Accounts Receivable.
    {
      id: 'je-base-cash-rent-a',
      date: '11/1/2026',
      propertyId: 'prop-sample',
      scope: 'property',
      basis: 'Cash',
      source: 'reconstructed-baseline',
      memo: 'November rent payment - Unit A (Cash)',
      lines: [
        { accountId: 'asset-trust-cash', accountName: 'Trust account', category: 'asset', debit: 1100, credit: 0 },
        { accountId: 'inc-rent', accountName: 'Rent Income', category: 'income', debit: 0, credit: 1100 },
      ],
    },
    {
      id: 'je-base-accrual-collect-a',
      date: '11/1/2026',
      propertyId: 'prop-sample',
      scope: 'property',
      basis: 'Accrual',
      source: 'reconstructed-baseline',
      memo: 'November rent payment - Unit A (AR settlement)',
      lines: [
        { accountId: 'asset-trust-cash', accountName: 'Trust account', category: 'asset', debit: 1100, credit: 0 },
        { accountId: 'asset-ar', accountName: 'Accounts Receivable', category: 'asset', debit: 0, credit: 1100 },
      ],
    },
    {
      id: 'je-base-cash-rent-b',
      date: '11/5/2026',
      propertyId: 'prop-sample',
      scope: 'property',
      basis: 'Cash',
      source: 'reconstructed-baseline',
      memo: 'November rent payment - Unit B (Cash)',
      lines: [
        { accountId: 'asset-trust-cash', accountName: 'Trust account', category: 'asset', debit: 1100, credit: 0 },
        { accountId: 'inc-rent', accountName: 'Rent Income', category: 'income', debit: 0, credit: 1100 },
      ],
    },
    {
      id: 'je-base-accrual-collect-b',
      date: '11/5/2026',
      propertyId: 'prop-sample',
      scope: 'property',
      basis: 'Accrual',
      source: 'reconstructed-baseline',
      memo: 'November rent payment - Unit B (AR settlement)',
      lines: [
        { accountId: 'asset-trust-cash', accountName: 'Trust account', category: 'asset', debit: 1100, credit: 0 },
        { accountId: 'asset-ar', accountName: 'Accounts Receivable', category: 'asset', debit: 0, credit: 1100 },
      ],
    },
    // Reconstructed baseline November 14 disbursements ($704.05 prior-period bills settled in Nov)
    // Cash basis: Dr Expense / Cr Trust. Accrual basis: Dr Accounts Payable / Cr Trust.
    {
      id: 'je-base-cash-exp-nov14',
      date: '11/14/2026',
      propertyId: 'prop-sample',
      scope: 'property',
      basis: 'Cash',
      source: 'reconstructed-baseline',
      memo: 'Seeded November disbursements (Cash expense recognition)',
      lines: [
        { accountId: 'exp-legal', accountName: 'Legal and Other Professional Fees', category: 'expense', debit: 75, credit: 0 },
        { accountId: 'exp-repairs', accountName: 'Repairs', category: 'expense', debit: 604.05, credit: 0 },
        { accountId: 'exp-supplies', accountName: 'Supplies', category: 'expense', debit: 25, credit: 0 },
        { accountId: 'asset-trust-cash', accountName: 'Trust account', category: 'asset', debit: 0, credit: 704.05 },
      ],
    },
    {
      id: 'je-base-accrual-ap-settle-nov14',
      date: '11/14/2026',
      propertyId: 'prop-sample',
      scope: 'property',
      basis: 'Accrual',
      source: 'reconstructed-baseline',
      memo: 'Seeded November disbursements (Prior AP settlement)',
      lines: [
        { accountId: 'liab-ap', accountName: 'Accounts Payable', category: 'liability', debit: 704.05, credit: 0 },
        { accountId: 'asset-trust-cash', accountName: 'Trust account', category: 'asset', debit: 0, credit: 704.05 },
      ],
    },
  ];
}

function getBankAccountMeta(
  bankAccountId: string | undefined,
  bankAccounts: BankAccount[]
): { accountId: string; accountName: string } {
  if (!bankAccountId || bankAccountId === 'acct-trust') {
    return { accountId: 'asset-trust-cash', accountName: 'Trust account' };
  }
  const found = bankAccounts.find((a) => a.id === bankAccountId);
  if (found) {
    return { accountId: `asset-bank-${found.id}`, accountName: found.name };
  }
  return { accountId: `asset-bank-${bankAccountId}`, accountName: bankAccountId };
}

/**
 * Generates balanced double-entry journal entries from all live sandbox domain records:
 * - Tenant charges & tenant receipts (including Undeposited Funds)
 * - Bank deposits (moving cash from Undeposited Funds to Bank Account without double-counting income)
 * - Vendor bills (Accrual expense + Accounts Payable)
 * - Partial & full vendor bill payments (Cash expense OR Accrual AP reduction vs Bank Account)
 * - Direct bank checks, opening balance entries, owner contributions/distributions, other income
 * - Property-level and company-level transaction scoping
 */
export function buildDoubleEntryJournal(input: {
  properties: Property[];
  leases: Lease[];
  vendorBills: VendorBill[];
  vendors: Vendor[];
  bankAccounts: BankAccount[];
  bankTransactions: BankTransaction[];
  bankDeposits?: BankDeposit[];
  includeSampleBaseline?: boolean;
  scenarioContext?: ScenarioAccountingContext;
}): JournalEntry[] {
  const entries: JournalEntry[] = [];
  const ctx = resolveScenarioContext(input.scenarioContext, input.includeSampleBaseline);

  if (ctx.openingJournalEntries.length > 0) {
    entries.push(...ctx.openingJournalEntries);
  }

  if (
    ctx.includeLegacySampleNovemberBaseline &&
    input.properties.some((p) => p.id === 'prop-sample')
  ) {
    entries.push(...buildReconstructedSamplePropertyJournalEntries());
  }

  // Track which lease payments have been deposited into a bank account (and on what date/bank)
  const depositByPaymentId = new Map<
    string,
    { depositId: string; date: string; bankAccountId: string }
  >();
  for (const dep of input.bankDeposits ?? []) {
    for (const pid of dep.paymentTransactionIds) {
      depositByPaymentId.set(pid, {
        depositId: dep.id,
        date: dep.date,
        bankAccountId: dep.bankAccountId,
      });
    }
  }

  // 1) Live Lease Ledger Entries
  for (const lease of input.leases) {
    for (const tx of lease.ledgerEntries) {
      const absAmt = round2(Math.abs(tx.amount));
      if (absAmt <= 0) continue;

      const allocs =
        tx.allocations.length > 0
          ? tx.allocations
          : [
              {
                accountId: 'rent-income',
                accountName: tx.accountName ?? 'Rent Income',
                amount: absAmt,
              },
            ];

      if (tx.type === 'charge') {
        // Accrual basis only: Dr Accounts Receivable / Cr Income accounts
        const lines: JournalPostingLine[] = [
          {
            accountId: 'asset-ar',
            accountName: 'Accounts Receivable',
            category: 'asset',
            debit: absAmt,
            credit: 0,
          },
          ...allocs.map((a) => ({
            accountId: `inc-${a.accountId}`,
            accountName: a.accountName,
            category: 'income' as const,
            debit: 0,
            credit: round2(Math.abs(a.amount)),
          })),
        ];
        entries.push({
          id: `je-lease-charge-${lease.id}-${tx.id}`,
          date: tx.date,
          propertyId: lease.propertyId,
          scope: 'property',
          basis: 'Accrual',
          source: 'live-lease-charge',
          memo: tx.memo || 'Tenant charge',
          lines,
        });
      } else if (tx.type === 'payment') {
        if (tx.entryKind === 'credit') {
          // Non-cash tenant credit: reduces Accounts Receivable and posts contra-income on Accrual only.
          // NEVER posts to Undeposited Funds and NEVER creates cash-basis income or cash movement.
          entries.push({
            id: `je-lease-credit-accrual-${lease.id}-${tx.id}`,
            date: tx.date,
            propertyId: lease.propertyId,
            scope: 'property',
            basis: 'Accrual',
            source: 'live-lease-payment',
            memo: tx.memo || 'Tenant non-cash credit (AR reduction)',
            lines: [
              {
                accountId: 'inc-concessions',
                accountName: 'Rent Concessions & Credits',
                category: 'income',
                debit: absAmt,
                credit: 0,
              },
              {
                accountId: 'asset-ar',
                accountName: 'Accounts Receivable',
                category: 'asset',
                debit: 0,
                credit: absAmt,
              },
            ],
          });
          continue;
        }

        // Cash payment lands in Undeposited Funds (Asset) on receipt date
        // Cash basis: Dr Undeposited Funds / Cr Income accounts
        entries.push({
          id: `je-lease-pay-cash-${lease.id}-${tx.id}`,
          date: tx.date,
          propertyId: lease.propertyId,
          scope: 'property',
          basis: 'Cash',
          source: 'live-lease-payment',
          memo: tx.memo || 'Tenant payment (Cash)',
          lines: [
            {
              accountId: 'asset-undeposited-funds',
              accountName: 'Undeposited Funds',
              category: 'asset',
              debit: absAmt,
              credit: 0,
            },
            ...allocs.map((a) => ({
              accountId: `inc-${a.accountId}`,
              accountName: a.accountName,
              category: 'income' as const,
              debit: 0,
              credit: round2(Math.abs(a.amount)),
            })),
          ],
        });

        // Accrual basis: Dr Undeposited Funds / Cr Accounts Receivable
        entries.push({
          id: `je-lease-pay-accrual-${lease.id}-${tx.id}`,
          date: tx.date,
          propertyId: lease.propertyId,
          scope: 'property',
          basis: 'Accrual',
          source: 'live-lease-payment',
          memo: tx.memo || 'Tenant payment (AR settlement)',
          lines: [
            {
              accountId: 'asset-undeposited-funds',
              accountName: 'Undeposited Funds',
              category: 'asset',
              debit: absAmt,
              credit: 0,
            },
            {
              accountId: 'asset-ar',
              accountName: 'Accounts Receivable',
              category: 'asset',
              debit: 0,
              credit: absAmt,
            },
          ],
        });
      }
    }
  }

  // 2) Bank Deposits (moves cash from Undeposited Funds to Bank Account — asset reclassification only)
  const recordedDepositIds = new Set<string>();
  for (const dep of input.bankDeposits ?? []) {
    recordedDepositIds.add(dep.id);
    const bankMeta = getBankAccountMeta(dep.bankAccountId, input.bankAccounts);
    const linkedBankTx = input.bankTransactions.find((t) => t.linkedDepositId === dep.id);
    const propId = linkedBankTx?.propertyId ?? 'prop-sample';
    const depTotal = round2(dep.totalAmount);
    if (depTotal <= 0) continue;

    entries.push({
      id: `je-deposit-${dep.id}`,
      date: dep.date,
      propertyId: propId,
      scope: 'property',
      basis: 'Both',
      source: 'live-bank-deposit',
      memo: dep.memo || 'Bank deposit from Undeposited Funds',
      lines: [
        {
          accountId: bankMeta.accountId,
          accountName: bankMeta.accountName,
          category: 'asset',
          debit: depTotal,
          credit: 0,
        },
        {
          accountId: 'asset-undeposited-funds',
          accountName: 'Undeposited Funds',
          category: 'asset',
          debit: 0,
          credit: depTotal,
        },
      ],
    });
  }

  // Also handle bank transactions with linkedDepositId when bankDeposits array wasn't passed (e.g. unit tests)
  for (const tx of input.bankTransactions) {
    if (!tx.linkedDepositId || recordedDepositIds.has(tx.linkedDepositId)) continue;
    const depAmt = round2(tx.depositAmount ?? 0);
    if (depAmt <= 0) continue;
    const bankMeta = getBankAccountMeta(tx.bankAccountId, input.bankAccounts);
    entries.push({
      id: `je-deposit-tx-${tx.id}`,
      date: tx.date,
      propertyId: tx.propertyId ?? 'prop-sample',
      scope: tx.scope ?? 'property',
      basis: 'Both',
      source: 'live-bank-deposit',
      memo: tx.memo || 'Bank deposit from Undeposited Funds',
      lines: [
        {
          accountId: bankMeta.accountId,
          accountName: bankMeta.accountName,
          category: 'asset',
          debit: depAmt,
          credit: 0,
        },
        {
          accountId: 'asset-undeposited-funds',
          accountName: 'Undeposited Funds',
          category: 'asset',
          debit: 0,
          credit: depAmt,
        },
      ],
    });
  }

  // 3) Live Vendor Bills & Partial/Full Bill Payments
  for (const bill of input.vendorBills) {
    // Incomplete imported observations without verified property/account allocations never post journal entries
    if (!isAuthoritativePostingBill(bill)) {
      continue;
    }
    // Accrual basis on bill.date: Dr Expense per line item / Cr Accounts Payable per property
    const byPropAccrual = new Map<string, typeof bill.lineItems>();
    for (const li of bill.lineItems) {
      const list = byPropAccrual.get(li.propertyId) ?? [];
      list.push(li);
      byPropAccrual.set(li.propertyId, list);
    }

    for (const [propId, items] of byPropAccrual.entries()) {
      const propTotal = round2(items.reduce((s, li) => s + li.amount, 0));
      if (propTotal <= 0) continue;
      entries.push({
        id: `je-bill-accrual-${bill.id}-${propId}`,
        date: bill.date,
        propertyId: propId,
        scope: 'property',
        basis: 'Accrual',
        source: 'live-vendor-bill',
        memo: bill.memo || `Vendor bill ${bill.referenceNumber}`,
        lines: [
          ...items.map((li) => ({
            accountId: `exp-${li.accountId}`,
            accountName: getExpenseAccountName(li.accountId),
            category: 'expense' as const,
            debit: round2(li.amount),
            credit: 0,
          })),
          {
            accountId: 'liab-ap',
            accountName: 'Accounts Payable',
            category: 'liability',
            debit: 0,
            credit: propTotal,
          },
        ],
      });
    }

    // Payments (partial or full — multiple payments supported!)
    const payments = getBillPayments(bill);
    for (const payment of payments) {
      const bankMeta = getBankAccountMeta(payment.bankAccountId, input.bankAccounts);
      const allocs = payment.allocations ?? [];

      const byPropPay = new Map<string, typeof allocs>();
      for (const al of allocs) {
        const list = byPropPay.get(al.propertyId) ?? [];
        list.push(al);
        byPropPay.set(al.propertyId, list);
      }

      for (const [propId, propAllocs] of byPropPay.entries()) {
        const propPayTotal = round2(propAllocs.reduce((s, a) => s + a.amount, 0));
        if (propPayTotal <= 0) continue;

        // Cash basis: Dr Expense accounts / Cr Bank Account
        entries.push({
          id: `je-bill-pay-cash-${payment.id}-${propId}`,
          date: payment.date,
          propertyId: propId,
          scope: 'property',
          basis: 'Cash',
          source: 'live-vendor-bill-payment',
          memo: payment.memo || bill.memo || `Bill payment ${bill.referenceNumber}`,
          lines: [
            ...propAllocs.map((a) => ({
              accountId: `exp-${a.accountId}`,
              accountName: getExpenseAccountName(a.accountId),
              category: 'expense' as const,
              debit: round2(a.amount),
              credit: 0,
            })),
            {
              accountId: bankMeta.accountId,
              accountName: bankMeta.accountName,
              category: 'asset',
              debit: 0,
              credit: propPayTotal,
            },
          ],
        });

        // Accrual basis: Dr Accounts Payable / Cr Bank Account
        entries.push({
          id: `je-bill-pay-accrual-${payment.id}-${propId}`,
          date: payment.date,
          propertyId: propId,
          scope: 'property',
          basis: 'Accrual',
          source: 'live-vendor-bill-payment',
          memo: payment.memo || bill.memo || `Bill AP payment ${bill.referenceNumber}`,
          lines: [
            {
              accountId: 'liab-ap',
              accountName: 'Accounts Payable',
              category: 'liability',
              debit: propPayTotal,
              credit: 0,
            },
            {
              accountId: bankMeta.accountId,
              accountName: bankMeta.accountName,
              category: 'asset',
              debit: 0,
              credit: propPayTotal,
            },
          ],
        });
      }
    }
  }

  // 4) Direct bank transactions (not linked to deposits or vendor bills)
  for (const tx of input.bankTransactions) {
    if (tx.linkedDepositId || tx.linkedBillId) continue;
    const bankMeta = getBankAccountMeta(tx.bankAccountId, input.bankAccounts);
    const scope: 'property' | 'company' = tx.scope === 'company' ? 'company' : 'property';
    const propId = tx.propertyId ?? (scope === 'company' ? 'company' : 'prop-sample');

    const depAmt = round2(tx.depositAmount ?? 0);
    const payAmt = round2(tx.paymentAmount ?? 0);

    if (
      depAmt > 0 &&
      (tx.offsetAccount === 'Opening Balance Equity' ||
        (tx.num === 'OTHR' && tx.memo === 'Opening balances entry'))
    ) {
      entries.push({
        id: `je-bank-open-${tx.id}`,
        date: tx.date,
        propertyId: propId,
        scope,
        basis: 'Both',
        source: 'live-bank-opening',
        memo: tx.memo || 'Opening balances entry',
        lines: [
          {
            accountId: bankMeta.accountId,
            accountName: bankMeta.accountName,
            category: 'asset',
            debit: depAmt,
            credit: 0,
          },
          {
            accountId: 'eq-opening',
            accountName: 'Opening Balance Equity',
            category: 'equity',
            debit: 0,
            credit: depAmt,
          },
        ],
      });
    } else if (depAmt > 0 && tx.offsetAccount === 'Owner Contribution') {
      entries.push({
        id: `je-owner-contrib-${tx.id}`,
        date: tx.date,
        propertyId: propId,
        scope,
        basis: 'Both',
        source: 'live-owner-equity',
        memo: tx.memo || 'Owner contribution',
        lines: [
          {
            accountId: bankMeta.accountId,
            accountName: bankMeta.accountName,
            category: 'asset',
            debit: depAmt,
            credit: 0,
          },
          {
            accountId: 'eq-owner-contributions',
            accountName: 'Owner Contributions',
            category: 'equity',
            debit: 0,
            credit: depAmt,
          },
        ],
      });
    } else if (payAmt > 0 && tx.offsetAccount === 'Owner Distribution') {
      entries.push({
        id: `je-owner-dist-${tx.id}`,
        date: tx.date,
        propertyId: propId,
        scope,
        basis: 'Both',
        source: 'live-owner-equity',
        memo: tx.memo || 'Owner distribution',
        lines: [
          {
            accountId: 'eq-owner-distributions',
            accountName: 'Owner Distributions',
            category: 'equity',
            debit: payAmt,
            credit: 0,
          },
          {
            accountId: bankMeta.accountId,
            accountName: bankMeta.accountName,
            category: 'asset',
            debit: 0,
            credit: payAmt,
          },
        ],
      });
    } else if (depAmt > 0 && tx.offsetAccount === 'Other Income') {
      entries.push({
        id: `je-other-income-${tx.id}`,
        date: tx.date,
        propertyId: propId,
        scope,
        basis: 'Both',
        source: 'live-other-income',
        memo: tx.memo || 'Other income deposit',
        lines: [
          {
            accountId: bankMeta.accountId,
            accountName: bankMeta.accountName,
            category: 'asset',
            debit: depAmt,
            credit: 0,
          },
          {
            accountId: 'inc-other',
            accountName: 'Other Income',
            category: 'income',
            debit: 0,
            credit: depAmt,
          },
        ],
      });
    } else if (payAmt > 0) {
      const expId = tx.offsetAccount || 'repairs';
      entries.push({
        id: `je-bank-check-${tx.id}`,
        date: tx.date,
        propertyId: propId,
        scope,
        basis: 'Both',
        source: 'live-bank-check',
        memo: tx.memo || 'Direct bank check',
        lines: [
          {
            accountId: `exp-${expId}`,
            accountName: getExpenseAccountName(expId),
            category: 'expense',
            debit: payAmt,
            credit: 0,
          },
          {
            accountId: bankMeta.accountId,
            accountName: bankMeta.accountName,
            category: 'asset',
            debit: 0,
            credit: payAmt,
          },
        ],
      });
    }
  }

  return entries;
}

/**
 * Independently computes a Balance Sheet strictly from double-entry journal postings.
 * NEVER calculates equity as (Assets - Liabilities).
 * If any journal entry is unbalanced or incomplete, `isBalanced` becomes `false` and
 * `outOfBalanceAmount` + `unbalancedEntries` surface the exact discrepancy.
 */
export function computeBalanceSheetFromJournalEntries(
  journalEntries: JournalEntry[],
  filters: {
    propertyId: string; // 'all', 'company', or specific propertyId
    propertyLabel: string;
    asOfDate: string;
    basis: 'Cash' | 'Accrual';
    liveAccountsReceivable?: number;
    liveAccountsPayable?: number;
  }
): DoubleEntryBalanceSheetReport {
  if (filters.asOfDate && !isValidUsDate(filters.asOfDate)) {
    return {
      propertyLabel: filters.propertyLabel,
      asOfDate: filters.asOfDate,
      basis: filters.basis,
      assets: [],
      totalAssets: 0,
      liabilities: [],
      totalLiabilities: 0,
      equity: [],
      openingBalanceEquity: 0,
      retainedEarnings: 0,
      ownerContributions: 0,
      ownerDistributions: 0,
      currentPeriodNetIncome: 0,
      totalEquity: 0,
      totalLiabilitiesAndEquity: 0,
      outOfBalanceAmount: 0,
      isBalanced: true,
      unbalancedEntries: [],
      journalEntryCount: 0,
      liveAccountsReceivable: 0,
      liveAccountsPayable: 0,
    };
  }

  const cutoffMs = filters.asOfDate ? parseUsDate(filters.asOfDate) : 0;

  const relevant = journalEntries.filter((je) => {
    if (je.basis !== 'Both' && je.basis !== filters.basis) return false;
    if (cutoffMs) {
      const jeMs = parseUsDate(je.date);
      if (!jeMs || jeMs > cutoffMs) return false;
    }
    if (filters.propertyId === 'all') {
      return je.scope === 'property';
    }
    if (filters.propertyId === 'company') {
      return je.scope === 'company';
    }
    return je.scope === 'property' && je.propertyId === filters.propertyId;
  });

  const unbalancedEntries = validateJournalEntries(relevant);

  const balances = new Map<
    string,
    { accountId: string; accountName: string; category: AccountCategory; balance: number }
  >();

  for (const je of relevant) {
    for (const line of je.lines) {
      const existing = balances.get(line.accountId) ?? {
        accountId: line.accountId,
        accountName: line.accountName,
        category: line.category,
        balance: 0,
      };
      // Normal debit balance: Assets, Expenses -> debit - credit
      // Normal credit balance: Liabilities, Equity, Income -> credit - debit
      const delta =
        line.category === 'asset' || line.category === 'expense'
          ? round2((line.debit || 0) - (line.credit || 0))
          : round2((line.credit || 0) - (line.debit || 0));
      existing.balance = round2(existing.balance + delta);
      balances.set(line.accountId, existing);
    }
  }

  const assets: DoubleEntryBalanceSheetLine[] = [];
  const liabilities: DoubleEntryBalanceSheetLine[] = [];
  let openingBalanceEquity = 0;
  let retainedEarnings = 0;
  let ownerContributions = 0;
  let ownerDistributions = 0;
  let totalIncome = 0;
  let totalExpense = 0;

  for (const acct of balances.values()) {
    if (acct.category === 'asset') {
      if (Math.abs(acct.balance) >= 0.005 || acct.accountId === 'asset-trust-cash') {
        assets.push({ accountId: acct.accountId, label: acct.accountName, amount: acct.balance });
      }
    } else if (acct.category === 'liability') {
      if (
        Math.abs(acct.balance) >= 0.005 ||
        (filters.basis === 'Accrual' && acct.accountId === 'liab-ap')
      ) {
        liabilities.push({
          accountId: acct.accountId,
          label: acct.accountName,
          amount: acct.balance,
        });
      }
    } else if (acct.category === 'equity') {
      if (acct.accountId === 'eq-opening') {
        openingBalanceEquity = round2(openingBalanceEquity + acct.balance);
      } else if (acct.accountId === 'eq-retained') {
        retainedEarnings = round2(retainedEarnings + acct.balance);
      } else if (acct.accountId === 'eq-owner-contributions') {
        ownerContributions = round2(ownerContributions + acct.balance);
      } else if (acct.accountId === 'eq-owner-distributions') {
        // Distributions were posted as Debit to eq-owner-distributions, so credit-debit is negative
        ownerDistributions = round2(ownerDistributions + Math.abs(acct.balance));
      } else {
        retainedEarnings = round2(retainedEarnings + acct.balance);
      }
    } else if (acct.category === 'income') {
      totalIncome = round2(totalIncome + acct.balance);
    } else if (acct.category === 'expense') {
      totalExpense = round2(totalExpense + acct.balance);
    }
  }

  // Deterministic Buildium-like ordering
  const assetOrder = (id: string) => {
    if (id === 'asset-ar') return 1;
    if (id === 'asset-sec-dep-cash') return 2;
    if (id === 'asset-trust-cash') return 3;
    if (id === 'asset-undeposited-funds') return 4;
    return 5;
  };
  assets.sort((a, b) => assetOrder(a.accountId) - assetOrder(b.accountId) || a.label.localeCompare(b.label));

  const liabOrder = (id: string) => {
    if (id === 'liab-ap') return 1;
    if (id === 'liab-sec-dep') return 2;
    return 3;
  };
  liabilities.sort((a, b) => liabOrder(a.accountId) - liabOrder(b.accountId) || a.label.localeCompare(b.label));

  const currentPeriodNetIncome = round2(totalIncome - totalExpense);

  // INDEPENDENT Equity derivation (ZERO balancing plug!)
  const equity: DoubleEntryBalanceSheetLine[] = [];
  if (Math.abs(openingBalanceEquity) >= 0.005) {
    equity.push({
      accountId: 'eq-opening',
      label: 'Opening Balance Equity',
      amount: openingBalanceEquity,
    });
  }
  if (Math.abs(ownerContributions) >= 0.005) {
    equity.push({
      accountId: 'eq-owner-contributions',
      label: 'Owner Contributions',
      amount: ownerContributions,
    });
  }
  if (Math.abs(ownerDistributions) >= 0.005) {
    equity.push({
      accountId: 'eq-owner-distributions',
      label: 'Owner Distributions',
      amount: round2(-ownerDistributions),
    });
  }
  equity.push({
    accountId: 'eq-retained',
    label: 'Retained Earnings',
    amount: retainedEarnings,
  });
  equity.push({
    accountId: 'eq-net-income',
    label: 'Net Income',
    amount: currentPeriodNetIncome,
  });

  const totalAssets = round2(assets.reduce((sum, a) => sum + a.amount, 0));
  const totalLiabilities = round2(liabilities.reduce((sum, l) => sum + l.amount, 0));
  const totalEquity = round2(equity.reduce((sum, e) => sum + e.amount, 0));
  const totalLiabilitiesAndEquity = round2(totalLiabilities + totalEquity);
  const outOfBalanceAmount = round2(totalAssets - totalLiabilitiesAndEquity);
  const isBalanced =
    Math.abs(outOfBalanceAmount) < 0.005 && unbalancedEntries.length === 0;

  return {
    propertyLabel: filters.propertyLabel,
    asOfDate: filters.asOfDate,
    basis: filters.basis,
    assets,
    totalAssets,
    liabilities,
    totalLiabilities,
    equity,
    openingBalanceEquity,
    retainedEarnings,
    ownerContributions,
    ownerDistributions,
    currentPeriodNetIncome,
    totalEquity,
    totalLiabilitiesAndEquity,
    outOfBalanceAmount,
    isBalanced,
    unbalancedEntries,
    journalEntryCount: relevant.length,
    liveAccountsReceivable: filters.liveAccountsReceivable ?? 0,
    liveAccountsPayable: filters.liveAccountsPayable ?? 0,
  };
}
