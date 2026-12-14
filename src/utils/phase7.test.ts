import test from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import {
  attachFilesToBillRecord,
  loadVerifiedBillAttachmentBytes,
  MAX_BILL_ATTACHMENTS,
  MAX_BILL_ATTACHMENT_BYTES,
  persistBillAttachmentBytes,
  removeAttachmentFromBillRecord,
  validateBillAttachmentCandidate,
} from './billAttachments';
import { deleteArtifactBytes, saveVerifiedBinaryFile } from './documentBlobStore';
import {
  buildFinancialReportCsv,
  buildFinancialReportPdfBytes,
  parseCsvContent,
  type FinancialReportExportSpec,
} from './reportExport';
import {
  buildDefaultFifoChargeAllocations,
  computeLeaseChargeBalances,
  validateAndBuildTenantPayment,
} from './arAllocation';
import { computeDelinquentTenants } from './reportComputations';
import { buildDoubleEntryJournal, validateJournalEntries } from './doubleEntryLedger';
import { createSeedSnapshot } from '../data/seed';
import type { Lease, VendorBill } from '../types/domain';

/* ============================================================================
 * FOUNDATION A — DURABLE BILL-LEVEL ATTACHMENTS
 * ========================================================================== */

test('Phase 7 Foundation A: validates bill attachment constraints (empty, size limit, max count)', () => {
  const empty = validateBillAttachmentCandidate('empty.pdf', new Uint8Array(0), 0);
  assert.equal(empty.ok, false);

  const blankName = validateBillAttachmentCandidate('   ', new Uint8Array([1, 2, 3]), 0);
  assert.equal(blankName.ok, false);

  const overCount = validateBillAttachmentCandidate(
    'invoice.pdf',
    new Uint8Array([1, 2, 3]),
    MAX_BILL_ATTACHMENTS
  );
  assert.equal(overCount.ok, false);

  const fakeOversize = { byteLength: MAX_BILL_ATTACHMENT_BYTES + 1 } as Uint8Array;
  const tooLarge = validateBillAttachmentCandidate('huge.pdf', fakeOversize, 0);
  assert.equal(tooLarge.ok, false);

  const valid = validateBillAttachmentCandidate('invoice.pdf', new Uint8Array([37, 80, 68, 70]), 0);
  assert.equal(valid.ok, true);
});

