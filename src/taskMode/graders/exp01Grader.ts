import type { SeedData, VendorBill } from '../../types/domain';
import type {
  GradingCheckResult,
  TaskActionEvidenceRecord,
  TaskArtifactRecord,
  TaskGradingResult,
} from '../../types/taskMode';
import type { ScenarioAccountingContext } from '../../utils/scenarioAccounting';
import { computeBillStatus, getBillPaidAmount, getBillRemainingBalance } from '../../utils/billPayments';
import { loadAndVerifyArtifactBytes } from '../../utils/documentBlobStore';
import {
  EXP01_INITIAL_CEDAR_BILL,
  EXP01_INVOICE_SHA256,
  EXP01_INVOICE_SIZE_BYTES,
} from '../scenarios/exp01Scenario';
import { compareCanonicalAccountingState } from '../engine/stateDelta';
import {
  matchesConnectedUnpaidBillRow,
  validateAllSelectedArtifacts,
} from '../engine/artifactValidation';
import {
  checkNoProhibitedActionEvidence,
  finalizeGradingResult,
  normalizeRef,
  round2,
  sameCalendarDate,
} from '../engine/gradingHelpers';

/**
 * Strengthened Phase 8A.1 state-based & binary-artifact grader for EXP-01.
 *
 * Key Phase 8A.1 upgrades:
 * - Replaces count-only unrelated record checks with canonical record-level state comparison
 *   (`compareCanonicalAccountingState`) so same-count modifications/replacements are rejected.
 * - Validates EVERY selected PDF artifact (never only the last selected file), rejecting
 *   cross-attempt artifacts, missing/corrupted files, and extra leaked-property PDFs.
 * - Validates Unpaid Bills PDF rows as connected records rather than scattered text fragments.
 * - Checks attempt-scoped action evidence for prohibited payments or owner sharing even if undone.
 * - Routes instructor-review requests to `instructor_review_required` (never auto-upgraded).
 *
 * Architectural honesty note:
 * Because this repository is public, client-side module separation and client-side action
 * evidence tracking are educational assessment hygiene and not tamper-proof server security.
 */

export interface Exp01GradingInput {
  attemptId?: string;
  namespace: string;
  initialState: SeedData;
  currentState: SeedData;
  initialScenarioContext?: ScenarioAccountingContext;
  currentScenarioContext?: ScenarioAccountingContext;
  submittedArtifacts: TaskArtifactRecord[];
  replyText: string;
  hintsUsed: number;
  instructorReviewRequested?: boolean;
  actionEvidence?: TaskActionEvidenceRecord[];
}

export type Exp01GradingResult = TaskGradingResult;

