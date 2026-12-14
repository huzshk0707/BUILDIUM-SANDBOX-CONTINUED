import type {
  ChargeAllocationLink,
  Lease,
  LeaseTransaction,
  LedgerAllocation,
  PaymentMethod,
} from '../types/domain';
import {
  getNextTransactionId,
  getPaymentStatusLabel,
  LEASE_ACCOUNTS,
  parseUsDate,
} from './ledger';

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export interface ChargeBalanceSnapshot {
  chargeId: string;
  date: string;
  accountId: string;
  accountName: string;
  memo: string;
  originalAmount: number;
  allocatedPayments: number;
  allocatedCredits: number;
  remainingBalance: number;
  status: 'Unpaid' | 'Partially paid' | 'Paid';
}

export interface LeaseArSummary {
  asOfDate: string | null;
  charges: ChargeBalanceSnapshot[];
  openCharges: ChargeBalanceSnapshot[];
  totalCharges: number;
  totalPayments: number;
  totalCredits: number;
  totalOpenChargeBalance: number;
  totalUnappliedAmount: number;
  /** Net receivable balance: totalOpenChargeBalance - totalUnappliedAmount (matches sum of ledger entries) */
  netBalance: number;
}

export interface RequestedChargeAllocation {
  chargeId: string;
  amount: number;
}

export interface ReceiveTenantPaymentInput {
  leaseId: string;
  /** Optional tenantId guard: if supplied, must belong to lease.tenantIds */
  tenantId?: string;
  date: string;
  amount: number;
  paymentMethod: PaymentMethod;
  checkNumber?: string;
  receivedFrom?: string;
  memo?: string;
  /** Optional entryKind ('payment' | 'credit'); defaults to 'payment' */
  entryKind?: 'payment' | 'credit';
  /** Optional explicit charge-level allocations; if omitted, allocates deterministically FIFO oldest charge first */
  chargeAllocations?: RequestedChargeAllocation[];
  /** Optional explicit account-level fallback allocations (used when lease has no open charges / unapplied prepayment) */
  accountAllocations?: LedgerAllocation[];
  /** Optional idempotency token preventing duplicate posting */
  idempotencyKey?: string;
  /** When true, also rejects exact duplicate (date + amount + method + checkNumber + memo) on same lease */
  preventExactDuplicate?: boolean;
}

export interface ValidatedTenantPaymentResult {
  ok: true;
  transaction: LeaseTransaction;
  chargeAllocations: ChargeAllocationLink[];
  accountAllocations: LedgerAllocation[];
  unappliedAmount: number;
}

export interface RejectedTenantPaymentResult {
  ok: false;
  error: string;
}

export type TenantPaymentValidationResult =
  | ValidatedTenantPaymentResult
  | RejectedTenantPaymentResult;

function isCreditEntry(entry: LeaseTransaction): boolean {
  return entry.entryKind === 'credit';
}

function getChargePrimaryAccount(entry: LeaseTransaction): { accountId: string; accountName: string } {
  const first = entry.allocations[0];
  if (first) {
    return { accountId: first.accountId, accountName: first.accountName };
  }
  const byName = LEASE_ACCOUNTS.find((a) => a.name === entry.accountName);
  return {
    accountId: byName?.id ?? 'rent-income',
    accountName: entry.accountName ?? 'Rent Income',
  };
}

/**
 * Computes deterministic charge-level accounts receivable balances for a lease as of an optional
 * historical date (`asOfDate`, inclusive).
 *
 * Rules:
 * 1. Only entries on or before `asOfDate` (if provided) are included.
 * 2. Charges are ordered chronologically (oldest first, preserving insertion order for same-day entries).
 * 3. Payments and credits with explicit `chargeAllocations` apply directly to their referenced charges
 *    (up to each charge's remaining unpaid balance, preserving any excess as unapplied).
 * 4. Legacy payments/credits without `chargeAllocations` allocate deterministically FIFO oldest-charge-first
 *    so existing Lesson 5 and historical seed tie-outs remain exact.
 * 5. Any remaining payment/credit amount after all open charges are satisfied is tracked explicitly in
 *    `totalUnappliedAmount`, keeping `netBalance = totalOpenChargeBalance - totalUnappliedAmount`.
 */
