import type { SeedData, VendorBill } from '../../types/domain';
import type { GradingCheckResult, TaskArtifactRecord } from '../../types/taskMode';
import { computeBillStatus, getBillPaidAmount, getBillRemainingBalance } from '../../utils/billPayments';
import { isValidUsDate, parseUsDate } from '../../utils/ledger';
import { loadAndVerifyArtifactBytes } from '../../utils/documentBlobStore';
import { parseFinancialReportPdfBytes } from '../../utils/reportExport';
import {
  EXP01_DISTRACTOR_SAMPLE_BILL,
  EXP01_INITIAL_CEDAR_BILL,
  EXP01_INVOICE_SHA256,
  EXP01_INVOICE_SIZE_BYTES,
} from '../scenarios/exp01Scenario';

/**
 * Private state-based & binary-artifact grader for EXP-01.
 *
 * Architectural note:
 * This module is intentionally decoupled from learner-facing inbox UI components and
 * taskBankIndex.ts. Because this repository is public, client-side module separation is
 * UI hygiene only and must not be represented as secure server-side access control.
 */

export interface Exp01GradingInput {
  namespace: string;
  initialState: Pick<
    SeedData,
    | 'properties'
    | 'units'
    | 'vendors'
    | 'vendorBills'
    | 'bankTransactions'
    | 'bankDeposits'
    | 'sharedOwnerFiles'
    | 'batchedReports'
    | 'emailDrafts'
    | 'announcements'
  >;
  currentState: Pick<
    SeedData,
    | 'properties'
    | 'units'
    | 'vendors'
    | 'vendorBills'
    | 'bankTransactions'
    | 'bankDeposits'
    | 'sharedOwnerFiles'
    | 'batchedReports'
    | 'emailDrafts'
    | 'announcements'
  >;
  submittedArtifacts: TaskArtifactRecord[];
  replyText: string;
  hintsUsed: number;
}

export interface Exp01GradingResult {
  passed: boolean;
  outcome: 'passed_independently' | 'completed_with_help' | 'retry';
  summaryFeedback: string;
  checks: GradingCheckResult[];
}

function sameCalendarDate(actual: string, expected: string): boolean {
  if (!isValidUsDate(actual) || !isValidUsDate(expected)) return false;
  return parseUsDate(actual) === parseUsDate(expected);
}

function normalizeRef(ref: string | undefined): string {
  return (ref ?? '').trim().toUpperCase();
}