test('Phase 7 Foundation A: persists verified bill attachment bytes, detects corruption/env-mismatch, and preserves bill financial integrity', async () => {
  const seed = createSeedSnapshot();
  const baseBill: VendorBill = structuredClone(seed.vendorBills[0]);
  const originalSnapshot = JSON.stringify({
    totalAmount: baseBill.totalAmount,
    status: baseBill.status,
    lineItems: baseBill.lineItems,
    payments: baseBill.payments,
  });

  const payload = new TextEncoder().encode('VENDOR INVOICE #INV-701 — $425.00');
  const att = await persistBillAttachmentBytes({
    billId: baseBill.id,
    fileName: 'vendor-invoice-701.txt',
    bytes: payload,
    mimeType: 'text/plain',
    environmentId: 'live',
    propertyId: baseBill.lineItems[0]?.propertyId ?? null,
    uploadedBy: 'Staff Admin (Demo)',
    uploadedAt: '12/13/2026',
  });

  assert.equal(att.billId, baseBill.id);
  assert.equal(att.sizeBytes, payload.byteLength);
  assert.ok(att.sha256.length === 64);

  // Verify readback succeeds in matching environment
  const readOk = await loadVerifiedBillAttachmentBytes(att, 'live');
  assert.equal(readOk.ok, true);
  if (readOk.ok) {
    assert.deepEqual(Array.from(readOk.bytes), Array.from(payload));
  }

  // Fail closed on environment mismatch
  const wrongEnv = await loadVerifiedBillAttachmentBytes(att, 'practice');
  assert.equal(wrongEnv.ok, false);

  // Fail closed on hash corruption
  const tampered = await loadVerifiedBillAttachmentBytes(
    { ...att, sha256: '0'.repeat(64) },
    'live'
  );
  assert.equal(tampered.ok, false);

  // Attach & remove must NOT mutate bill amount, line items, payments, or status
  const attached = attachFilesToBillRecord(baseBill, [att]);
  assert.equal(attached.ok, true);
  if (!attached.ok) throw new Error('expected attach to succeed');
  assert.equal(attached.bill.attachments?.length, 1);

  const afterAttachSnapshot = JSON.stringify({
    totalAmount: attached.bill.totalAmount,
    status: attached.bill.status,
    lineItems: attached.bill.lineItems,
    payments: attached.bill.payments,
  });
  assert.equal(afterAttachSnapshot, originalSnapshot);

  const removed = removeAttachmentFromBillRecord(attached.bill, att.id);
  assert.equal(removed.ok, true);
  assert.equal(removed.bill.attachments?.length, 0);
  const afterRemoveSnapshot = JSON.stringify({
    totalAmount: removed.bill.totalAmount,
    status: removed.bill.status,
    lineItems: removed.bill.lineItems,
    payments: removed.bill.payments,
  });
  assert.equal(afterRemoveSnapshot, originalSnapshot);

  // Clean up persisted artifact and verify missing-bytes fail-closed
  await deleteArtifactBytes(att.artifactId, 'live');
  const afterDelete = await loadVerifiedBillAttachmentBytes(att, 'live');
  assert.equal(afterDelete.ok, false);

  // Also test corrupted storage bytes mismatch against expected hash
  const saved = await saveVerifiedBinaryFile('artifact-corrupt-test', payload, 'live');
  const mismatched = await loadVerifiedBillAttachmentBytes(
    { ...att, artifactId: 'artifact-corrupt-test', sha256: saved.sha256.replace(/^./, saved.sha256[0] === 'a' ? 'b' : 'a') },
    'live'
  );
  assert.equal(mismatched.ok, false);
  await deleteArtifactBytes('artifact-corrupt-test', 'live');
});

/* ============================================================================
 * FOUNDATION B — REAL PDF & CSV REPORT EXPORTS
 * ========================================================================== */

test('Phase 7 Foundation B: generates independently parseable multi-page PDF and audit-ready CSV with filters, timestamps, and totals', async () => {
  const manyRows = Array.from({ length: 48 }, (_, idx) => [
    `Sample property`,
    `Unit ${idx + 1}`,
    `Tenant ${idx + 1}, "Suite A"`,
    `1200.00`,
    `450.00`,
  ]);

  const spec: FinancialReportExportSpec = {
    fileBaseName: 'rent-roll-phase7-test',
    reportName: 'Rent roll',
    companyHeader: 'Buildium Training Sandbox',
    generatedAt: '2026-12-13 19:50',
    orientation: 'landscape',
    filters: [
      { label: 'Property', value: 'All properties' },
      { label: 'Lease Status', value: 'Active' },
    ],
    reportMessage: 'Phase 7 audit tie-out',
    headers: ['Property', 'Unit', 'Tenant', 'Rent', 'Balance Due'],
    rows: manyRows,
    totalsRows: [['Grand Total', '48 units', '', '57600.00', '21600.00']],
  };

  // 1. Real PDF binary check via independent pdf-lib parser
  const pdfBytes = await buildFinancialReportPdfBytes(spec);
  assert.ok(pdfBytes.byteLength > 1000, 'PDF bytes must be non-empty');
  assert.equal(new TextDecoder().decode(pdfBytes.slice(0, 5)), '%PDF-');

  const loadedPdf = await PDFDocument.load(pdfBytes);
  assert.ok(loadedPdf.getPageCount() >= 2, '48 rows must paginate cleanly across multiple PDF pages');
  assert.equal(loadedPdf.getTitle(), 'Rent roll');

  // 2. Real CSV check via independent RFC-4180 CSV parser
  const csvText = buildFinancialReportCsv(spec);
  const parsed = parseCsvContent(csvText);

  assert.deepEqual(parsed[0], ['Report', 'Rent roll']);
  assert.deepEqual(parsed[1], ['Company', 'Buildium Training Sandbox']);
  assert.deepEqual(parsed[2], ['Generated', '2026-12-13 19:50']);
  assert.deepEqual(parsed[3], ['Property', 'All properties']);
  assert.deepEqual(parsed[4], ['Lease Status', 'Active']);
  assert.deepEqual(parsed[5], ['Report Message', 'Phase 7 audit tie-out']);
  assert.deepEqual(parsed[7], ['Property', 'Unit', 'Tenant', 'Rent', 'Balance Due']);
  assert.equal(parsed[8][2], 'Tenant 1, "Suite A"');
  const lastRow = parsed[parsed.length - 1];
  assert.deepEqual(lastRow, ['Grand Total', '48 units', '', '57600.00', '21600.00']);
});