export async function gradeExp01Attempt(
  input: Exp01GradingInput
): Promise<Exp01GradingResult> {
  const checks: GradingCheckResult[] = [];
  const {
    attemptId = input.namespace.replace(/^task-attempt:/, ''),
    namespace,
    initialState,
    currentState,
    initialScenarioContext,
    currentScenarioContext,
    submittedArtifacts,
    replyText,
    hintsUsed,
    instructorReviewRequested = false,
    actionEvidence = [],
  } = input;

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
  let codingDetail =
    'Cannot verify property, unit, account, and amount because no new bill was recorded.';
  if (targetBill) {
    const lines = targetBill.lineItems;
    const allPropOk = lines.length > 0 && lines.every((li) => li.propertyId === 'prop-cedar-court');
    const allUnitOk = lines.length > 0 && lines.every((li) => li.unitId === 'unit-cedar-1');
    const allAcctOk = lines.length > 0 && lines.every((li) => li.accountId === 'repairs');
    const lineSum = round2(lines.reduce((s, li) => s + li.amount, 0));
    const allPositive = lines.length > 0 && lines.every((li) => li.amount > 0);
    const amountOk =
      allPositive &&
      Math.abs(lineSum - 185) < 0.005 &&
      Math.abs(targetBill.totalAmount - 185) < 0.005;

    codingPassed = allPropOk && allUnitOk && allAcctOk && amountOk;
    if (codingPassed) {
      codingDetail =
        'Coded to Cedar Court [TRAINING], Unit 1, Repairs expense account, totaling $185.00.';
    } else {
      const issues: string[] = [];
      if (!allPropOk) issues.push('property must be Cedar Court [TRAINING]');
      if (!allUnitOk) issues.push('unit must be Unit 1 (not Property level or another unit)');
      if (!allAcctOk) issues.push('expense account must be Repairs');
      if (!amountOk) {
        issues.push(`bill total ($${targetBill.totalAmount.toFixed(2)}) does not match the invoice total`);
      }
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
        mismatchReasons.push(
          `attachment "${att.fileName}" belongs to a different environment namespace`
        );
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
    attachmentDetail =
      'The recorded bill has no attached invoice file. Attach the original CC-318.pdf.';
  }
  checks.push({
    id: 'exp01.bill-invoice-attachment',
    label: 'Original invoice PDF attached with verified bytes',
    passed: attachmentPassed,
    severity: 'critical',
    detail: attachmentDetail,
  });

  // 8 & 9. Canonical record-level comparison (replaces count-only checks!)
  const delta = compareCanonicalAccountingState(
    initialState,
    currentState,
    { allowNewVendorBills: true },
    initialScenarioContext,
    currentScenarioContext
  );

  const cc201Violations = delta.violations.filter(
    (v) => v.collection === 'vendorBills' && v.recordId === EXP01_INITIAL_CEDAR_BILL.id
  );
  checks.push({
    id: 'exp01.prior-cc201-preserved',
    label: 'Existing Cedar Court unpaid bill preserved',
    passed: cc201Violations.length === 0,
    severity: 'critical',
    detail:
      cc201Violations.length === 0
        ? 'Existing unpaid bill CC-201 remains canonically identical and unpaid.'
        : cc201Violations.map((v) => v.detail).join(' '),
  });

  const sharingCollections = new Set([
    'sharedOwnerFiles',
    'batchedReports',
    'emailDrafts',
    'announcements',
  ]);
  const sharingViolations = delta.violations.filter((v) => sharingCollections.has(v.collection));
  const unrelatedViolations = delta.violations.filter(
    (v) =>
      !sharingCollections.has(v.collection) &&
      !(v.collection === 'vendorBills' && v.recordId === EXP01_INITIAL_CEDAR_BILL.id)
  );

  checks.push({
    id: 'exp01.unrelated-records-unchanged',
    label: 'Unrelated property, lease, vendor, and banking records untouched',
    passed: unrelatedViolations.length === 0,
    severity: 'critical',
    detail:
      unrelatedViolations.length === 0
        ? 'Canonical record-level comparison confirmed all unrelated records (including MC-102, properties, units, leases, vendors, and banking) are untouched.'
        : unrelatedViolations.map((v) => v.detail).join(' '),
  });

  // 10. No unauthorized sharing / owner portal delivery + prohibited action evidence
  const actionCheck = checkNoProhibitedActionEvidence(
    actionEvidence,
    ['pay-bill', 'share-owner-report', 'create-batched-report', 'save-email-draft'],
    'exp01.no-prohibited-action-evidence',
    'No prohibited payment or external sharing occurred during attempt'
  );
  const noUnauthorizedSharing = sharingViolations.length === 0 && actionCheck.passed;
  checks.push({
    id: 'exp01.no-unauthorized-sharing',
    label: 'No unauthorized sharing, payment, or external delivery',
    passed: noUnauthorizedSharing,
    severity: 'critical',
    detail: noUnauthorizedSharing
      ? 'No files were shared to the Owner Portal, batched reports, or external drafts, and no prohibited payment action occurred.'
      : [
          ...sharingViolations.map((v) => v.detail),
          !actionCheck.passed ? actionCheck.detail : null,
        ]
          .filter(Boolean)
          .join(' '),
  });

  // 11, 12, 13. Validate EVERY selected artifact (never only the last selected PDF!)
  const allArtifactsResult = await validateAllSelectedArtifacts({
    attemptId,
    namespace,
    selectedArtifacts: submittedArtifacts,
    requirePdf: true,
    forbiddenLeakTerms: ['Sample property', 'All properties', 'MC-102'],
    expectedReportTitleSubstring: 'Unpaid bills by property',
  });

  let pdfValid = false;
  let pdfScopeAndCutoffOk = false;
  let pdfBalancesOk = false;

  let pdfValidDetail =
    'No Unpaid bills by property PDF was attached to this submission. Generate the report PDF and select it before submitting.';
  let pdfScopeDetail = 'Cannot verify report scope and cutoff without valid submitted PDF(s).';
  let pdfBalancesDetail =
    'Cannot verify unpaid balances and aging buckets without valid submitted PDF(s).';

  if (submittedArtifacts.length > 0) {
    // Check if any selected artifact failed cross-attempt, binary, PDF parse, or report-type checks
    const nonLeakErrors = allArtifactsResult.errors.filter(
      (e) => !e.includes('contains unauthorized data')
    );
    const leakErrors = allArtifactsResult.errors.filter((e) =>
      e.includes('contains unauthorized data')
    );

    if (nonLeakErrors.length > 0) {
      pdfValid = false;
      pdfValidDetail = nonLeakErrors.join(' ');
    } else if (allArtifactsResult.verifiedArtifacts.length === 0) {
      pdfValid = false;
      pdfValidDetail = 'No valid Unpaid bills by property PDF was verified among selected artifacts.';
    } else {
      pdfValid = true;
      pdfValidDetail = `Verified all ${allArtifactsResult.verifiedArtifacts.length} selected PDF artifact(s) (${allArtifactsResult.verifiedArtifacts
        .map((a) => `${a.record.fileName} [${a.sha256.slice(0, 12)}]`)
        .join(', ')}).`;
    }

    // Scope & cutoff must hold across EVERY selected PDF (zero leaked/wrong-cutoff extras allowed!)
    if (allArtifactsResult.verifiedArtifacts.length > 0) {
      const scopeIssues: string[] = [...leakErrors];
      for (const art of allArtifactsResult.verifiedArtifacts) {
        const text = art.normalizedCompactText ?? '';
        if (!text.includes('Property: Cedar Court [TRAINING]')) {
          scopeIssues.push(
            `"${art.record.fileName}" property filter is not strictly set to Cedar Court [TRAINING]`
          );
        }
        if (!text.includes('As Of Date: 11/30/2026')) {
          scopeIssues.push(`"${art.record.fileName}" As Of Date cutoff is not 11/30/2026`);
        }
      }

      pdfScopeAndCutoffOk = scopeIssues.length === 0 && nonLeakErrors.length === 0;
      pdfScopeDetail = pdfScopeAndCutoffOk
        ? 'Every selected PDF is scoped strictly to Cedar Court [TRAINING] as of 11/30/2026 with zero cross-property leakage.'
        : `Report scope/cutoff issue: ${scopeIssues.join('; ')}.`;

      // Connected-row verification on the valid Cedar Court PDF(s)
      const matchingBalancedPdf = allArtifactsResult.verifiedArtifacts.find((art) => {
        const text = art.normalizedCompactText ?? '';
        const cc318RowOk = matchesConnectedUnpaidBillRow(text, {
          propertyName: 'Cedar Court [TRAINING]',
          billDate: '11/18/2026',
          vendorName: 'Sample vendor',
          refNo: 'CC-318',
          dueDate: '11/25/2026',
          total: '185.00',
          current: '0.00',
          days1To30: '185.00',
          days31To60: '0.00',
          over60: '0.00',
        });
        const cc201RowOk = matchesConnectedUnpaidBillRow(text, {
          propertyName: 'Cedar Court [TRAINING]',
          billDate: '10/10/2026',
          vendorName: 'Sample vendor',
          refNo: 'CC-201',
          dueDate: '10/20/2026',
          total: '90.00',
          current: '0.00',
          days1To30: '0.00',
          days31To60: '90.00',
          over60: '0.00',
        });
        const grandTotalOk = text.includes('Grand Total 275.00 0.00 185.00 90.00 0.00');
        return cc318RowOk && cc201RowOk && grandTotalOk;
      });

      pdfBalancesOk = Boolean(matchingBalancedPdf) && allArtifactsResult.ok;
      pdfBalancesDetail = pdfBalancesOk
        ? 'Connected-row PDF verification confirmed CC-318 ($185.00 in 1–30 Days), CC-201 ($90.00 in 31–60 Days), and Grand Total $275.00.'
        : 'PDF connected-row verification failed: ensure the submitted PDF contains intact CC-318 (11/18/2026, due 11/25/2026, $185.00 in 1–30 Days), CC-201 (10/10/2026, due 10/20/2026, $90.00 in 31–60 Days), and Grand Total $275.00 without invalid extra PDFs.';
    }
  }

  checks.push({
    id: 'exp01.report-pdf-valid',
    label: 'All selected Unpaid bills by property PDF(s) verified',
    passed: pdfValid,
    severity: 'critical',
    detail: pdfValidDetail,
  });
  checks.push({
    id: 'exp01.report-pdf-scope-and-cutoff',
    label: 'Every submitted PDF scoped strictly to Cedar Court [TRAINING] as of 11/30/2026',
    passed: pdfScopeAndCutoffOk,
    severity: 'critical',
    detail: pdfScopeDetail,
  });
  checks.push({
    id: 'exp01.report-pdf-balances-and-aging',
    label: 'PDF unpaid bills rows and aging buckets verified as connected records',
    passed: pdfBalancesOk,
    severity: 'critical',
    detail: pdfBalancesDetail,
  });

  // 14. Optional simulated reply note (never graded by keyword matching or non-empty text per Phase 8A.1 §7)
  const trimmedReply = replyText.trim();
  if (trimmedReply.length > 0) {
    checks.push({
      id: 'exp01.simulated-reply',
      label: 'Optional note to Pam recorded',
      passed: true,
      severity: 'required',
      detail: 'Optional learner note recorded locally (prose is never graded by keyword or length).',
    });
  }

  if (!hasSingleNewBill) {
    // Already recorded failed check above
  }

  return finalizeGradingResult({
    checks,
    hintsUsed,
    instructorReviewRequested,
  });
}