export function computeLeaseChargeBalances(
  entries: LeaseTransaction[],
  asOfDate?: string
): LeaseArSummary {
  const cutoffMs = asOfDate ? parseUsDate(asOfDate) : 0;

  const filtered = entries
    .map((entry, index) => ({
      entry,
      index,
      timestamp: parseUsDate(entry.date),
    }))
    .filter((item) => {
      if (!cutoffMs) return true;
      return item.timestamp > 0 && item.timestamp <= cutoffMs;
    })
    .sort((a, b) => {
      if (a.timestamp !== b.timestamp) return a.timestamp - b.timestamp;
      return a.index - b.index;
    });

  const chargeMap = new Map<string, ChargeBalanceSnapshot>();
  const orderedChargeIds: string[] = [];

  let totalCharges = 0;
  let totalPayments = 0;
  let totalCredits = 0;
  let totalUnappliedAmount = 0;

  // First register all charges up to asOfDate in chronological order
  for (const { entry } of filtered) {
    if (entry.type !== 'charge') continue;
    const orig = round2(Math.abs(entry.amount));
    if (orig <= 0) continue;
    const acct = getChargePrimaryAccount(entry);
    const snap: ChargeBalanceSnapshot = {
      chargeId: entry.id,
      date: entry.date,
      accountId: acct.accountId,
      accountName: acct.accountName,
      memo: entry.memo,
      originalAmount: orig,
      allocatedPayments: 0,
      allocatedCredits: 0,
      remainingBalance: orig,
      status: 'Unpaid',
    };
    chargeMap.set(entry.id, snap);
    orderedChargeIds.push(entry.id);
    totalCharges = round2(totalCharges + orig);
  }

  // Apply payments and credits chronologically
  for (const { entry } of filtered) {
    if (entry.type !== 'payment') continue;
    const absAmt = round2(Math.abs(entry.amount));
    if (absAmt <= 0) continue;

    const isCredit = isCreditEntry(entry);
    if (isCredit) {
      totalCredits = round2(totalCredits + absAmt);
    } else {
      totalPayments = round2(totalPayments + absAmt);
    }

    let remainingToApply = absAmt;

    if (Array.isArray(entry.chargeAllocations) && entry.chargeAllocations.length > 0) {
      for (const link of entry.chargeAllocations) {
        if (remainingToApply <= 0.004) break;
        const target = chargeMap.get(link.chargeId);
        if (!target || target.remainingBalance <= 0.004) continue;
        const applied = round2(Math.min(link.amount, target.remainingBalance, remainingToApply));
        if (applied <= 0) continue;
        if (isCredit) {
          target.allocatedCredits = round2(target.allocatedCredits + applied);
        } else {
          target.allocatedPayments = round2(target.allocatedPayments + applied);
        }
        target.remainingBalance = round2(Math.max(0, target.remainingBalance - applied));
        remainingToApply = round2(Math.max(0, remainingToApply - applied));
      }
      // Explicit unapplied amount stays unapplied (do not silently sweep onto other charges)
      if (remainingToApply > 0.004) {
        totalUnappliedAmount = round2(totalUnappliedAmount + remainingToApply);
      }
    } else {
      // Deterministic FIFO oldest-charge-first allocation for legacy payments without chargeAllocations
      const preferredAccountIds = new Set(entry.allocations.map((a) => a.accountId));
      const applyToOrder = (ids: string[]) => {
        for (const chargeId of ids) {
          if (remainingToApply <= 0.004) break;
          const target = chargeMap.get(chargeId);
          if (!target || target.remainingBalance <= 0.004) continue;
          const applied = round2(Math.min(target.remainingBalance, remainingToApply));
          if (applied <= 0) continue;
          if (isCredit) {
            target.allocatedCredits = round2(target.allocatedCredits + applied);
          } else {
            target.allocatedPayments = round2(target.allocatedPayments + applied);
          }
          target.remainingBalance = round2(Math.max(0, target.remainingBalance - applied));
          remainingToApply = round2(Math.max(0, remainingToApply - applied));
        }
      };

      // First match account-aligned charges chronologically, then any remaining open charges chronologically
      if (preferredAccountIds.size > 0) {
        applyToOrder(
          orderedChargeIds.filter((id) => {
            const c = chargeMap.get(id);
            return c ? preferredAccountIds.has(c.accountId) : false;
          })
        );
      }
      if (remainingToApply > 0.004) {
        applyToOrder(orderedChargeIds);
      }
      if (remainingToApply > 0.004) {
        totalUnappliedAmount = round2(totalUnappliedAmount + remainingToApply);
      }
    }
  }

  const charges: ChargeBalanceSnapshot[] = orderedChargeIds.map((id) => {
    const snap = chargeMap.get(id)!;
    const status: ChargeBalanceSnapshot['status'] =
      snap.remainingBalance <= 0.004
        ? 'Paid'
        : snap.allocatedPayments + snap.allocatedCredits > 0.004
          ? 'Partially paid'
          : 'Unpaid';
    return { ...snap, status };
  });

  const openCharges = charges.filter((c) => c.remainingBalance > 0.004);
  const totalOpenChargeBalance = round2(
    openCharges.reduce((sum, c) => sum + c.remainingBalance, 0)
  );
  const netBalance = round2(totalOpenChargeBalance - totalUnappliedAmount);

  return {
    asOfDate: asOfDate ?? null,
    charges,
    openCharges,
    totalCharges,
    totalPayments,
    totalCredits,
    totalOpenChargeBalance,
    totalUnappliedAmount,
    netBalance,
  };
}