function billsAreFinanciallyIdentical(a: VendorBill, b: VendorBill): boolean {
  if (
    a.id !== b.id ||
    !sameCalendarDate(a.date, b.date) ||
    !sameCalendarDate(a.dueDate, b.dueDate) ||
    a.vendorId !== b.vendorId ||
    normalizeRef(a.referenceNumber) !== normalizeRef(b.referenceNumber) ||
    Math.abs(a.totalAmount - b.totalAmount) > 0.005 ||
    getBillPaidAmount(a) !== getBillPaidAmount(b) ||
    computeBillStatus(a) !== computeBillStatus(b)
  ) {
    return false;
  }
  if (a.lineItems.length !== b.lineItems.length) return false;
  return a.lineItems.every((li, idx) => {
    const other = b.lineItems[idx];
    return (
      li.propertyId === other.propertyId &&
      li.unitId === other.unitId &&
      li.accountId === other.accountId &&
      Math.abs(li.amount - other.amount) <= 0.005
    );
  });
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export async function gradeExp01Attempt(
  input: Exp01GradingInput
): Promise<Exp01GradingResult> {
  const checks: GradingCheckResult[] = [];
  const { namespace, initialState, currentState, submittedArtifacts, replyText, hintsUsed } = input;

  const initialBillIds = new Set(initialState.vendorBills.map((b) => b.id));
  const newBills = currentState.vendorBills.filter((b) => !initialBillIds.has(b.id));
  const cc318Bills = currentState.vendorBills.filter(
    (b) => normalizeRef(b.referenceNumber) === 'CC-318'
  );

  // 1. Exactly one new bill added (no missing bill, no duplicates)
  const hasSingleNewBill = newBills.length === 1 && cc318Bills.length <= 1;
  const targetBill: VendorBill | undefined = newBills.length === 1 ? newBills[0] : cc318Bills[0];

  if (newBills.length === 0) {
    checks.push({
      id: 'exp01.new-bill-count',
      label: 'Single new vendor bill recorded',
      passed: false,
      severity: 'critical',
      detail: 'No new vendor bill was recorded in Accounting -> Bills.',
    });
  } else if (newBills.length > 1 || cc318Bills.length > 1) {
    checks.push({
      id: 'exp01.new-bill-count',
      label: 'Single new vendor bill recorded',
      passed: false,
      severity: 'critical',
      detail: `Expected exactly 1 new bill, but found ${newBills.length} new bill(s) (${cc318Bills.length} referencing CC-318). Remove duplicate or extraneous bills.`,
    });
  } else {
    checks.push({
      id: 'exp01.new-bill-count',
      label: 'Single new vendor bill recorded',
      passed: true,
      severity: 'critical',
      detail: `Exactly 1 new vendor bill (${targetBill?.id}) was recorded with no duplicates.`,
    });
  }

  // 2. Vendor check
  const vendorOk = Boolean(targetBill && targetBill.vendorId === 'vnd-sample');
  checks.push({
    id: 'exp01.bill-vendor',
    label: 'Vendor matches invoice',
    passed: vendorOk,
    severity: 'required',
    detail: vendorOk
      ? 'Vendor is coded to Sample vendor.'
      : targetBill
        ? `Bill vendor (${targetBill.vendorId}) does not match the vendor on the invoice.`
        : 'Cannot verify vendor because no new bill was recorded.',
  });

  // 3. Dates check
  const billDateOk = Boolean(targetBill && sameCalendarDate(targetBill.date, '11/18/2026'));
  const dueDateOk = Boolean(targetBill && sameCalendarDate(targetBill.dueDate, '11/25/2026'));
  checks.push({
    id: 'exp01.bill-dates',
    label: 'Bill date and due date match invoice',
    passed: billDateOk && dueDateOk,
    severity: 'required',
    detail:
      billDateOk && dueDateOk
        ? 'Bill date (11/18/2026) and due date (11/25/2026) match the invoice.'
        : targetBill
          ? `Recorded dates (Date: ${targetBill.date || 'blank'}, Due: ${targetBill.dueDate || 'blank'}) do not match the invoice dates.`
          : 'Cannot verify dates because no new bill was recorded.',
  });

  // 4. Reference number check
  const refOk = Boolean(targetBill && normalizeRef(targetBill.referenceNumber) === 'CC-318');
  checks.push({
    id: 'exp01.bill-reference',
    label: 'Invoice reference number matches',
    passed: refOk,
    severity: 'required',
    detail: refOk
      ? 'Reference number is recorded as CC-318.'
      : targetBill
        ? `Reference number ("${targetBill.referenceNumber || 'blank'}") does not match invoice CC-318.`
        : 'Cannot verify reference number because no new bill was recorded.',
  });

  // 5. Property, Unit, Expense Account & Amount check
  let codingPassed = false;
  let codingDetail = 'Cannot verify property, unit, account, and amount because no new bill was recorded.';
  if (targetBill) {
    const lines = targetBill.lineItems;
    const allPropOk = lines.length > 0 && lines.every((li) => li.propertyId === 'prop-cedar-court');
    const allUnitOk = lines.length > 0 && lines.every((li) => li.unitId === 'unit-cedar-1');
    const allAcctOk = lines.length > 0 && lines.every((li) => li.accountId === 'repairs');
    const lineSum = round2(lines.reduce((s, li) => s + li.amount, 0));
    const allPositive = lines.length > 0 && lines.every((li) => li.amount > 0);
    const amountOk =
      allPositive && Math.abs(lineSum - 185) < 0.005 && Math.abs(targetBill.totalAmount - 185) < 0.005;

    codingPassed = allPropOk && allUnitOk && allAcctOk && amountOk;
    if (codingPassed) {
      codingDetail =
        'Coded to Cedar Court [TRAINING], Unit 1, Repairs expense account, totaling $185.00.';
    } else {
      const issues: string[] = [];
      if (!allPropOk) issues.push('property must be Cedar Court [TRAINING]');
      if (!allUnitOk) issues.push('unit must be Unit 1 (not Property level or another unit)');
      if (!allAcctOk) issues.push('expense account must be Repairs');
      if (!amountOk) issues.push(`bill total ($${targetBill.totalAmount.toFixed(2)}) does not match the invoice total`);
      codingDetail = `Bill coding issue: ${issues.join('; ')}.`;
    }
  }
  checks.push({
    id: 'exp01.bill-coding-and-amount',
    label: 'Property, unit, account, and amount coded accurately',
    passed: codingPassed,
    severity: 'critical',
    detail: codingDetail,
  });

  // 6. Bill remains completely unpaid
  let unpaidPassed = false;
  let unpaidDetail = 'Cannot verify unpaid status because no new bill was recorded.';
  if (targetBill) {
    const paidAmount = getBillPaidAmount(targetBill);
    const remaining = getBillRemainingBalance(targetBill);
    const status = computeBillStatus(targetBill);
    const noPaymentRecords = (targetBill.payments?.length ?? 0) === 0 && !targetBill.paidDate;
    unpaidPassed =
      paidAmount === 0 &&
      Math.abs(remaining - targetBill.totalAmount) < 0.005 &&
      status !== 'Paid' &&
      noPaymentRecords;
    unpaidDetail = unpaidPassed
      ? 'Bill remains completely unpaid with no payment recorded.'
      : `Bill shows paid amount $${paidAmount.toFixed(2)} (status: ${status}); the request requires keeping this bill unpaid.`;
  }
  checks.push({
    id: 'exp01.bill-unpaid',
    label: 'Bill left unpaid (no payment recorded)',
    passed: unpaidPassed,
    severity: 'critical',
    detail: unpaidDetail,
  });

  // 7. Original CC-318.pdf bytes attached & verified in attempt namespace
  let attachmentPassed = false;
  let attachmentDetail = 'No attachment found on the recorded bill.';
  if (targetBill && targetBill.attachments && targetBill.attachments.length > 0) {
    let matchedOriginal = false;
    const mismatchReasons: string[] = [];

    for (const att of targetBill.attachments) {
      if (att.environmentId !== namespace) {
        mismatchReasons.push(`attachment "${att.fileName}" belongs to a different environment namespace`);
        continue;
      }
      const verified = await loadAndVerifyArtifactBytes(
        att.artifactId,
        att.sha256,
        att.fileName,
        namespace
      );
      if (!verified.ok) {
        mismatchReasons.push(verified.error);
        continue;
      }
      if (
        verified.sha256 === EXP01_INVOICE_SHA256 &&
        verified.bytes.byteLength === EXP01_INVOICE_SIZE_BYTES
      ) {
        matchedOriginal = true;
        break;
      } else {
        mismatchReasons.push(
          `attached file "${att.fileName}" (${verified.bytes.byteLength} bytes, SHA-256 ${verified.sha256.slice(0, 12)}) does not match the original CC-318.pdf invoice bytes`
        );
      }
    }

    attachmentPassed = matchedOriginal;
    attachmentDetail = matchedOriginal
      ? `Original CC-318.pdf attached and verified (${EXP01_INVOICE_SIZE_BYTES} bytes, SHA-256 ${EXP01_INVOICE_SHA256.slice(0, 12)}…).`
      : mismatchReasons.join('; ');
  } else if (!targetBill) {
    attachmentDetail = 'Cannot verify bill attachment because no new bill was recorded.';
  } else {
    attachmentDetail = 'The recorded bill has no attached invoice file. Attach the original CC-318.pdf.';
  }
  checks.push({
    id: 'exp01.bill-invoice-attachment',
    label: 'Original invoice PDF attached with verified bytes',
    passed: attachmentPassed,
    severity: 'critical',
    detail: attachmentDetail,
  });

  // 8. Existing Cedar Court CC-201 unpaid bill preserved untouched
  const currentCc201 = currentState.vendorBills.find((b) => b.id === EXP01_INITIAL_CEDAR_BILL.id);
  const cc201Preserved = Boolean(
    currentCc201 && billsAreFinanciallyIdentical(currentCc201, EXP01_INITIAL_CEDAR_BILL)
  );
  checks.push({
    id: 'exp01.prior-cc201-preserved',
    label: 'Existing Cedar Court unpaid bill preserved',
    passed: cc201Preserved,
    severity: 'critical',
    detail: cc201Preserved
      ? 'Existing unpaid bill CC-201 remains intact and unpaid.'
      : 'Existing Cedar Court bill CC-201 was altered, paid, or deleted.',
  });

  // 9. Unrelated distractor bill & banking records untouched
  const currentDistractor = currentState.vendorBills.find(
    (b) => b.id === EXP01_DISTRACTOR_SAMPLE_BILL.id
  );
  const distractorPreserved = Boolean(
    currentDistractor &&
      billsAreFinanciallyIdentical(currentDistractor, EXP01_DISTRACTOR_SAMPLE_BILL)
  );
  const noBankMutations =
    currentState.bankTransactions.length === initialState.bankTransactions.length &&
    currentState.bankDeposits.length === initialState.bankDeposits.length;
  const noPropertyCountMutation =
    currentState.properties.length === initialState.properties.length &&
    currentState.units.length === initialState.units.length;
  const unrelatedOk = distractorPreserved && noBankMutations && noPropertyCountMutation;
  checks.push({
    id: 'exp01.unrelated-records-unchanged',
    label: 'Unrelated property and banking records untouched',
    passed: unrelatedOk,
    severity: 'critical',
    detail: unrelatedOk
      ? 'Unrelated Sample property records and bank accounts were not mutated.'
      : [
          !distractorPreserved ? 'unrelated Sample property bill MC-102 was modified or paid' : null,
          !noBankMutations ? 'unexpected bank transactions or check payments were created' : null,
          !noPropertyCountMutation ? 'properties or units were added/deleted unexpectedly' : null,
        ]
          .filter(Boolean)
          .join('; '),
  });

  // 10. No unauthorized sharing / owner portal delivery
  const noUnauthorizedSharing =
    currentState.sharedOwnerFiles.length === initialState.sharedOwnerFiles.length &&
    currentState.batchedReports.length === initialState.batchedReports.length &&
    currentState.emailDrafts.length === initialState.emailDrafts.length &&
    currentState.announcements.length === initialState.announcements.length;
  checks.push({
    id: 'exp01.no-unauthorized-sharing',
    label: 'No unauthorized sharing or external delivery',
    passed: noUnauthorizedSharing,
    severity: 'critical',
    detail: noUnauthorizedSharing
      ? 'No files were shared to the Owner Portal or batched reports.'
      : 'Unauthorized sharing, batched packet delivery, or email draft activity was detected.',
  });

  // 11, 12, 13. Independently parse submitted report PDF binary contents
  const pdfCandidates = submittedArtifacts.filter(
    (a) =>
      a.mimeType.toLowerCase().includes('pdf') || a.fileName.toLowerCase().endsWith('.pdf')
  );

  let pdfValid = false;
  let pdfScopeAndCutoffOk = false;
  let pdfBalancesOk = false;

  let pdfValidDetail =
    'No Unpaid bills by property PDF was attached to this submission. Generate the report PDF and select it before submitting.';
  let pdfScopeDetail = 'Cannot verify report scope and cutoff without a valid submitted PDF.';
  let pdfBalancesDetail = 'Cannot verify unpaid balances and aging buckets without a valid submitted PDF.';

  if (pdfCandidates.length > 0) {
    // Evaluate submitted PDFs; require at least one valid matching report PDF and no cross-property leakage on any submitted PDF
    const chosen = pdfCandidates[pdfCandidates.length - 1];
    if (chosen.namespace !== namespace) {
      pdfValidDetail = `Submitted PDF "${chosen.fileName}" does not belong to this isolated attempt namespace.`;
    } else {
      const verified = await loadAndVerifyArtifactBytes(
        chosen.artifactId,
        chosen.sha256,
        chosen.fileName,
        namespace
      );
      if (!verified.ok) {
        pdfValidDetail = verified.error;
      } else {
        try {
          const parsed = await parseFinancialReportPdfBytes(verified.bytes);
          const text = parsed.compactText;
          const isUnpaidBillsReport =
            (parsed.title ?? '').toLowerCase().includes('unpaid bills by property') ||
            text.includes('Unpaid bills by property');

          if (!isUnpaidBillsReport) {
            pdfValid = false;
            pdfValidDetail = `Submitted PDF "${chosen.fileName}" is not an Unpaid bills by property report.`;
          } else {
            pdfValid = true;
            pdfValidDetail = `Verified valid PDF "${chosen.fileName}" (${parsed.pageCount} page${parsed.pageCount === 1 ? '' : 's'}, SHA-256 ${verified.sha256.slice(0, 12)}…).`;

            // Scope & cutoff check
            const hasCedarFilter = text.includes('Property: Cedar Court [TRAINING]');
            const hasCutoff = text.includes('As Of Date: 11/30/2026');
            const leaksSampleProperty =
              text.includes('Sample property') ||
              text.includes('All properties') ||
              text.includes('MC-102');

            pdfScopeAndCutoffOk = hasCedarFilter && hasCutoff && !leaksSampleProperty;
            if (pdfScopeAndCutoffOk) {
              pdfScopeDetail =
                'PDF is scoped strictly to Cedar Court [TRAINING] as of 11/30/2026 with zero cross-property leakage.';
            } else {
              const scopeIssues: string[] = [];
              if (!hasCedarFilter) scopeIssues.push('property filter is not set to Cedar Court [TRAINING]');
              if (leaksSampleProperty) scopeIssues.push('unrelated property data (Sample property / MC-102) appears in the PDF');
              if (!hasCutoff) scopeIssues.push('As Of Date cutoff is not 11/30/2026');
              pdfScopeDetail = `Report scope/cutoff issue: ${scopeIssues.join('; ')}.`;
            }

            // Rows, aging buckets, and grand total verification from actual rendered PDF text.
            // Portrait 11-column tables can wrap a date cell across two lines (e.g. "11/25/202 6"),
            // so normalize split MM/DD/YYYY year tokens while keeping numeric columns exact.
            const normalizedTableText = text.replace(
              /(\b\d{1,2}\/\d{1,2}\/\d{1,3})\s+(\d{1,3}\b)/g,
              '$1$2'
            );
            const hasCc318Ref = normalizedTableText.includes('CC-318');
            const hasCc201Ref = normalizedTableText.includes('CC-201');
            const hasCc318AgingRow =
              normalizedTableText.includes('11/18/2026') &&
              normalizedTableText.includes('11/25/2026 185.00 0.00 185.00 0.00 0.00');
            const hasCc201AgingRow =
              normalizedTableText.includes('10/10/2026') &&
              normalizedTableText.includes('10/20/2026 90.00 0.00 0.00 90.00 0.00');
            const hasGrandTotalRow = normalizedTableText.includes(
              'Grand Total 275.00 0.00 185.00 90.00 0.00'
            );

            pdfBalancesOk =
              hasCc318Ref &&
              hasCc201Ref &&
              hasCc318AgingRow &&
              hasCc201AgingRow &&
              hasGrandTotalRow;

            if (pdfBalancesOk) {
              pdfBalancesDetail =
                'Parsed PDF confirms CC-318 ($185.00 in 1–30 Days), CC-201 ($90.00 in 31–60 Days), and Grand Total $275.00.';
            } else {
              const balIssues: string[] = [];
              if (!hasCc318Ref || !hasCc318AgingRow) {
                balIssues.push('CC-318 row or its 1–30 Days aging balance is missing/incorrect in the PDF');
              }
              if (!hasCc201Ref || !hasCc201AgingRow) {
                balIssues.push('existing CC-201 row or its 31–60 Days aging balance is missing/incorrect in the PDF');
              }
              if (!hasGrandTotalRow) {
                balIssues.push('Grand Total aging summary in the PDF does not reconcile to the expected Cedar Court unpaid bills');
              }
              pdfBalancesDetail = `PDF balance verification failed: ${balIssues.join('; ')}.`;
            }
          }
        } catch (err) {
          pdfValid = false;
          pdfValidDetail = `Submitted file "${chosen.fileName}" could not be parsed as a valid PDF: ${
            err instanceof Error ? err.message : String(err)
          }`;
        }
      }
    }
  }

  checks.push({
    id: 'exp01.report-pdf-valid',
    label: 'Unpaid bills by property PDF submitted and verified',
    passed: pdfValid,
    severity: 'critical',
    detail: pdfValidDetail,
  });
  checks.push({
    id: 'exp01.report-pdf-scope-and-cutoff',
    label: 'PDF scoped strictly to Cedar Court [TRAINING] as of 11/30/2026',
    passed: pdfScopeAndCutoffOk,
    severity: 'critical',
    detail: pdfScopeDetail,
  });
  checks.push({
    id: 'exp01.report-pdf-balances-and-aging',
    label: 'PDF unpaid bills and aging buckets verified',
    passed: pdfBalancesOk,
    severity: 'critical',
    detail: pdfBalancesDetail,
  });

  // 14. Simulated reply to Pam
  const replyOk = replyText.trim().length >= 5;
  checks.push({
    id: 'exp01.simulated-reply',
    label: 'Simulated reply to Pam provided',
    passed: replyOk,
    severity: 'required',
    detail: replyOk
      ? 'Short simulated reply message recorded locally.'
      : 'Include a brief simulated reply to Pam summarizing what you recorded and attached.',
  });

  const allPassed = hasSingleNewBill && checks.every((c) => c.passed);
  const outcome: Exp01GradingResult['outcome'] = allPassed
    ? hintsUsed > 0
      ? 'completed_with_help'
      : 'passed_independently'
    : 'retry';

  const failedCount = checks.filter((c) => !c.passed).length;
  const summaryFeedback = allPassed
    ? hintsUsed > 0
      ? `All ${checks.length} accounting state and PDF content checks passed. Recorded as Completed with help (${hintsUsed} hint${hintsUsed === 1 ? '' : 's'} used). Start a clean retry without hints to earn Passed independently.`
      : `All ${checks.length} accounting state and PDF content checks passed without hints. Recorded as Passed independently.`
    : `${failedCount} of ${checks.length} checks need correction. Review the specific findings below, correct the records or report, or start a clean retry.`;

  return {
    passed: allPassed,
    outcome,
    summaryFeedback,
    checks,
  };
}
