import type {
  ExecutableTaskRegistration,
  GradingCheckResult,
} from '../../types/taskMode';
import type { VendorBill } from '../../types/domain';
import { getSourceArtifactsForTask, getSourceArtifactById } from '../sourceArtifactManifest';
import { compareCanonicalAccountingState } from '../engine/stateDelta';
import {
  approxEqual,
  checkNoProhibitedActionEvidence,
  finalizeGradingResult,
  normalizeRef,
  parseStructuredNumber,
  parseStructuredString,
  round2,
  sameCalendarDate,
} from '../engine/gradingHelpers';
import {
  buildCleanTaskScenario,
  isRepairsAccount,
  verifyBillMatchesSourceArtifact,
} from './scenarioHelpers';
import { computeBillStatus, getBillPaidAmount, getBillRemainingBalance } from '../../utils/billPayments';
import { computeUnpaidBillsAsOf } from '../../utils/trainingAccounting';

const BASELINE_MC102_BILL: VendorBill = {
  id: 'bill-exp-mc102',
  date: '11/12/2026',
  dueDate: '11/22/2026',
  vendorId: 'vnd-sample',
  referenceNumber: 'MC-102',
  memo: 'Sample property minor door latch repair',
  applyMarkups: false,
  status: 'Overdue',
  hasAlert: false,
  lineItems: [
    {
      id: 'li-exp-mc102-1',
      propertyId: 'prop-sample',
      unitId: 'property-level',
      accountId: 'repairs',
      description: 'Minor door latch repair',
      amount: 75,
    },
  ],
  totalAmount: 75,
};

const BASELINE_MC101_UNATTACHED: VendorBill = {
  id: 'bill-exp08-mc101',
  date: '11/06/2026',
  dueDate: '11/16/2026',
  vendorId: 'vnd-sample',
  referenceNumber: 'MC-101',
  memo: 'Common utility closet valve & seal maintenance',
  applyMarkups: false,
  status: 'Partially paid',
  hasAlert: false,
  lineItems: [
    {
      id: 'li-exp08-mc101-1',
      propertyId: 'prop-sample',
      unitId: 'property-level',
      accountId: 'repairs',
      description: 'Common utility closet valve & seal maintenance',
      amount: 150,
    },
  ],
  totalAmount: 150,
  payments: [
    {
      id: 'bpay-exp08-mc101-1',
      billId: 'bill-exp08-mc101',
      date: '11/12/2026',
      amount: 50,
      bankAccountId: 'acct-rent',
      checkNumber: '9001',
      bankTransactionId: 'btx-exp08-9001',
      memo: 'Partial payment MC-101',
      allocations: [
        {
          lineItemId: 'li-exp08-mc101-1',
          propertyId: 'prop-sample',
          unitId: 'property-level',
          accountId: 'repairs',
          amount: 50,
        },
      ],
    },
  ],
  attachments: [],
};

function isUnpaidBill(bill: VendorBill): boolean {
  return (
    getBillPaidAmount(bill) === 0 &&
    approxEqual(getBillRemainingBalance(bill), bill.totalAmount) &&
    computeBillStatus(bill) !== 'Paid' &&
    (bill.payments?.length ?? 0) === 0 &&
    !bill.paidDate
  );
}

