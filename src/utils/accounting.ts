import type { BankDeposit, BankTransaction, ReconciliationRecord, VendorBill } from '../types/domain';
import { SANDBOX_NOW } from './clock';
import { parseUsDate } from './ledger';

export interface BankTransactionWithBalance {
  transaction: BankTransaction;
  runningBalance: number;
}

export const EXPENSE_ACCOUNTS = [
  { id: 'repairs', name: 'Repairs' },
  { id: 'cleaning-maintenance', name: 'Cleaning and Maintenance' },
  { id: 'utilities', name: 'Utilities' },
  { id: 'supplies', name: 'Supplies' },
  { id: 'management-fees', name: 'Management Fees' },
] as const;

export function getExpenseAccountName(accountId: string): string {
  return EXPENSE_ACCOUNTS.find((a) => a.id === accountId)?.name ?? accountId;
}

export function formatSandboxToday(): string {
  const month = SANDBOX_NOW.getMonth() + 1;
  const day = SANDBOX_NOW.getDate();
  const year = SANDBOX_NOW.getFullYear();
  return `${month}/${day}/${year}`;
}

export function isBillOverdue(dueDateStr: string): boolean {
  const dueMs = parseUsDate(dueDateStr);
  if (!dueMs) return false;
  const todayMidnight = new Date(
    SANDBOX_NOW.getFullYear(),
    SANDBOX_NOW.getMonth(),
    SANDBOX_NOW.getDate()
  ).getTime();
  return dueMs < todayMidnight;
}

export function computeBankTransactionsWithBalance(
  transactions: BankTransaction[],
  bankAccountId: string,
  sortDir: 'asc' | 'desc' = 'desc'
): BankTransactionWithBalance[] {
  const accountTxs = transactions.filter((tx) => tx.bankAccountId === bankAccountId);

  const chronological = accountTxs
    .map((tx, idx) => ({ tx, idx, ts: parseUsDate(tx.date) }))
    .sort((a, b) => (a.ts !== b.ts ? a.ts - b.ts : a.idx - b.idx));

  let running = 0;
  const withBalances: BankTransactionWithBalance[] = chronological.map(({ tx }) => {
    const delta = (tx.depositAmount ?? 0) - (tx.paymentAmount ?? 0);
    running = Math.round((running + delta) * 100) / 100;
    return {
      transaction: tx,
      runningBalance: running,
    };
  });

  if (sortDir === 'desc') {
    return [...withBalances].reverse();
  }
  return withBalances;
}

export function getLastReconciledDate(
  reconciliations: ReconciliationRecord[],
  bankAccountId: string
): string | null {
  const matching = reconciliations
    .filter((r) => r.bankAccountId === bankAccountId)
    .sort((a, b) => parseUsDate(b.statementEndingDate) - parseUsDate(a.statementEndingDate));
  return matching[0]?.statementEndingDate ?? null;
}

export function getNextDepositNumber(deposits: BankDeposit[]): number {
  let maxNum = 0;
  for (const dep of deposits) {
    const m = /^dep-(\d+)$/.exec(dep.id);
    if (m) {
      maxNum = Math.max(maxNum, Number(m[1]));
    }
  }
  return maxNum + 1;
}

export function getNextTrustBankTxNumber(transactions: BankTransaction[], prefix: string): number {
  let maxNum = 0;
  const re = new RegExp(`^${prefix}(\\d+)$`);
  for (const tx of transactions) {
    const m = re.exec(tx.id);
    if (m) {
      maxNum = Math.max(maxNum, Number(m[1]));
    }
  }
  return maxNum + 1;
}

export function getNextBillNumber(bills: VendorBill[]): number {
  let maxNum = 0;
  for (const bill of bills) {
    const m = /^bill-(\d+)$/.exec(bill.id);
    if (m) {
      maxNum = Math.max(maxNum, Number(m[1]));
    }
  }
  return maxNum + 1;
}
