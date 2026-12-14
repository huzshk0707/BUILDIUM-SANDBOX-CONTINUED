import type {
  BillPaymentAllocation,
  VendorBill,
  VendorBillPayment,
} from '../types/domain';
import { isBillOverdue } from './accounting';
import { parseUsDate } from './ledger';

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Returns true only for genuine operational/accounting bills that have verified line-item
 * allocations (property, unit, and GL account). Incomplete imported dataset observations
 * return false and are strictly excluded from authoritative financial postings and payments.
 */
export function isAuthoritativePostingBill(bill: VendorBill): boolean {
  if (bill.isIncompleteObservation) return false;
  if (!Array.isArray(bill.lineItems) || bill.lineItems.length === 0) return false;
  return true;
}

/**
 * Proportionally allocates a bill payment across a bill's line items,
 * reconciling rounding remainder onto the final line item so the sum equals `paymentAmount`.
 */
export function allocatePaymentAcrossLineItems(
  bill: VendorBill,
  paymentAmount: number
): BillPaymentAllocation[] {
  const cleanAmount = round2(paymentAmount);
  if (bill.lineItems.length === 0 || cleanAmount <= 0) {
    return [];
  }
  const billTotal = round2(
    bill.lineItems.reduce((sum, li) => sum + Math.max(0, li.amount), 0)
  );
  if (billTotal <= 0) {
    const first = bill.lineItems[0];
    return [
      {
        lineItemId: first.id,
        propertyId: first.propertyId,
        unitId: first.unitId,
        accountId: first.accountId,
        amount: cleanAmount,
      },
    ];
  }

  let running = 0;
  return bill.lineItems.map((li, idx) => {
    const isLast = idx === bill.lineItems.length - 1;
    const allocAmount = isLast
      ? round2(cleanAmount - running)
      : round2((cleanAmount * li.amount) / billTotal);
    running = round2(running + allocAmount);
    return {
      lineItemId: li.id,
      propertyId: li.propertyId,
      unitId: li.unitId,
      accountId: li.accountId,
      amount: allocAmount,
    };
  });
}

/**
 * Safely returns a normalized list of payment records for a bill, migrating legacy
 * persisted bills that only recorded `status: 'Paid'` and `paidTransactionId`.
 */
export function getBillPayments(bill: VendorBill): VendorBillPayment[] {
  if (Array.isArray(bill.payments) && bill.payments.length > 0) {
    return bill.payments.map((p) => ({
      ...p,
      amount: round2(p.amount),
      allocations:
        Array.isArray(p.allocations) && p.allocations.length > 0
          ? p.allocations
          : allocatePaymentAcrossLineItems(bill, p.amount),
    }));
  }

  // Incomplete imported observations without line-item allocations never synthesize legacy payments
  if (bill.isIncompleteObservation) {
    return [];
  }

  // Backward-compatible migration for legacy fully-paid bills without `payments[]`
  if (bill.status === 'Paid' && (bill.paidTransactionId || bill.paidDate)) {
    return [
      {
        id: `legacy-pay-${bill.id}`,
        billId: bill.id,
        date: bill.paidDate || bill.date,
        amount: round2(bill.totalAmount),
        bankAccountId: bill.paidBankAccountId || 'acct-trust',
        checkNumber: bill.paidCheckNumber,
        bankTransactionId: bill.paidTransactionId || `legacy-tx-${bill.id}`,
        memo: bill.memo,
        allocations: allocatePaymentAcrossLineItems(bill, bill.totalAmount),
      },
    ];
  }

  return [];
}

/**
 * Migrates a persisted VendorBill so `payments`, `status`, and legacy paid fields are consistent.
 */
export function migrateVendorBill(bill: VendorBill): VendorBill {
  if (bill.isIncompleteObservation) {
    return {
      ...bill,
      totalAmount: round2(bill.totalAmount),
      lineItems: [],
      payments: Array.isArray(bill.payments) ? bill.payments : [],
    };
  }
  const payments = getBillPayments(bill);
  const remaining = getBillRemainingBalance({ ...bill, payments });
  const paidTotal = round2(payments.reduce((s, p) => s + p.amount, 0));

  let status: VendorBill['status'];
  if (remaining <= 0.005 && bill.totalAmount > 0) {
    status = 'Paid';
  } else if (paidTotal > 0.005) {
    status = 'Partially paid';
  } else {
    status = isBillOverdue(bill.dueDate) ? 'Overdue' : 'Due';
  }

  const lastPayment = payments.length > 0 ? payments[payments.length - 1] : undefined;

  return {
    ...bill,
    totalAmount: round2(bill.totalAmount),
    payments,
    status,
    paidDate: status === 'Paid' ? lastPayment?.date ?? bill.paidDate : undefined,
    paidBankAccountId:
      status === 'Paid' ? lastPayment?.bankAccountId ?? bill.paidBankAccountId : undefined,
    paidCheckNumber:
      status === 'Paid' ? lastPayment?.checkNumber ?? bill.paidCheckNumber : undefined,
    paidTransactionId:
      status === 'Paid' ? lastPayment?.bankTransactionId ?? bill.paidTransactionId : undefined,
  };
}

/**
 * Total amount paid toward a bill, optionally bounded to payments dated on or before `asOfDate`.
 */