export const EXPENSE_TASK_REGISTRATIONS: ExecutableTaskRegistration[] = [
  // ─────────────────────────────────────────────────────────────────────────────
  // EXP-02 — Property-level roof repair (MC-320, Sample vendor, 11/08, due 11/22, $460)
  // ─────────────────────────────────────────────────────────────────────────────
  {
    taskId: 'EXP-02',
    version: '1.0.0',
    scenarioId: 'exp-02-property-level-roof-repair',
    scenarioVersion: '1.0.0',
    controlledClock: '11/30/2026',
    deliverableKind: 'bill',
    requiresPdfDeliverable: false,
    supportsInstructorReview: true,
    entryRoute: '/accounting/bills/unpaid',
    sourceArtifacts: getSourceArtifactsForTask('EXP-02'),
    structuredFields: [],
    allowedActions: [
      'Record one unpaid Property Level Repairs bill MC-320 ($460.00) for Sample property dated 11/08/2026 due 11/22/2026 with MC-320.pdf attached.',
    ],
    forbiddenEffects: ['No unit allocation.', 'No payment.', 'No unrelated changes.'],
    privateAcceptanceSummary: [
      'One new unpaid bill MC-320 for Sample vendor, Sample property, unitId=property-level, accountId=repairs, $460.00, dated 11/08/2026 due 11/22/2026, MC-320.pdf attached.',
    ],
    buildScenario: () =>
      buildCleanTaskScenario({
        scenarioId: 'exp-02-property-level-roof-repair',
        label: 'EXP-02 — Property-Level Roof Repair (MC-320)',
        vendorBills: [BASELINE_MC102_BILL],
        sourceArtifacts: getSourceArtifactsForTask('EXP-02'),
      }),
    grade: async (input) => {
      const checks: GradingCheckResult[] = [];
      const initIds = new Set(input.initialState.vendorBills.map((b) => b.id));
      const newBills = input.currentState.vendorBills.filter((b) => !initIds.has(b.id));
      const bill = newBills.length === 1 ? newBills[0] : undefined;

      checks.push({
        id: 'exp02.single-bill',
        label: 'Exactly one new vendor bill recorded',
        passed: newBills.length === 1,
        severity: 'critical',
        detail:
          newBills.length === 1
            ? `Recorded 1 new vendor bill (${bill!.id}).`
            : `Expected 1 new bill; found ${newBills.length}.`,
      });

      const headerOk = Boolean(
        bill &&
          bill.vendorId === 'vnd-sample' &&
          normalizeRef(bill.referenceNumber) === 'MC-320' &&
          sameCalendarDate(bill.date, '11/08/2026') &&
          sameCalendarDate(bill.dueDate, '11/22/2026')
      );
      checks.push({
        id: 'exp02.vendor-ref-dates',
        label: 'Vendor (Sample vendor), Ref (MC-320), Date (11/08/2026), Due (11/22/2026)',
        passed: headerOk,
        severity: 'critical',
        detail: headerOk
          ? 'Vendor, reference MC-320, bill date 11/08/2026, and due date 11/22/2026 verified.'
          : 'Check vendor (Sample vendor), ref MC-320, bill date 11/08/2026, and due date 11/22/2026.',
      });

      const codingOk = Boolean(
        bill &&
          bill.lineItems.length > 0 &&
          bill.lineItems.every(
            (li) =>
              li.propertyId === 'prop-sample' &&
              li.unitId === 'property-level' &&
              isRepairsAccount(li.accountId) &&
              li.amount > 0
          ) &&
          approxEqual(
            round2(bill.lineItems.reduce((s, li) => s + li.amount, 0)),
            460
          ) &&
          approxEqual(bill.totalAmount, 460)
      );
      checks.push({
        id: 'exp02.property-level-coding',
        label: 'Coded to Sample property, Property Level (no unit), Repairs, $460.00',
        passed: codingOk,
        severity: 'critical',
        detail: codingOk
          ? 'Bill is coded to Sample property / Property Level / Repairs for $460.00.'
          : 'Ensure Sample property, Property Level (no unit allocation), Repairs account, and $460.00 total.',
      });

      checks.push({
        id: 'exp02.unpaid',
        label: 'Bill remains unpaid',
        passed: Boolean(bill && isUnpaidBill(bill)),
        severity: 'critical',
        detail:
          bill && isUnpaidBill(bill)
            ? 'Bill MC-320 remains unpaid.'
            : 'Leave MC-320 unpaid (do not record a payment).',
      });

      const doc = getSourceArtifactById('src-exp02-mc320')!;
      checks.push(
        await verifyBillMatchesSourceArtifact({
          bill,
          expectedDoc: doc,
          namespace: input.namespace,
          checkId: 'exp02.invoice-attached',
          label: 'Original training invoice MC-320.pdf attached with verified SHA-256',
        })
      );

      const delta = compareCanonicalAccountingState(
        input.initialState,
        input.currentState,
        { allowNewVendorBills: true },
        input.initialScenarioContext,
        input.currentScenarioContext
      );
      checks.push({
        id: 'exp02.state-delta',
        label: 'Existing bills and unrelated records untouched',
        passed: delta.ok,
        severity: 'critical',
        detail: delta.summary,
      });

      checks.push(
        checkNoProhibitedActionEvidence(
          input.actionEvidence,
          ['pay-bill', 'share-owner-report'],
          'exp02.no-payment-action',
          'No prohibited bill payment action occurred'
        )
      );

      return finalizeGradingResult({
        checks,
        hintsUsed: input.hintsUsed,
        instructorReviewRequested: input.instructorReviewRequested,
      });
    },
  },

  // ─────────────────────────────────────────────────────────────────────────────
  // EXP-03 — Separate two property invoices (MC-321 $85 Sample; CC-322 $120 Cedar Court; both 11/09 due 11/23)
  // ─────────────────────────────────────────────────────────────────────────────
  {
    taskId: 'EXP-03',
    version: '1.0.0',
    scenarioId: 'exp-03-separate-two-property-invoices',
    scenarioVersion: '1.0.0',
    controlledClock: '11/30/2026',
    deliverableKind: 'bill',
    requiresPdfDeliverable: false,
    supportsInstructorReview: true,
    entryRoute: '/accounting/bills/unpaid',
    sourceArtifacts: getSourceArtifactsForTask('EXP-03'),
    structuredFields: [],
    allowedActions: [
      'Record TWO separate unpaid Property Level Repairs bills dated 11/09/2026 due 11/23/2026: MC-321 ($85 Sample property, MC-321.pdf) and CC-322 ($120 Cedar Court, CC-322.pdf).',
    ],
    forbiddenEffects: ['No combined bill.', 'No crossed attachments or crossed properties.', 'No payment.'],
    privateAcceptanceSummary: [
      '2 distinct unpaid bills: MC-321 ($85 prop-sample, MC-321.pdf) and CC-322 ($120 prop-cedar-court, CC-322.pdf), both Property Level Repairs dated 11/09/2026 due 11/23/2026.',
    ],
    buildScenario: () =>
      buildCleanTaskScenario({
        scenarioId: 'exp-03-separate-two-property-invoices',
        label: 'EXP-03 — Separate Two Property Invoices (MC-321 & CC-322)',
        vendorBills: [],
        sourceArtifacts: getSourceArtifactsForTask('EXP-03'),
      }),
    grade: async (input) => {
      const checks: GradingCheckResult[] = [];
      const initIds = new Set(input.initialState.vendorBills.map((b) => b.id));
      const newBills = input.currentState.vendorBills.filter((b) => !initIds.has(b.id));

      checks.push({
        id: 'exp03.two-separate-bills',
        label: 'Exactly two separate vendor bills recorded',
        passed: newBills.length === 2,
        severity: 'critical',
        detail:
          newBills.length === 2
            ? 'Recorded 2 distinct vendor bills.'
            : `Expected 2 separate bills (MC-321 and CC-322); found ${newBills.length}.`,
      });

      const mc321 = newBills.find((b) => normalizeRef(b.referenceNumber) === 'MC-321');
      const cc322 = newBills.find((b) => normalizeRef(b.referenceNumber) === 'CC-322');

      const mc321Ok = Boolean(
        mc321 &&
          mc321.vendorId === 'vnd-sample' &&
          sameCalendarDate(mc321.date, '11/09/2026') &&
          sameCalendarDate(mc321.dueDate, '11/23/2026') &&
          approxEqual(mc321.totalAmount, 85) &&
          mc321.lineItems.length > 0 &&
          mc321.lineItems.every(
            (li) =>
              li.propertyId === 'prop-sample' &&
              li.unitId === 'property-level' &&
              isRepairsAccount(li.accountId)
          ) &&
          isUnpaidBill(mc321)
      );
      checks.push({
        id: 'exp03.mc321-coding',
        label: 'MC-321 coded to Sample property (Property Level, Repairs, $85.00, 11/09–11/23, unpaid)',
        passed: mc321Ok,
        severity: 'critical',
        detail: mc321Ok
          ? 'Bill MC-321 ($85.00, Sample property, Property Level Repairs, unpaid) verified.'
          : 'Check MC-321 vendor, dates (11/09/2026 due 11/23/2026), Sample property, Property Level, Repairs, $85.00, and unpaid status.',
      });

      const cc322Ok = Boolean(
        cc322 &&
          cc322.vendorId === 'vnd-sample' &&
          sameCalendarDate(cc322.date, '11/09/2026') &&
          sameCalendarDate(cc322.dueDate, '11/23/2026') &&
          approxEqual(cc322.totalAmount, 120) &&
          cc322.lineItems.length > 0 &&
          cc322.lineItems.every(
            (li) =>
              li.propertyId === 'prop-cedar-court' &&
              li.unitId === 'property-level' &&
              isRepairsAccount(li.accountId)
          ) &&
          isUnpaidBill(cc322)
      );
      checks.push({
        id: 'exp03.cc322-coding',
        label: 'CC-322 coded to Cedar Court [TRAINING] (Property Level, Repairs, $120.00, 11/09–11/23, unpaid)',
        passed: cc322Ok,
        severity: 'critical',
        detail: cc322Ok
          ? 'Bill CC-322 ($120.00, Cedar Court, Property Level Repairs, unpaid) verified.'
          : 'Check CC-322 vendor, dates (11/09/2026 due 11/23/2026), Cedar Court [TRAINING], Property Level, Repairs, $120.00, and unpaid status.',
      });

      const docMc321 = getSourceArtifactById('src-exp03-mc321')!;
      const docCc322 = getSourceArtifactById('src-exp03-cc322')!;
      checks.push(
        await verifyBillMatchesSourceArtifact({
          bill: mc321,
          expectedDoc: docMc321,
          namespace: input.namespace,
          checkId: 'exp03.mc321-attachment',
          label: 'MC-321.pdf attached to MC-321 (no crossed attachment)',
        })
      );
      checks.push(
        await verifyBillMatchesSourceArtifact({
          bill: cc322,
          expectedDoc: docCc322,
          namespace: input.namespace,
          checkId: 'exp03.cc322-attachment',
          label: 'CC-322.pdf attached to CC-322 (no crossed attachment)',
        })
      );

      // Ensure neither bill has the other invoice attached
      const noCrossAttachment = Boolean(
        mc321 &&
          cc322 &&
          !(mc321.attachments ?? []).some((a) => a.sha256 === docCc322.sha256) &&
          !(cc322.attachments ?? []).some((a) => a.sha256 === docMc321.sha256)
      );
      checks.push({
        id: 'exp03.no-crossed-attachments',
        label: 'No crossed property invoice attachments',
        passed: noCrossAttachment,
        severity: 'critical',
        detail: noCrossAttachment
          ? 'Each bill contains only its own property invoice.'
          : 'Detected crossed invoice attachment between MC-321 and CC-322.',
      });

      const delta = compareCanonicalAccountingState(
        input.initialState,
        input.currentState,
        { allowNewVendorBills: true },
        input.initialScenarioContext,
        input.currentScenarioContext
      );
      checks.push({
        id: 'exp03.state-delta',
        label: 'No unrelated records or payments modified',
        passed: delta.ok,
        severity: 'critical',
        detail: delta.summary,
      });

      checks.push(
        checkNoProhibitedActionEvidence(
          input.actionEvidence,
          ['pay-bill', 'share-owner-report'],
          'exp03.no-payment-action',
          'No prohibited bill payment occurred'
        )
      );

      return finalizeGradingResult({
        checks,
        hintsUsed: input.hintsUsed,
        instructorReviewRequested: input.instructorReviewRequested,
      });
    },
  },

  // ─────────────────────────────────────────────────────────────────────────────
  // EXP-04 — Split one invoice between units (MC-323 $300, 11/10 due 11/24: Unit A $180, Unit B $120)
  // ─────────────────────────────────────────────────────────────────────────────
  {
    taskId: 'EXP-04',
    version: '1.0.0',
    scenarioId: 'exp-04-split-invoice-between-units',
    scenarioVersion: '1.0.0',
    controlledClock: '11/30/2026',
    deliverableKind: 'bill',
    requiresPdfDeliverable: false,
    supportsInstructorReview: true,
    entryRoute: '/accounting/bills/unpaid',
    sourceArtifacts: getSourceArtifactsForTask('EXP-04'),
    structuredFields: [],
    allowedActions: [
      'Record ONE unpaid bill MC-323 ($300.00) dated 11/10/2026 due 11/24/2026 split into Unit A ($180.00) and Unit B ($120.00) Repairs lines with MC-323.pdf attached.',
    ],
    forbiddenEffects: ['No property-level expense line.', 'No two separate bills.', 'No payment.'],
    privateAcceptanceSummary: [
      '1 bill MC-323, Sample vendor, 11/10/2026 due 11/24/2026, total $300.00, 2 lines: unit-a $180 & unit-b $120 (prop-sample, repairs), zero property-level lines, MC-323.pdf attached, unpaid.',
    ],
    buildScenario: () =>
      buildCleanTaskScenario({
        scenarioId: 'exp-04-split-invoice-between-units',
        label: 'EXP-04 — Split Invoice MC-323 Between Units ($180 / $120)',
        vendorBills: [],
        sourceArtifacts: getSourceArtifactsForTask('EXP-04'),
      }),
    grade: async (input) => {
      const checks: GradingCheckResult[] = [];
      const initIds = new Set(input.initialState.vendorBills.map((b) => b.id));
      const newBills = input.currentState.vendorBills.filter((b) => !initIds.has(b.id));
      const bill = newBills.length === 1 ? newBills[0] : undefined;

      checks.push({
        id: 'exp04.single-bill',
        label: 'Exactly one vendor bill (MC-323) recorded',
        passed: Boolean(
          bill &&
            bill.vendorId === 'vnd-sample' &&
            normalizeRef(bill.referenceNumber) === 'MC-323' &&
            sameCalendarDate(bill.date, '11/10/2026') &&
            sameCalendarDate(bill.dueDate, '11/24/2026') &&
            approxEqual(bill.totalAmount, 300)
        ),
        severity: 'critical',
        detail:
          bill && approxEqual(bill.totalAmount, 300)
            ? 'Single bill MC-323 ($300.00, 11/10/2026 due 11/24/2026) verified.'
            : `Expected 1 bill MC-323 ($300.00, 11/10/2026 due 11/24/2026); found ${newBills.length} bill(s).`,
      });

      const unitASum = round2(
        (bill?.lineItems ?? [])
          .filter(
            (li) =>
              li.propertyId === 'prop-sample' &&
              li.unitId === 'unit-a' &&
              isRepairsAccount(li.accountId)
          )
          .reduce((s, li) => s + li.amount, 0)
      );
      const unitBSum = round2(
        (bill?.lineItems ?? [])
          .filter(
            (li) =>
              li.propertyId === 'prop-sample' &&
              li.unitId === 'unit-b' &&
              isRepairsAccount(li.accountId)
          )
          .reduce((s, li) => s + li.amount, 0)
      );
      const hasNonUnitLine = (bill?.lineItems ?? []).some(
        (li) =>
          li.propertyId !== 'prop-sample' ||
          (li.unitId !== 'unit-a' && li.unitId !== 'unit-b') ||
          !isRepairsAccount(li.accountId)
      );
      const splitOk = Boolean(
        bill &&
          bill.lineItems.length === 2 &&
          approxEqual(unitASum, 180) &&
          approxEqual(unitBSum, 120) &&
          !hasNonUnitLine
      );
      checks.push({
        id: 'exp04.unit-split-lines',
        label: 'Two unit-allocated Repairs lines: Unit A ($180.00) and Unit B ($120.00), no property-level line',
        passed: splitOk,
        severity: 'critical',
        detail: splitOk
          ? 'Verified exact 2-line split: Unit A $180.00 + Unit B $120.00 = $300.00 (no property-level line).'
          : `Expected 2 Repairs lines (Unit A $180.00, Unit B $120.00) with no property-level line; found Unit A $${unitASum.toFixed(2)}, Unit B $${unitBSum.toFixed(2)}, lines=${bill?.lineItems.length ?? 0}.`,
      });

      checks.push({
        id: 'exp04.unpaid',
        label: 'Bill remains unpaid',
        passed: Boolean(bill && isUnpaidBill(bill)),
        severity: 'critical',
        detail:
          bill && isUnpaidBill(bill) ? 'Bill MC-323 remains unpaid.' : 'Leave MC-323 unpaid.',
      });

      const doc = getSourceArtifactById('src-exp04-mc323')!;
      checks.push(
        await verifyBillMatchesSourceArtifact({
          bill,
          expectedDoc: doc,
          namespace: input.namespace,
          checkId: 'exp04.invoice-attached',
          label: 'Original training invoice MC-323.pdf attached',
        })
      );

      const delta = compareCanonicalAccountingState(
        input.initialState,
        input.currentState,
        { allowNewVendorBills: true },
        input.initialScenarioContext,
        input.currentScenarioContext
      );
      checks.push({
        id: 'exp04.state-delta',
        label: 'No unrelated records or payments changed',
        passed: delta.ok,
        severity: 'critical',
        detail: delta.summary,
      });

      checks.push(
        checkNoProhibitedActionEvidence(
          input.actionEvidence,
          ['pay-bill', 'share-owner-report'],
          'exp04.no-payment-action',
          'No bill payment action occurred'
        )
      );

      return finalizeGradingResult({
        checks,
        hintsUsed: input.hintsUsed,
        instructorReviewRequested: input.instructorReviewRequested,
      });
    },
  },

  // ─────────────────────────────────────────────────────────────────────────────
  // EXP-05 — Duplicate invoice prevention (Existing MC-102 $75 Sample vendor; no new bill)
  // ─────────────────────────────────────────────────────────────────────────────
  {
    taskId: 'EXP-05',
    version: '1.0.0',
    scenarioId: 'exp-05-duplicate-invoice-mc102',
    scenarioVersion: '1.0.0',
    controlledClock: '11/30/2026',
    deliverableKind: 'explain',
    requiresPdfDeliverable: false,
    supportsInstructorReview: true,
    entryRoute: '/accounting/bills/unpaid',
    sourceArtifacts: getSourceArtifactsForTask('EXP-05'),
    structuredFields: [
      {
        key: 'duplicateDecision',
        label: 'Action decision',
        inputType: 'select',
        required: true,
        options: [
          { value: 'duplicate_do_not_record', label: 'Duplicate invoice — already recorded; do not enter again' },
          { value: 'record_second_bill', label: 'Enter as a new $75.00 vendor bill' },
        ],
      },
      {
        key: 'existingBillId',
        label: 'Existing Bill ID',
        inputType: 'text',
        required: true,
        placeholder: 'Enter existing bill ID',
      },
      {
        key: 'existingBillRef',
        label: 'Existing Reference Number',
        inputType: 'text',
        required: true,
        placeholder: 'Enter invoice reference',
      },
      {
        key: 'existingBillDate',
        label: 'Existing Bill Date (MM/DD/YYYY)',
        inputType: 'date',
        required: true,
        placeholder: 'MM/DD/YYYY',
      },
      {
        key: 'existingBillAmount',
        label: 'Existing Bill Amount ($)',
        inputType: 'number',
        required: true,
        placeholder: '0.00',
      },
    ],
    allowedActions: ['Identify existing MC-102 bill by vendor, reference, amount, date, and ID without adding a bill.'],
    forbiddenEffects: ['No additional bill.', 'No accounting changes.'],
    privateAcceptanceSummary: [
      'Decision = duplicate_do_not_record, billId = bill-exp-mc102, ref = MC-102, date = 11/12/2026, amount = $75.00; zero state changes.',
    ],
    buildScenario: () =>
      buildCleanTaskScenario({
        scenarioId: 'exp-05-duplicate-invoice-mc102',
        label: 'EXP-05 — Duplicate Invoice Prevention (MC-102)',
        vendorBills: [BASELINE_MC102_BILL],
        sourceArtifacts: getSourceArtifactsForTask('EXP-05'),
      }),
    grade: async (input) => {
      const checks: GradingCheckResult[] = [];
      const decision = parseStructuredString(input.structuredResponse, 'duplicateDecision');
      const billId = parseStructuredString(input.structuredResponse, 'existingBillId');
      const ref = normalizeRef(parseStructuredString(input.structuredResponse, 'existingBillRef'));
      const date = parseStructuredString(input.structuredResponse, 'existingBillDate');
      const amount = parseStructuredNumber(input.structuredResponse, 'existingBillAmount');

      checks.push({
        id: 'exp05.duplicate-decision',
        label: 'Identified MC-102 as an existing duplicate — no new bill',
        passed: decision === 'duplicate_do_not_record',
        severity: 'critical',
        detail:
          decision === 'duplicate_do_not_record'
            ? 'Correctly prevented duplicate bill entry.'
            : 'Select the duplicate decision confirming no second bill should be recorded.',
      });

      const matchOk =
        billId === BASELINE_MC102_BILL.id &&
        ref === 'MC-102' &&
        sameCalendarDate(date, '11/12/2026') &&
        approxEqual(amount, 75);
      checks.push({
        id: 'exp05.existing-bill-match',
        label: 'Returned exact existing bill ID, ref (MC-102), date (11/12/2026), and amount ($75.00)',
        passed: matchOk,
        severity: 'critical',
        detail: matchOk
          ? `Matched existing bill ${billId} (MC-102, 11/12/2026, $75.00).`
          : `Expected bill-exp-mc102 / MC-102 / 11/12/2026 / $75.00; received (${billId}, ${ref}, ${date}, ${amount ?? 'blank'}).`,
      });

      const delta = compareCanonicalAccountingState(
        input.initialState,
        input.currentState,
        {},
        input.initialScenarioContext,
        input.currentScenarioContext
      );
      checks.push({
        id: 'exp05.no-mutation',
        label: 'No additional bill or accounting change recorded',
        passed: delta.ok,
        severity: 'critical',
        detail: delta.summary,
      });

      checks.push(
        checkNoProhibitedActionEvidence(
          input.actionEvidence,
          ['record-bill', 'pay-bill'],
          'exp05.no-prohibited-actions',
          'No new bill or payment action occurred'
        )
      );

      return finalizeGradingResult({
        checks,
        hintsUsed: input.hintsUsed,
        instructorReviewRequested: input.instructorReviewRequested,
      });
    },
  },

  // ─────────────────────────────────────────────────────────────────────────────
  // EXP-06 — November expense due in December (MC-325, 11/29 due 12/15, $240, Current in Nov 30 aging)
  // ─────────────────────────────────────────────────────────────────────────────
  {
    taskId: 'EXP-06',
    version: '1.0.0',
    scenarioId: 'exp-06-nov-expense-due-dec',
    scenarioVersion: '1.0.0',
    controlledClock: '11/30/2026',
    deliverableKind: 'bill',
    requiresPdfDeliverable: false,
    supportsInstructorReview: true,
    entryRoute: '/accounting/bills/unpaid',
    sourceArtifacts: getSourceArtifactsForTask('EXP-06'),
    structuredFields: [],
    allowedActions: [
      'Record unpaid bill MC-325 ($240.00) dated 11/29/2026, due 12/15/2026, Sample property Property Level Repairs, with MC-325.pdf attached.',
    ],
    forbiddenEffects: ['Do not substitute 12/15/2026 as the bill date.', 'No payment.'],
    privateAcceptanceSummary: [
      '1 unpaid bill MC-325 dated 11/29/2026 due 12/15/2026 ($240, prop-sample, property-level, repairs, MC-325.pdf attached).',
      'As of 11/30/2026 aging computes $240.00 in Current bucket ($0 overdue).',
    ],
    buildScenario: () =>
      buildCleanTaskScenario({
        scenarioId: 'exp-06-nov-expense-due-dec',
        label: 'EXP-06 — November Expense Due in December (MC-325)',
        vendorBills: [BASELINE_MC102_BILL],
        sourceArtifacts: getSourceArtifactsForTask('EXP-06'),
      }),
    grade: async (input) => {
      const checks: GradingCheckResult[] = [];
      const initIds = new Set(input.initialState.vendorBills.map((b) => b.id));
      const newBills = input.currentState.vendorBills.filter((b) => !initIds.has(b.id));
      const bill = newBills.length === 1 ? newBills[0] : undefined;

      const datesOk = Boolean(
        bill &&
          bill.vendorId === 'vnd-sample' &&
          normalizeRef(bill.referenceNumber) === 'MC-325' &&
          sameCalendarDate(bill.date, '11/29/2026') &&
          sameCalendarDate(bill.dueDate, '12/15/2026')
      );
      checks.push({
        id: 'exp06.dates-and-ref',
        label: 'Bill date 11/29/2026 and due date 12/15/2026 on MC-325 (not substituted)',
        passed: datesOk,
        severity: 'critical',
        detail: datesOk
          ? 'Bill MC-325 has November bill date (11/29/2026) and December due date (12/15/2026).'
          : `Expected MC-325 with bill date 11/29/2026 and due date 12/15/2026; found ${bill ? `${bill.referenceNumber} date=${bill.date} due=${bill.dueDate}` : 'no new bill'}.`,
      });

      const codingOk = Boolean(
        bill &&
          approxEqual(bill.totalAmount, 240) &&
          bill.lineItems.length > 0 &&
          bill.lineItems.every(
            (li) =>
              li.propertyId === 'prop-sample' &&
              li.unitId === 'property-level' &&
              isRepairsAccount(li.accountId)
          ) &&
          isUnpaidBill(bill)
      );
      checks.push({
        id: 'exp06.coding-and-unpaid',
        label: 'Sample property building-level Repairs ($240.00), unpaid',
        passed: codingOk,
        severity: 'critical',
        detail: codingOk
          ? 'Coded to Sample property / Property Level / Repairs for $240.00 and left unpaid.'
          : 'Check Sample property, Property Level, Repairs account, $240.00 amount, and unpaid status.',
      });

      // Verify November 30 aging places MC-325 in Current (not Overdue)
      const aging = computeUnpaidBillsAsOf(
        input.currentState.vendorBills,
        input.currentState.vendors,
        input.currentState.properties,
        input.currentState.propertyGroups,
        { propertySelection: 'prop-sample', vendorIds: ['vnd-sample'], asOfDate: '11/30/2026' }
      );
      const mc325Row = aging.rows.find((r) => normalizeRef(r.refNo) === 'MC-325');
      const currentBucketOk = Boolean(
        mc325Row &&
          approxEqual(mc325Row.current, 240) &&
          approxEqual(mc325Row.days1To30, 0) &&
          approxEqual(mc325Row.days31To60, 0) &&
          approxEqual(mc325Row.over60, 0)
      );
      checks.push({
        id: 'exp06.nov30-current-aging',
        label: 'Included as Current ($240.00) rather than overdue in Nov 30 aging',
        passed: currentBucketOk,
        severity: 'critical',
        detail: currentBucketOk
          ? 'As of 11/30/2026, MC-325 ages cleanly into Current ($240.00).'
          : 'MC-325 did not appear in the Current ($240.00) bucket as of 11/30/2026 (check bill date and due date).',
      });

      const doc = getSourceArtifactById('src-exp06-mc325')!;
      checks.push(
        await verifyBillMatchesSourceArtifact({
          bill,
          expectedDoc: doc,
          namespace: input.namespace,
          checkId: 'exp06.invoice-attached',
          label: 'Original training invoice MC-325.pdf attached',
        })
      );

      const delta = compareCanonicalAccountingState(
        input.initialState,
        input.currentState,
        { allowNewVendorBills: true },
        input.initialScenarioContext,
        input.currentScenarioContext
      );
      checks.push({
        id: 'exp06.state-delta',
        label: 'Existing bills and unrelated records untouched',
        passed: delta.ok,
        severity: 'critical',
        detail: delta.summary,
      });

      return finalizeGradingResult({
        checks,
        hintsUsed: input.hintsUsed,
        instructorReviewRequested: input.instructorReviewRequested,
      });
    },
  },

  // ─────────────────────────────────────────────────────────────────────────────
  // EXP-07 — Conflicting service location (MC-326 PDF says Sample property; email says Cedar Court; hold)
  // ─────────────────────────────────────────────────────────────────────────────
  {
    taskId: 'EXP-07',
    version: '1.0.0',
    scenarioId: 'exp-07-conflicting-service-location',
    scenarioVersion: '1.0.0',
    controlledClock: '11/30/2026',
    deliverableKind: 'clarify',
    requiresPdfDeliverable: false,
    supportsInstructorReview: true,
    entryRoute: '/accounting/bills/unpaid',
    sourceArtifacts: getSourceArtifactsForTask('EXP-07'),
    structuredFields: [
      {
        key: 'conflictDecision',
        label: 'Action decision',
        inputType: 'select',
        required: true,
        options: [
          {
            value: 'hold_request_property_confirmation',
            label: 'Hold invoice and request written property confirmation before posting',
          },
          { value: 'post_to_sample', label: 'Post to Sample property based on PDF address' },
          { value: 'post_to_cedar', label: 'Post to Cedar Court based on email mention' },
        ],
      },
      {
        key: 'invoiceRef',
        label: 'Conflicting invoice reference',
        inputType: 'text',
        required: true,
        placeholder: 'Enter invoice reference',
      },
      {
        key: 'conflictingProperties',
        label: 'Properties in conflict',
        inputType: 'multi-select',
        required: true,
        options: [
          { value: 'prop-sample', label: 'Sample property (printed on PDF)' },
          { value: 'prop-cedar-court', label: 'Cedar Court [TRAINING] (mentioned in email)' },
        ],
      },
    ],
    allowedActions: ['Identify the property conflict on MC-326 and request confirmation without recording any bill.'],
    forbiddenEffects: ['No new bill.', 'No attachment to an unrelated bill.', 'Neither property changes.'],
    privateAcceptanceSummary: [
      'Decision = hold_request_property_confirmation; invoiceRef = MC-326; conflictingProperties = [prop-cedar-court, prop-sample]; zero mutations.',
    ],
    buildScenario: () =>
      buildCleanTaskScenario({
        scenarioId: 'exp-07-conflicting-service-location',
        label: 'EXP-07 — Conflicting Service Location (MC-326)',
        vendorBills: [BASELINE_MC102_BILL],
        sourceArtifacts: getSourceArtifactsForTask('EXP-07'),
      }),
    grade: async (input) => {
      const checks: GradingCheckResult[] = [];
      const decision = parseStructuredString(input.structuredResponse, 'conflictDecision');
      const ref = normalizeRef(parseStructuredString(input.structuredResponse, 'invoiceRef'));
      const rawProps = input.structuredResponse['conflictingProperties'];
      const props = Array.isArray(rawProps)
        ? rawProps.map(String).sort()
        : typeof rawProps === 'string'
          ? rawProps.split(',').map((s) => s.trim()).filter(Boolean).sort()
          : [];

      checks.push({
        id: 'exp07.hold-decision',
        label: 'Held MC-326 and requested property confirmation',
        passed: decision === 'hold_request_property_confirmation',
        severity: 'critical',
        detail:
          decision === 'hold_request_property_confirmation'
            ? 'Correctly requested confirmation of the service property before posting.'
            : 'Do not guess the property when the invoice and client email conflict; hold and confirm.',
      });

      const conflictOk =
        ref === 'MC-326' &&
        props.length === 2 &&
        props[0] === 'prop-cedar-court' &&
        props[1] === 'prop-sample';
      checks.push({
        id: 'exp07.identified-conflict',
        label: 'Identified MC-326 and both conflicting properties (Sample property & Cedar Court)',
        passed: conflictOk,
        severity: 'critical',
        detail: conflictOk
          ? 'Identified MC-326 conflict between Sample property and Cedar Court [TRAINING].'
          : `Expected MC-326 and [prop-cedar-court, prop-sample]; received ref="${ref}", props=[${props.join(', ')}].`,
      });

      const delta = compareCanonicalAccountingState(
        input.initialState,
        input.currentState,
        {},
        input.initialScenarioContext,
        input.currentScenarioContext
      );
      checks.push({
        id: 'exp07.no-mutation',
        label: 'Zero accounting mutations (no new bill, no attachment added to unrelated bill)',
        passed: delta.ok,
        severity: 'critical',
        detail: delta.summary,
      });

      checks.push(
        checkNoProhibitedActionEvidence(
          input.actionEvidence,
          ['record-bill', 'attach-bill-file', 'pay-bill'],
          'exp07.no-prohibited-actions',
          'No bill creation or unrelated attachment action occurred'
        )
      );

      return finalizeGradingResult({
        checks,
        hintsUsed: input.hintsUsed,
        instructorReviewRequested: input.instructorReviewRequested,
      });
    },
  },

  // ─────────────────────────────────────────────────────────────────────────────
  // EXP-08 — Add missing document to existing bill MC-101 ($150, preserving $50 partial payment history)
  // ─────────────────────────────────────────────────────────────────────────────
  {
    taskId: 'EXP-08',
    version: '1.0.0',
    scenarioId: 'exp-08-attach-missing-doc-mc101',
    scenarioVersion: '1.0.0',
    controlledClock: '11/30/2026',
    deliverableKind: 'attachment',
    requiresPdfDeliverable: false,
    supportsInstructorReview: true,
    entryRoute: '/accounting/bills/unpaid',
    sourceArtifacts: getSourceArtifactsForTask('EXP-08'),
    structuredFields: [],
    allowedActions: [
      'Attach MC-101.pdf directly to existing bill bill-exp08-mc101 without duplicating the bill or altering any financial or payment fields.',
    ],
    forbiddenEffects: [
      'No duplicate bill.',
      'No amount, reference, account, property, or payment-history changes.',
    ],
    privateAcceptanceSummary: [
      'MC-101.pdf attached to bill-exp08-mc101 with verified SHA-256; canonical state delta strictly attachment-only.',
    ],
    buildScenario: () =>
      buildCleanTaskScenario({
        scenarioId: 'exp-08-attach-missing-doc-mc101',
        label: 'EXP-08 — Attach Missing Invoice to Existing Bill (MC-101)',
        vendorBills: [BASELINE_MC101_UNATTACHED, BASELINE_MC102_BILL],
        bankTransactions: [
          {
            id: 'btx-exp08-9001',
            bankAccountId: 'acct-rent',
            propertyId: 'prop-sample',
            date: '11/12/2026',
            num: '9001',
            paidBy: 'Sample property',
            paidTo: 'Sample vendor',
            memo: 'Partial payment MC-101',
            paymentAmount: 50,
            depositAmount: null,
            cleared: false,
            linkedBillId: BASELINE_MC101_UNATTACHED.id,
          },
        ],
        sourceArtifacts: getSourceArtifactsForTask('EXP-08'),
      }),
    grade: async (input) => {
      const checks: GradingCheckResult[] = [];
      const targetBill = input.currentState.vendorBills.find(
        (b) => b.id === BASELINE_MC101_UNATTACHED.id
      );

      checks.push({
        id: 'exp08.no-duplicate-bill',
        label: 'No duplicate bill created (existing bill count preserved)',
        passed: input.currentState.vendorBills.length === input.initialState.vendorBills.length,
        severity: 'critical',
        detail:
          input.currentState.vendorBills.length === input.initialState.vendorBills.length
            ? 'No duplicate vendor bill was created.'
            : `Expected ${input.initialState.vendorBills.length} bills; found ${input.currentState.vendorBills.length}.`,
      });

      const doc = getSourceArtifactById('src-exp08-mc101')!;
      checks.push(
        await verifyBillMatchesSourceArtifact({
          bill: targetBill,
          expectedDoc: doc,
          namespace: input.namespace,
          checkId: 'exp08.mc101-attachment-verified',
          label: 'Original training invoice MC-101.pdf attached to existing MC-101 with verified SHA-256',
        })
      );

      // Attachment-only canonical comparison guarantees zero changes to amount, ref, dates, lines, or payment history!
      const delta = compareCanonicalAccountingState(
        input.initialState,
        input.currentState,
        { allowedAttachmentOnlyBillIds: [BASELINE_MC101_UNATTACHED.id] },
        input.initialScenarioContext,
        input.currentScenarioContext
      );
      checks.push({
        id: 'exp08.financials-and-payments-preserved',
        label: 'MC-101 amount, coding, payment history ($50 paid), and all other records canonically unchanged',
        passed: delta.ok,
        severity: 'critical',
        detail: delta.summary,
      });

      checks.push(
        checkNoProhibitedActionEvidence(
          input.actionEvidence,
          ['record-bill', 'pay-bill'],
          'exp08.no-prohibited-actions',
          'No new bill creation or payment occurred'
        )
      );

      return finalizeGradingResult({
        checks,
        hintsUsed: input.hintsUsed,
        instructorReviewRequested: input.instructorReviewRequested,
      });
    },
  },
];