/**
 * Computes a deterministic FIFO preview of how a payment amount would apply across a lease's
 * open charges as of `asOfDate`.
 */
export function buildDefaultFifoChargeAllocations(
  entries: LeaseTransaction[],
  paymentAmount: number,
  asOfDate?: string
): { allocations: ChargeAllocationLink[]; unappliedAmount: number } {
  const normalized = round2(paymentAmount);
  if (!Number.isFinite(normalized) || normalized <= 0) {
    return { allocations: [], unappliedAmount: 0 };
  }

  const summary = computeLeaseChargeBalances(entries, asOfDate);
  let remaining = normalized;
  const allocations: ChargeAllocationLink[] = [];

  for (const charge of summary.openCharges) {
    if (remaining <= 0.004) break;
    const applied = round2(Math.min(charge.remainingBalance, remaining));
    if (applied <= 0) continue;
    allocations.push({
      chargeId: charge.chargeId,
      amount: applied,
      accountId: charge.accountId,
      accountName: charge.accountName,
    });
    remaining = round2(Math.max(0, remaining - applied));
  }

  return {
    allocations,
    unappliedAmount: remaining,
  };
}

/**
 * Validates and constructs an atomic tenant payment or credit transaction with charge-level
 * AR allocations, unapplied credit tracking, wrong-tenant protection, and duplicate-posting guard.
 */