/* ============================================================================
 * FOUNDATION C — CHARGE-LEVEL ACCOUNTS RECEIVABLE ALLOCATION
 * ========================================================================== */

test('Phase 7 Foundation C: preserves Lesson 5 ($1,200 - $750 = $450.00) and supports multi-month charges, partial receipts, historical as-of balances, credits, and unapplied overpayments', () => {
  const seed = createSeedSnapshot();
  const lease05 = seed.leases.find((l) => l.id === 'lease-training-05');
  assert.ok(lease05, 'Seed lease-training-05 must exist');

  // Lesson 5 baseline tie-out
  const baselineAr = computeLeaseChargeBalances(lease05.ledgerEntries);
  assert.equal(baselineAr.totalCharges, 1200);
  assert.equal(baselineAr.totalPayments, 750);
  assert.equal(baselineAr.totalOpenChargeBalance, 450);
  assert.equal(baselineAr.netBalance, 450);
  assert.equal(baselineAr.openCharges.length, 1);
  assert.equal(baselineAr.openCharges[0].status, 'Partially paid');

  // Multi-month synthetic lease test: Sept ($1,200), Oct ($1,200), Nov ($1,200)
  const multiLease: Lease = {
    ...structuredClone(lease05),
    id: 'lease-multi-ar',
    displayName: 'Multi-Month AR Lease',
    tenantIds: ['ten-practice'],
    ledgerEntries: [
      {
        id: 'chg-sept',
        type: 'charge',
        date: '9/1/2026',
        amount: 1200,
        memo: 'September rent',
        statusLabel: 'Charge',
        accountName: 'Rent Income',
        allocations: [{ accountId: 'rent-income', accountName: 'Rent Income', amount: 1200 }],
      },
      {
        id: 'chg-oct',
        type: 'charge',
        date: '10/1/2026',
        amount: 1200,
        memo: 'October rent',
        statusLabel: 'Charge',
        accountName: 'Rent Income',
        allocations: [{ accountId: 'rent-income', accountName: 'Rent Income', amount: 1200 }],
      },
      {
        id: 'chg-nov',
        type: 'charge',
        date: '11/1/2026',
        amount: 1200,
        memo: 'November rent',
        statusLabel: 'Charge',
        accountName: 'Rent Income',
        allocations: [{ accountId: 'rent-income', accountName: 'Rent Income', amount: 1200 }],
      },
    ],
  };

  // Partial payment of $1,500 on 10/15/2026 (FIFO clears Sept $1,200 + applies $300 to Oct)
  const pay1 = validateAndBuildTenantPayment([multiLease], {
    leaseId: multiLease.id,
    tenantId: 'ten-practice',
    date: '10/15/2026',
    amount: 1500,
    paymentMethod: 'Check',
    checkNumber: '9001',
    memo: 'Partial FIFO payment',
    idempotencyKey: 'idem-pay-1',
  });
  if (!pay1.ok) throw new Error(pay1.error);
  assert.equal(pay1.chargeAllocations.length, 2);
  assert.equal(pay1.chargeAllocations[0].chargeId, 'chg-sept');
  assert.equal(pay1.chargeAllocations[0].amount, 1200);
  assert.equal(pay1.chargeAllocations[1].chargeId, 'chg-oct');
  assert.equal(pay1.chargeAllocations[1].amount, 300);
  assert.equal(pay1.unappliedAmount, 0);

  multiLease.ledgerEntries.push(pay1.transaction);

  // Historical as-of 9/30/2026 must still show Sept $1,200 completely unpaid (no future leakage)
  const asOfSept = computeLeaseChargeBalances(multiLease.ledgerEntries, '9/30/2026');
  assert.equal(asOfSept.totalOpenChargeBalance, 1200);
  assert.equal(asOfSept.openCharges[0].chargeId, 'chg-sept');
  assert.equal(asOfSept.openCharges[0].remainingBalance, 1200);

  // Historical as-of 10/31/2026 must show Sept Paid, Oct $900 remaining, Nov excluded
  const asOfOct = computeLeaseChargeBalances(multiLease.ledgerEntries, '10/31/2026');
  assert.equal(asOfOct.openCharges.length, 1);
  assert.equal(asOfOct.openCharges[0].chargeId, 'chg-oct');
  assert.equal(asOfOct.openCharges[0].remainingBalance, 900);

  // Delinquent Tenants aging as of 11/20/2026 must age Oct ($900 -> 31-60 days) and Nov ($1,200 -> 0-30 days) separately!
  const delinquent = computeDelinquentTenants(
    [multiLease],
    seed.units,
    seed.tenants,
    seed.properties,
    {
      propertyId: 'all',
      unitIds: [],
      asOfDate: '11/20/2026',
      tenantStatuses: ['Active', 'Future', 'Past'],
    }
  );
  assert.equal(delinquent.rows.length, 1);
  assert.equal(delinquent.rows[0].days0To30, 1200);
  assert.equal(delinquent.rows[0].days31To60, 900);
  assert.equal(delinquent.rows[0].total, 2100);

  // Apply explicit $200 tenant credit to November rent
  const credit1 = validateAndBuildTenantPayment([multiLease], {
    leaseId: multiLease.id,
    tenantId: 'ten-practice',
    date: '11/10/2026',
    amount: 200,
    paymentMethod: 'Check',
    entryKind: 'credit',
    memo: 'Maintenance inconvenience credit',
    chargeAllocations: [{ chargeId: 'chg-nov', amount: 200 }],
  });
  if (!credit1.ok) throw new Error(credit1.error);
  multiLease.ledgerEntries.push(credit1.transaction);

  const afterCredit = computeLeaseChargeBalances(multiLease.ledgerEntries);
  assert.equal(afterCredit.totalCredits, 200);
  assert.equal(afterCredit.openCharges.find((c) => c.chargeId === 'chg-nov')?.remainingBalance, 1000);
  assert.equal(afterCredit.netBalance, 1900);

  // Overpayment ($2,200 against $1,900 open) must pay off all charges and track $300 unapplied credit
  const overpay = validateAndBuildTenantPayment([multiLease], {
    leaseId: multiLease.id,
    tenantId: 'ten-practice',
    date: '11/15/2026',
    amount: 2200,
    paymentMethod: 'Check',
    checkNumber: '9002',
    memo: 'Payoff + prepayment',
  });
  if (!overpay.ok) throw new Error(overpay.error);
  assert.equal(overpay.unappliedAmount, 300);
  multiLease.ledgerEntries.push(overpay.transaction);

  const finalSummary = computeLeaseChargeBalances(multiLease.ledgerEntries);
  assert.equal(finalSummary.openCharges.length, 0);
  assert.equal(finalSummary.totalUnappliedAmount, 300);
  assert.equal(finalSummary.netBalance, -300);

  // Default FIFO preview returns empty allocations when no charges remain
  const emptyFifo = buildDefaultFifoChargeAllocations(multiLease.ledgerEntries, 100);
  assert.equal(emptyFifo.allocations.length, 0);
  assert.equal(emptyFifo.unappliedAmount, 100);
});

