import type { LeaseTransaction, PaymentMethod } from '../types/domain';
import { formatCurrency } from './formatters';

export interface LedgerRowWithBalance {
  transaction: LeaseTransaction;
  runningBalance: number;
  primaryAccountName: string;
}

export const LEASE_ACCOUNTS: Array<{ id: string; name: string }> = [
  { id: 'rent-income', name: 'Rent Income' },
  { id: 'late-fee-income', name: 'Late Fee Income' },
  { id: 'utility-income', name: 'Utility Income' },
  { id: 'pet-fee-income', name: 'Pet Fee Income' },
  { id: 'parking-income', name: 'Parking Income' },
];

export function parseUsDate(dateStr: string): number {
  if (typeof dateStr !== 'string') return 0;
  const trimmed = dateStr.trim();
  if (!/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(trimmed)) return 0;
  const parts = trimmed.split('/');
  const month = Number(parts[0]);
  const day = Number(parts[1]);
  const year = Number(parts[2]);
  if (
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    !Number.isInteger(year) ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    year < 1900 ||
    year > 2200
  ) {
    return 0;
  }
  const candidate = new Date(year, month - 1, day);
  if (
    candidate.getFullYear() !== year ||
    candidate.getMonth() !== month - 1 ||
    candidate.getDate() !== day
  ) {
    return 0;
  }
  return candidate.getTime();
}

export function isValidUsDate(dateStr: string | undefined | null): boolean {
  if (!dateStr) return false;
  return parseUsDate(dateStr) > 0;
}

export function computeCurrentBalance(entries: LeaseTransaction[]): number {
  const raw = entries.reduce((sum, entry) => sum + entry.amount, 0);
  return Math.round(raw * 100) / 100;
}

export function computeAccountBalance(entries: LeaseTransaction[], accountId: string): number {
  let balance = 0;
  for (const entry of entries) {
    const sign = entry.type === 'charge' ? 1 : -1;
    for (const alloc of entry.allocations) {
      if (alloc.accountId === accountId) {
        balance += sign * Math.abs(alloc.amount);
      }
    }
  }
  return Math.round(balance * 100) / 100;
}

export function computeRunningLedger(
  entries: LeaseTransaction[],
  sortDir: 'asc' | 'desc' = 'desc'
): LedgerRowWithBalance[] {
  const indexed = entries.map((transaction, index) => ({
    transaction,
    index,
    timestamp: parseUsDate(transaction.date),
  }));

  // Compute running balance in chronological order (oldest first; preserve insertion order for same-day entries)
  const chronological = [...indexed].sort((a, b) => {
    if (a.timestamp !== b.timestamp) return a.timestamp - b.timestamp;
    return a.index - b.index;
  });

  let running = 0;
  const withBalances = chronological.map((item) => {
    running = Math.round((running + item.transaction.amount) * 100) / 100;
    const primaryAccountName =
      item.transaction.allocations[0]?.accountName ??
      item.transaction.accountName ??
      'Rent Income';
    return {
      transaction: item.transaction,
      runningBalance: running,
      primaryAccountName,
      timestamp: item.timestamp,
      index: item.index,
    };
  });

  const sorted = [...withBalances].sort((a, b) => {
    if (a.timestamp !== b.timestamp) {
      return sortDir === 'asc' ? a.timestamp - b.timestamp : b.timestamp - a.timestamp;
    }
    return sortDir === 'asc' ? a.index - b.index : b.index - a.index;
  });

  return sorted.map(({ transaction, runningBalance, primaryAccountName }) => ({
    transaction,
    runningBalance,
    primaryAccountName,
  }));
}

export function getNextTransactionId(
  entries: LeaseTransaction[],
  type: 'charge' | 'payment'
): string {
  const prefix = type === 'charge' ? 'tx-charge-' : 'tx-payment-';
  let maxNum = 0;
  for (const entry of entries) {
    if (entry.id.startsWith(prefix)) {
      const n = Number(entry.id.slice(prefix.length));
      if (Number.isInteger(n) && n > maxNum) {
        maxNum = n;
      }
    }
  }
  return `${prefix}${maxNum + 1}`;
}

export function formatLedgerAmount(amount: number): string {
  if (amount < 0) {
    return `(${formatCurrency(Math.abs(amount))})`;
  }
  return formatCurrency(amount);
}

export function parseCurrencyInput(raw: string): number {
  const cleaned = raw.replace(/[$,\s]/g, '');
  if (cleaned === '') return 0;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num < 0) return Number.NaN;
  return Math.round(num * 100) / 100;
}

export function getPaymentStatusLabel(method: PaymentMethod): string {
  switch (method) {
    case 'Check':
      return 'Manual check payment successful';
    case 'Cash':
      return 'Manual cash payment successful';
    case 'Money Order':
      return 'Manual money order payment successful';
    case 'EFT':
      return 'Manual EFT payment successful';
  }
}