export function validateAndBuildTenantPayment(
  leases: Lease[],
  input: ReceiveTenantPaymentInput
): TenantPaymentValidationResult {
  const lease = leases.find((l) => l.id === input.leaseId);
  if (!lease) {
    return {
      ok: false,
      error: `Cannot post payment: lease "${input.leaseId}" does not exist.`,
    };
  }

  if (input.tenantId && !lease.tenantIds.includes(input.tenantId)) {
    return {
      ok: false,
      error: `Wrong tenant: tenant "${input.tenantId}" is not an authorized occupant on lease "${lease.displayName}".`,
    };
  }

  const trimmedDate = input.date.trim();
  if (!trimmedDate || parseUsDate(trimmedDate) <= 0) {
    return { ok: false, error: 'A valid payment date (MM/DD/YYYY) is required.' };
  }

  const amount = round2(input.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, error: 'Payment amount must be greater than $0.00.' };
  }

  // Duplicate posting protection via explicit idempotencyKey
  if (input.idempotencyKey) {
    const duplicateKey = lease.ledgerEntries.find(
      (e) => e.idempotencyKey && e.idempotencyKey === input.idempotencyKey
    );
    if (duplicateKey) {
      return {
        ok: false,
        error: `Duplicate payment blocked: idempotency key "${input.idempotencyKey}" was already posted as transaction "${duplicateKey.id}".`,
      };
    }
  }

  // Optional exact-duplicate guard
  if (input.preventExactDuplicate) {
    const normCheck = (input.checkNumber ?? '').trim().toLowerCase();
    const normMemo = (input.memo ?? '').trim().toLowerCase();
    const exactDup = lease.ledgerEntries.find(
      (e) =>
        e.type === 'payment' &&
        e.date === trimmedDate &&
        Math.abs(Math.abs(e.amount) - amount) < 0.005 &&
        e.paymentMethod === input.paymentMethod &&
        (e.checkNumber ?? '').trim().toLowerCase() === normCheck &&
        (e.memo ?? '').trim().toLowerCase() === normMemo
    );
    if (exactDup) {
      return {
        ok: false,
        error: `Duplicate payment blocked: an identical ${input.paymentMethod} payment of $${amount.toFixed(2)} on ${trimmedDate} already exists (${exactDup.id}).`,
      };
    }
  }

  const arSummary = computeLeaseChargeBalances(lease.ledgerEntries);
  const chargeById = new Map(arSummary.charges.map((c) => [c.chargeId, c]));

  let resolvedChargeAllocs: ChargeAllocationLink[] = [];
  let unappliedAmount = 0;

  if (Array.isArray(input.chargeAllocations)) {
    const seenCharges = new Set<string>();
    let allocatedTotal = 0;

    for (const req of input.chargeAllocations) {
      const allocAmt = round2(req.amount);
      if (allocAmt < 0 || !Number.isFinite(allocAmt)) {
        return {
          ok: false,
          error: `Invalid allocation amount for charge "${req.chargeId}".`,
        };
      }
      if (allocAmt === 0) continue;

      if (seenCharges.has(req.chargeId)) {
        return {
          ok: false,
          error: `Duplicate allocation target: charge "${req.chargeId}" appears more than once.`,
        };
      }
      seenCharges.add(req.chargeId);

      const target = chargeById.get(req.chargeId);
      if (!target) {
        return {
          ok: false,
          error: `Invalid charge target: charge "${req.chargeId}" does not belong to lease "${lease.displayName}".`,
        };
      }

      if (allocAmt > target.remainingBalance + 0.005) {
        return {
          ok: false,
          error: `Over-allocation blocked: cannot apply $${allocAmt.toFixed(2)} to charge "${req.chargeId}" (remaining balance is $${target.remainingBalance.toFixed(2)}).`,
        };
      }

      allocatedTotal = round2(allocatedTotal + allocAmt);
      resolvedChargeAllocs.push({
        chargeId: target.chargeId,
        amount: allocAmt,
        accountId: target.accountId,
        accountName: target.accountName,
      });
    }

    if (allocatedTotal > amount + 0.005) {
      return {
        ok: false,
        error: `Allocated charge total ($${allocatedTotal.toFixed(2)}) cannot exceed payment amount ($${amount.toFixed(2)}).`,
      };
    }

    unappliedAmount = round2(Math.max(0, amount - allocatedTotal));
  } else {
    const fifo = buildDefaultFifoChargeAllocations(lease.ledgerEntries, amount);
    resolvedChargeAllocs = fifo.allocations;
    unappliedAmount = fifo.unappliedAmount;
  }

  // Derive account-level allocations so GL, Cash Flow, and Income Statements tie cleanly
  const accountTotals = new Map<string, { accountId: string; accountName: string; amount: number }>();
  for (const link of resolvedChargeAllocs) {
    const existing = accountTotals.get(link.accountId);
    if (existing) {
      existing.amount = round2(existing.amount + link.amount);
    } else {
      accountTotals.set(link.accountId, {
        accountId: link.accountId,
        accountName: link.accountName,
        amount: link.amount,
      });
    }
  }

  if (unappliedAmount > 0.004) {
    const fallbackAcct = input.accountAllocations?.[0] ?? {
      accountId: 'rent-income',
      accountName: 'Rent Income',
      amount: unappliedAmount,
    };
    const existing = accountTotals.get(fallbackAcct.accountId);
    if (existing) {
      existing.amount = round2(existing.amount + unappliedAmount);
    } else {
      accountTotals.set(fallbackAcct.accountId, {
        accountId: fallbackAcct.accountId,
        accountName: fallbackAcct.accountName,
        amount: unappliedAmount,
      });
    }
  }

  const accountAllocations: LedgerAllocation[] = Array.from(accountTotals.values());
  const txId = getNextTransactionId(lease.ledgerEntries, 'payment');
  const entryKind = input.entryKind ?? 'payment';

  const transaction: LeaseTransaction = {
    id: txId,
    type: 'payment',
    entryKind,
    date: trimmedDate,
    amount: -amount,
    paymentMethod: input.paymentMethod,
    checkNumber: input.checkNumber?.trim() || undefined,
    receivedFrom: input.receivedFrom,
    memo: (input.memo ?? '').trim(),
    statusLabel:
      entryKind === 'credit'
        ? 'Tenant credit applied'
        : getPaymentStatusLabel(input.paymentMethod),
    allocations: accountAllocations,
    chargeAllocations: resolvedChargeAllocs,
    unappliedAmount,
    idempotencyKey: input.idempotencyKey,
    depositId: null,
  };

  return {
    ok: true,
    transaction,
    chargeAllocations: resolvedChargeAllocs,
    accountAllocations,
    unappliedAmount,
  };
}