test('Phase 7 Foundation C: rejects wrong tenant, invalid charge target, over-allocation, and duplicate postings', () => {
  const seed = createSeedSnapshot();
  const lease05 = seed.leases.find((l) => l.id === 'lease-training-05')!;

  // Wrong tenant
  const wrongTenant = validateAndBuildTenantPayment(seed.leases, {
    leaseId: lease05.id,
    tenantId: 'ten-unauthorized',
    date: '11/10/2026',
    amount: 100,
    paymentMethod: 'Check',
  });
  assert.equal(wrongTenant.ok, false);

  // Invalid charge target
  const invalidCharge = validateAndBuildTenantPayment(seed.leases, {
    leaseId: lease05.id,
    date: '11/10/2026',
    amount: 100,
    paymentMethod: 'Check',
    chargeAllocations: [{ chargeId: 'chg-does-not-exist', amount: 100 }],
  });
  assert.equal(invalidCharge.ok, false);

  // Over-allocation on specific charge ($450 remaining, attempt to apply $500)
  const openChargeId = computeLeaseChargeBalances(lease05.ledgerEntries).openCharges[0].chargeId;
  const overAlloc = validateAndBuildTenantPayment(seed.leases, {
    leaseId: lease05.id,
    date: '11/10/2026',
    amount: 500,
    paymentMethod: 'Check',
    chargeAllocations: [{ chargeId: openChargeId, amount: 500 }],
  });
  assert.equal(overAlloc.ok, false);

  // Duplicate posting via idempotencyKey
  const firstPost = validateAndBuildTenantPayment(seed.leases, {
    leaseId: lease05.id,
    date: '11/10/2026',
    amount: 100,
    paymentMethod: 'Check',
    checkNumber: '8888',
    memo: 'Partial rent',
    idempotencyKey: 'dup-guard-1',
  });
  if (!firstPost.ok) throw new Error(firstPost.error);

  const mutatedLeases = seed.leases.map((l) =>
    l.id === lease05.id
      ? { ...l, ledgerEntries: [...l.ledgerEntries, firstPost.transaction] }
      : l
  );

  const dupByKey = validateAndBuildTenantPayment(mutatedLeases, {
    leaseId: lease05.id,
    date: '11/10/2026',
    amount: 100,
    paymentMethod: 'Check',
    checkNumber: '8888',
    memo: 'Partial rent',
    idempotencyKey: 'dup-guard-1',
  });
  assert.equal(dupByKey.ok, false);

  const dupByExact = validateAndBuildTenantPayment(mutatedLeases, {
    leaseId: lease05.id,
    date: '11/10/2026',
    amount: 100,
    paymentMethod: 'Check',
    checkNumber: '8888',
    memo: 'Partial rent',
    preventExactDuplicate: true,
  });
  assert.equal(dupByExact.ok, false);
});

