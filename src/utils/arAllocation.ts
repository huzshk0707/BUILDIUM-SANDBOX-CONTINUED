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
  isValidUsDate,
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
  /** True when caller supplied a non-empty `asOfDate` that failed strict MM/DD/YYYY calendar validation */
  invalidCutoff: boolean;
  charges: ChargeBalanceSnapshot[];
  openCharges: ChargeBalanceSnapshot[];
  totalCharges: number;
  totalPayments: number;
  totalCredits: number;
  /** Gross unpaid charge balances prior to subtracting unapplied prepayments/credits */
  grossOpenReceivables: number;
  totalOpenChargeBalance: number;
  /** Unapplied cash payments (prepayments/overpayments) tracked separately from non-cash credits */
  unappliedCashPayments: number;
  /** Unapplied non-cash tenant credits tracked separately from cash payments */
  unappliedNonCashCredits: number;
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
  /**
   * Optional explicit charge-level allocations:
   * - `undefined` => deterministic FIFO across open charges existing on or before `date`
   * - `[]` => intentional unapplied prepayment / unapplied credit (does NOT auto-sweep FIFO)
   * - `[...]` => explicit charge allocations (validated against charges existing on or before `date`)
   */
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

interface ChronologicalReplayDetail {
  summary: LeaseArSummary;
  paymentShortfalls: Array<{
    paymentId: string;
    paymentDate: string;
    chargeId?: string;
    requestedAmount: number;
    availableAmount: number;
    unappliedAmount: number;
  }>;
}