export function getBillPaidAmount(bill: VendorBill, asOfDate?: string): number {
  const cutoffMs = asOfDate ? parseUsDate(asOfDate) : 0;
  const payments = getBillPayments(bill);
  const sum = payments.reduce((acc, p) => {
    if (cutoffMs) {
      const payMs = parseUsDate(p.date);
      if (!payMs || payMs > cutoffMs) return acc;
    }
    return round2(acc + p.amount);
  }, 0);
  return round2(Math.min(bill.totalAmount, Math.max(0, sum)));
}

/**
 * Remaining unpaid balance on a bill, optionally evaluated historically as of `asOfDate`.
 */
export function getBillRemainingBalance(bill: VendorBill, asOfDate?: string): number {
  if (bill.isIncompleteObservation) {
    return bill.status === 'Paid' ? 0 : round2(Math.max(0, bill.totalAmount));
  }
  const paid = getBillPaidAmount(bill, asOfDate);
  return round2(Math.max(0, bill.totalAmount - paid));
}

/**
 * Computes accurate bill status (`Paid`, `Partially paid`, `Overdue`, `Due`).
 */
export function computeBillStatus(
  bill: VendorBill,
  asOfDate?: string
): VendorBill['status'] {
  if (bill.isIncompleteObservation) {
    return bill.status;
  }
  const paid = getBillPaidAmount(bill, asOfDate);
  const remaining = round2(Math.max(0, bill.totalAmount - paid));
  if (remaining <= 0.005 && bill.totalAmount > 0) {
    return 'Paid';
  }
  if (paid > 0.005) {
    return 'Partially paid';
  }
  return isBillOverdue(bill.dueDate) ? 'Overdue' : 'Due';
}

export interface RequestedBillPaymentItem {
  billId: string;
  payDate: string;
  amount: number;
  checkNumber?: string;
  memo?: string;
  bankAccountId?: string;
}

export interface ValidatedBillPaymentItem extends RequestedBillPaymentItem {
  bill: VendorBill;
  amount: number;
  remainingBefore: number;
  remainingAfter: number;
  allocations: BillPaymentAllocation[];
}

export interface BillPaymentValidationResult {
  validPayments: ValidatedBillPaymentItem[];
  skippedBillIds: string[];
  errors: string[];
}

/**
 * Strictly validates a bill payment batch request:
 * - Prevents duplicate processing of the same bill within one request
 * - Rejects zero, negative, NaN, or excessive payment amounts (> remaining balance)
 * - Rejects invalid/missing pay dates
 * - Rejects already fully paid or unknown bills
 */
export function validateBillPaymentRequest(
  requested: RequestedBillPaymentItem[],
  vendorBills: VendorBill[]
): BillPaymentValidationResult {
  const validPayments: ValidatedBillPaymentItem[] = [];
  const skippedBillIds: string[] = [];
  const errors: string[] = [];
  const seenBillIds = new Set<string>();

  for (const item of requested) {
    if (seenBillIds.has(item.billId)) {
      skippedBillIds.push(item.billId);
      errors.push(
        `Duplicate bill "${item.billId}" ignored — a bill cannot be paid twice in the same payment request.`
      );
      continue;
    }
    seenBillIds.add(item.billId);

    const bill = vendorBills.find((b) => b.id === item.billId);
    if (!bill) {
      skippedBillIds.push(item.billId);
      errors.push(`Bill "${item.billId}" was not found.`);
      continue;
    }

    const label = bill.referenceNumber || bill.id;
    if (!isAuthoritativePostingBill(bill)) {
      skippedBillIds.push(item.billId);
      errors.push(
        `Bill ${label} is an incomplete imported observation without verified property/account allocation and cannot be paid as a live transaction.`
      );
      continue;
    }

    const remainingBefore = getBillRemainingBalance(bill);
    if (remainingBefore <= 0.005) {
      skippedBillIds.push(item.billId);
      errors.push(`Bill ${label} is already fully paid.`);
      continue;
    }

    if (!item.payDate || !parseUsDate(item.payDate)) {
      skippedBillIds.push(item.billId);
      errors.push(`Bill ${label} requires a valid pay date (MM/DD/YYYY).`);
      continue;
    }

    if (typeof item.amount !== 'number' || !Number.isFinite(item.amount)) {
      skippedBillIds.push(item.billId);
      errors.push(`Bill ${label} payment amount is invalid.`);
      continue;
    }

    const payAmt = round2(item.amount);
    if (payAmt <= 0) {
      skippedBillIds.push(item.billId);
      errors.push(`Bill ${label} payment amount must be greater than $0.00.`);
      continue;
    }

    if (payAmt > remainingBefore + 0.0001) {
      skippedBillIds.push(item.billId);
      errors.push(
        `Bill ${label} payment amount ($${payAmt.toFixed(2)}) exceeds the remaining unpaid balance ($${remainingBefore.toFixed(2)}).`
      );
      continue;
    }

    const remainingAfter = round2(Math.max(0, remainingBefore - payAmt));
    validPayments.push({
      ...item,
      bill,
      amount: payAmt,
      remainingBefore,
      remainingAfter,
      allocations: allocatePaymentAcrossLineItems(bill, payAmt),
    });
  }

  return {
    validPayments,
    skippedBillIds,
    errors,
  };
}