/* ============================================================================
 * GENERAL LEDGER DOUBLE-ENTRY INVARIANT
 * ========================================================================== */

test('Phase 7 Accounting: General Ledger double-entry journal balances exactly on both Accrual and Cash bases', () => {
  const seed = createSeedSnapshot();
  const journal = buildDoubleEntryJournal({
    properties: seed.properties,
    leases: seed.leases,
    vendorBills: seed.vendorBills,
    vendors: seed.vendors,
    bankAccounts: seed.bankAccounts,
    bankTransactions: seed.bankTransactions,
    bankDeposits: seed.bankDeposits,
    includeSampleBaseline: true,
  });

  assert.ok(journal.length > 0, 'General ledger must contain journal entries');
  const issues = validateJournalEntries(journal);
  assert.deepEqual(issues, [], 'Every double-entry journal posting must balance');

  for (const basis of ['Accrual', 'Cash'] as const) {
    const filtered = journal.filter((je) => je.basis === 'Both' || je.basis === basis);
    let debits = 0;
    let credits = 0;
    for (const je of filtered) {
      for (const line of je.lines) {
        debits = Math.round((debits + line.debit) * 100) / 100;
        credits = Math.round((credits + line.credit) * 100) / 100;
      }
    }
    assert.equal(debits, credits, `${basis} basis GL total debits must equal total credits`);
  }
});