function replayLeaseLedgerChronologically(
  entries: LeaseTransaction[],
  asOfDate?: string
): ChronologicalReplayDetail {
  const hasAsOf = asOfDate !== undefined && asOfDate !== '';
  if (hasAsOf && !isValidUsDate(asOfDate)) {
    return {
      summary: {
        asOfDate: asOfDate ?? null,
        invalidCutoff: true,
        charges: [],
        openCharges: [],
        totalCharges: 0,
        totalPayments: 0,
        totalCredits: 0,
        grossOpenReceivables: 0,
        totalOpenChargeBalance: 0,
        unappliedCashPayments: 0,
        unappliedNonCashCredits: 0,
        totalUnappliedAmount: 0,
        netBalance: 0,
      },
      paymentShortfalls: [],
    };
  }

  const cutoffMs = hasAsOf ? parseUsDate(asOfDate!) : 0;

  // Single-pass chronological ordering:
  // 1) Strictly by valid timestamp ascending
  // 2) On the exact same date, charges register BEFORE payments/credits so same-day payments can settle them
  // 3) Preserve original insertion index within the same date and kind
  const filtered = entries
    .map((entry, index) => ({
      entry,
      index,
      timestamp: parseUsDate(entry.date),
      kindRank: entry.type === 'charge' ? 0 : 1,
    }))
    .filter((item) => {
      if (item.timestamp <= 0) return false;
      if (hasAsOf && item.timestamp > cutoffMs) return false;
      return true;
    })
    .sort((a, b) => {
      if (a.timestamp !== b.timestamp) return a.timestamp - b.timestamp;
      if (a.kindRank !== b.kindRank) return a.kindRank - b.kindRank;
      return a.index - b.index;
    });

  const chargeMap = new Map<string, ChargeBalanceSnapshot>();
  const orderedChargeIds: string[] = [];
  const paymentShortfalls: ChronologicalReplayDetail['paymentShortfalls'] = [];

  let totalCharges = 0;
  let totalPayments = 0;
  let totalCredits = 0;
  let unappliedCashPayments = 0;
  let unappliedNonCashCredits = 0;

  for (const { entry } of filtered) {
    if (entry.type === 'charge') {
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
      continue;
    }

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

    // Distinguish explicit `chargeAllocations` (including intentional empty `[]` prepayment!)
    // from legacy entries where `chargeAllocations === undefined`.
    if (Array.isArray(entry.chargeAllocations)) {
      for (const link of entry.chargeAllocations) {
        if (remainingToApply <= 0.004) break;
        const target = chargeMap.get(link.chargeId);
        const available = target ? target.remainingBalance : 0;
        if (link.amount > available + 0.005) {
          paymentShortfalls.push({
            paymentId: entry.id,
            paymentDate: entry.date,
            chargeId: link.chargeId,
            requestedAmount: round2(link.amount),
            availableAmount: round2(available),
            unappliedAmount: round2(link.amount - available),
          });
        }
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

      // Explicit unapplied amount (including explicit `[]` prepayment) stays unapplied — never auto-swept!
      if (remainingToApply > 0.004) {
        if (isCredit) {
          unappliedNonCashCredits = round2(unappliedNonCashCredits + remainingToApply);
        } else {
          unappliedCashPayments = round2(unappliedCashPayments + remainingToApply);
        }
      }
    } else {
      // Legacy entries without `chargeAllocations`: deterministic FIFO across charges existing on or before entry.date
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
        if (isCredit) {
          unappliedNonCashCredits = round2(unappliedNonCashCredits + remainingToApply);
        } else {
          unappliedCashPayments = round2(unappliedCashPayments + remainingToApply);
        }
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
  const totalUnappliedAmount = round2(unappliedCashPayments + unappliedNonCashCredits);
  const netBalance = round2(totalOpenChargeBalance - totalUnappliedAmount);

  return {
    summary: {
      asOfDate: asOfDate ?? null,
      invalidCutoff: false,
      charges,
      openCharges,
      totalCharges,
      totalPayments,
      totalCredits,
      grossOpenReceivables: totalOpenChargeBalance,
      totalOpenChargeBalance,
      unappliedCashPayments,
      unappliedNonCashCredits,
      totalUnappliedAmount,
      netBalance,
    },
    paymentShortfalls,
  };
}

/**
 * Computes deterministic charge-level accounts receivable balances for a lease as of an optional
 * historical date (`asOfDate`, inclusive).
 *
 * Rules:
 * 1. If `asOfDate` is supplied and invalid, fails safely with `invalidCutoff: true` and zero balances
 *    (never silently falls back to unrestricted!).
 * 2. Strict single-pass chronological order: a payment or credit on date D can ONLY allocate to charges
 *    with `charge.date <= D` (future charges are never visible to earlier receipts).
 * 3. Payments/credits with explicit `chargeAllocations` (including intentional empty `[]` prepayments)
 *    apply strictly as specified without silent FIFO sweep.
 * 4. Legacy entries with `chargeAllocations === undefined` allocate deterministically FIFO oldest-charge-first
 *    among charges existing on or before the payment date.
 * 5. Gross open receivables, unapplied cash payments, unapplied non-cash credits, and net balance are
 *    all reported separately while maintaining `netBalance = grossOpenReceivables - totalUnappliedAmount`.
 */
export function computeLeaseChargeBalances(
  entries: LeaseTransaction[],
  asOfDate?: string
): LeaseArSummary {
  return replayLeaseLedgerChronologically(entries, asOfDate).summary;
}

/**
 * Computes a deterministic FIFO preview of how a payment amount would apply across a lease's
 * open charges existing on or before `asOfDate`.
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
  if (asOfDate !== undefined && asOfDate !== '' && !isValidUsDate(asOfDate)) {
    return { allocations: [], unappliedAmount: 0 };
  }

  const summary = computeLeaseChargeBalances(entries, asOfDate);
  if (summary.invalidCutoff) {
    return { allocations: [], unappliedAmount: 0 };
  }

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
 * Validates and constructs an atomic tenant payment or non-cash credit transaction with:
 * - Strict MM/DD/YYYY calendar date validation
 * - Chronological charge eligibility as of the payment's effective date (blocks allocating to future charges)
 * - Backdated receipt conflict detection against existing later posted payments/credits
 * - Intentional unapplied prepayment support (`chargeAllocations: []`)
 * - Wrong-tenant protection and duplicate-posting guards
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
  const paymentMs = parseUsDate(trimmedDate);
  if (!trimmedDate || !isValidUsDate(trimmedDate) || paymentMs <= 0) {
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

  // Evaluate AR strictly as of the payment's effective date (`trimmedDate`)
  const arAtPaymentDate = computeLeaseChargeBalances(lease.ledgerEntries, trimmedDate);
  const chargeByIdAtDate = new Map(arAtPaymentDate.charges.map((c) => [c.chargeId, c]));
  const allLeaseChargesById = new Map(
    lease.ledgerEntries
      .filter((e) => e.type === 'charge')
      .map((e) => [e.id, e])
  );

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

      const target = chargeByIdAtDate.get(req.chargeId);
      if (!target) {
        const futureCharge = allLeaseChargesById.get(req.chargeId);
        if (futureCharge && parseUsDate(futureCharge.date) > paymentMs) {
          return {
            ok: false,
            error: `Future charge allocation blocked: charge "${req.chargeId}" (${futureCharge.date}) did not exist on payment date ${trimmedDate}.`,
          };
        }
        return {
          ok: false,
          error: `Invalid charge target: charge "${req.chargeId}" does not belong to lease "${lease.displayName}".`,
        };
      }

      if (allocAmt > target.remainingBalance + 0.005) {
        return {
          ok: false,
          error: `Over-allocation blocked: cannot apply $${allocAmt.toFixed(2)} to charge "${req.chargeId}" (remaining balance as of ${trimmedDate} is $${target.remainingBalance.toFixed(2)}).`,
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
    // FIFO strictly among charges existing on or before `trimmedDate`
    const fifo = buildDefaultFifoChargeAllocations(lease.ledgerEntries, amount, trimmedDate);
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

  // Backdated receipt conflict detection:
  // If any posted payments/credits exist strictly AFTER `trimmedDate`, verify that inserting
  // this receipt does NOT invalidate or over-allocate any later posted payment's allocations.
  const laterPayments = lease.ledgerEntries.filter(
    (e) => e.type === 'payment' && parseUsDate(e.date) > paymentMs
  );
  if (laterPayments.length > 0 && resolvedChargeAllocs.length > 0) {
    const baselineReplay = replayLeaseLedgerChronologically(lease.ledgerEntries);
    const simulatedReplay = replayLeaseLedgerChronologically([
      ...lease.ledgerEntries,
      transaction,
    ]);

    const baselineShortfallKeys = new Set(
      baselineReplay.paymentShortfalls.map(
        (s) => `${s.paymentId}::${s.chargeId ?? ''}::${s.requestedAmount}`
      )
    );

    const newConflict = simulatedReplay.paymentShortfalls.find(
      (s) =>
        parseUsDate(s.paymentDate) > paymentMs &&
        !baselineShortfallKeys.has(`${s.paymentId}::${s.chargeId ?? ''}::${s.requestedAmount}`)
    );

    if (newConflict) {
      return {
        ok: false,
        error: `Backdated payment conflict: applying funds to charge "${newConflict.chargeId}" on ${trimmedDate} conflicts with existing later payment "${newConflict.paymentId}" (${newConflict.paymentDate}), which already allocated $${newConflict.requestedAmount.toFixed(2)} to that charge (only $${newConflict.availableAmount.toFixed(2)} would remain).`,
      };
    }

    // Also guard against silently pushing a later legacy FIFO payment into unexpected unapplied excess
    const allocatedChargeIds = new Set(resolvedChargeAllocs.map((a) => a.chargeId));
    const hasLegacyLaterPayment = laterPayments.some((p) => !Array.isArray(p.chargeAllocations));
    if (hasLegacyLaterPayment && allocatedChargeIds.size > 0) {
      const expectedTotalUnapplied = round2(
        baselineReplay.summary.totalUnappliedAmount + unappliedAmount
      );
      if (simulatedReplay.summary.totalUnappliedAmount > expectedTotalUnapplied + 0.005) {
        return {
          ok: false,
          error: `Backdated payment conflict: applying funds on ${trimmedDate} would cause an existing later payment to become over-allocated or unapplied. Adjust or reverse the later payment first.`,
        };
      }
    }
  }

  return {
    ok: true,
    transaction,
    chargeAllocations: resolvedChargeAllocs,
    accountAllocations,
    unappliedAmount,
  };
}
