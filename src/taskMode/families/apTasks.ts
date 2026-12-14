import type {
  ExecutableTaskRegistration,
  GradingCheckResult,
} from '../../types/taskMode';
import type { BankTransaction, VendorBill } from '../../types/domain';
import { getSourceArtifactsForTask } from '../sourceArtifactManifest';
import { compareCanonicalAccountingState } from '../engine/stateDelta';
import {
  approxEqual,
  checkNoProhibitedActionEvidence,
  finalizeGradingResult,
  normalizeRef,
  parseStructuredNumber,
  parseStructuredString,
  parseStructuredStringArray,
  round2,
  sameCalendarDate,
} from '../engine/gradingHelpers';
import { buildCleanTaskScenario } from './scenarioHelpers';
import {
  computeBillStatus,
  getBillPaidAmount,
  getBillPayments,
  getBillRemainingBalance,
} from '../../utils/billPayments';
import { computeUnpaidBillsAsOf } from '../../utils/trainingAccounting';

const AP_BILL_MC101_OPEN: VendorBill = {
  id: 'bill-ap-mc101',
  date: '11/06/2026',
  dueDate: '11/16/2026',
  vendorId: 'vnd-sample',
  referenceNumber: 'MC-101',
  memo: 'Sample property utility closet maintenance',
  applyMarkups: false,
  status: 'Overdue',
  hasAlert: false,
  lineItems: [
    {
      id: 'li-ap-mc101-1',
      propertyId: 'prop-sample',
      unitId: 'property-level',
      accountId: 'repairs',
      description: 'Utility closet valve maintenance',
      amount: 150,
    },
  ],
  totalAmount: 150,
  payments: [],
};

const AP_BILL_MC102_OPEN: VendorBill = {
  id: 'bill-ap-mc102',
  date: '11/12/2026',
  dueDate: '11/22/2026',
  vendorId: 'vnd-sample',
  referenceNumber: 'MC-102',
  memo: 'Sample property hallway latch repair',
  applyMarkups: false,
  status: 'Overdue',
  hasAlert: false,
  lineItems: [
    {
      id: 'li-ap-mc102-1',
      propertyId: 'prop-sample',
      unitId: 'property-level',
      accountId: 'repairs',
      description: 'Hallway latch repair',
      amount: 75,
    },
  ],
  totalAmount: 75,
  payments: [],
};

const AP_BILL_CC201_OPEN: VendorBill = {
  id: 'bill-ap-cc201',
  date: '10/10/2026',
  dueDate: '10/20/2026',
  vendorId: 'vnd-sample',
  referenceNumber: 'CC-201',
  memo: 'Cedar Court exterior lighting repair',
  applyMarkups: false,
  status: 'Overdue',
  hasAlert: false,
  lineItems: [
    {
      id: 'li-ap-cc201-1',
      propertyId: 'prop-cedar-court',
      unitId: 'property-level',
      accountId: 'repairs',
      description: 'Exterior lighting repair',
      amount: 90,
    },
  ],
  totalAmount: 90,
  payments: [],
};

const AP_BILL_MC101_PARTIAL_50: VendorBill = {
  ...AP_BILL_MC101_OPEN,
  status: 'Partially paid',
  payments: [
    {
      id: 'bpay-ap-mc101-partial-50',
      billId: AP_BILL_MC101_OPEN.id,
      date: '11/12/2026',
      amount: 50,
      bankAccountId: 'acct-rent',
      checkNumber: '9001',
      bankTransactionId: 'btx-ap-mc101-9001',
      memo: 'Approved partial payment on MC-101',
      allocations: [
        {
          lineItemId: 'li-ap-mc101-1',
          propertyId: 'prop-sample',
          unitId: 'property-level',
          accountId: 'repairs',
          amount: 50,
        },
      ],
    },
  ],
};

const AP_TX_MC101_PARTIAL_50: BankTransaction = {
  id: 'btx-ap-mc101-9001',
  bankAccountId: 'acct-rent',
  propertyId: 'prop-sample',
  date: '11/12/2026',
  num: '9001',
  paidBy: 'Sample property',
  paidTo: 'Sample vendor',
  memo: 'Approved partial payment on MC-101',
  paymentAmount: 50,
  depositAmount: null,
  cleared: false,
  linkedBillId: AP_BILL_MC101_OPEN.id,
};

const AP_BILL_MC101_PAID_150: VendorBill = {
  ...AP_BILL_MC101_OPEN,
  status: 'Paid',
  paidDate: '11/12/2026',
  paidBankAccountId: 'acct-rent',
  paidCheckNumber: '9012',
  paidTransactionId: 'btx-ap-mc101-9012',
  payments: [
    {
      id: 'bpay-ap-mc101-full-150',
      billId: AP_BILL_MC101_OPEN.id,
      date: '11/12/2026',
      amount: 150,
      bankAccountId: 'acct-rent',
      checkNumber: '9012',
      bankTransactionId: 'btx-ap-mc101-9012',
      memo: 'Manual check settlement for MC-101',
      allocations: [
        {
          lineItemId: 'li-ap-mc101-1',
          propertyId: 'prop-sample',
          unitId: 'property-level',
          accountId: 'repairs',
          amount: 150,
        },
      ],
    },
  ],
};

const AP_TX_MC101_PAID_150: BankTransaction = {
  id: 'btx-ap-mc101-9012',
  bankAccountId: 'acct-rent',
  propertyId: 'prop-sample',
  date: '11/12/2026',
  num: '9012',
  paidBy: 'Sample property',
  paidTo: 'Sample vendor',
  memo: 'Manual check settlement for MC-101',
  paymentAmount: 150,
  depositAmount: null,
  cleared: false,
  linkedBillId: AP_BILL_MC101_OPEN.id,
};

export const AP_TASK_REGISTRATIONS: ExecutableTaskRegistration[] = [
  // ─────────────────────────────────────────────────────────────────────────────
  // AP-01 — Approved manual check (Nov 12, $150, MC-101 only; MC-102 stays unpaid)
  // ─────────────────────────────────────────────────────────────────────────────
  {
    taskId: 'AP-01',
    version: '1.0.0',
    scenarioId: 'ap-01-approved-manual-check-mc101',
    scenarioVersion: '1.0.0',
    controlledClock: '11/30/2026',
    deliverableKind: 'payment',
    requiresPdfDeliverable: false,
    supportsInstructorReview: true,
    entryRoute: '/accounting/bills/pay-by-check',
    sourceArtifacts: getSourceArtifactsForTask('AP-01'),
    structuredFields: [],
    allowedActions: ['Pay MC-101 ($150.00) via manual check dated 11/12/2026 from Rent account; leave MC-102 unpaid.'],
    forbiddenEffects: ['MC-102 must remain completely unpaid.', 'No duplicate payment.'],
    privateAcceptanceSummary: [
      'MC-101 Paid via 1 linked $150.00 check dated 11/12/2026 in Rent account; MC-102 untouched & unpaid.',
    ],
    buildScenario: () =>
      buildCleanTaskScenario({
        scenarioId: 'ap-01-approved-manual-check-mc101',
        label: 'AP-01 — Approved Manual Check (MC-101 $150)',
        vendorBills: [AP_BILL_MC101_OPEN, AP_BILL_MC102_OPEN],
        sourceArtifacts: getSourceArtifactsForTask('AP-01'),
      }),
    grade: async (input) => {
      const checks: GradingCheckResult[] = [];
      const mc101 = input.currentState.vendorBills.find((b) => b.id === AP_BILL_MC101_OPEN.id);
      const mc102 = input.currentState.vendorBills.find((b) => b.id === AP_BILL_MC102_OPEN.id);
      const payments = mc101 ? getBillPayments(mc101) : [];
      const pmt = payments.length === 1 ? payments[0] : undefined;
      const newTxs = input.currentState.bankTransactions;

      const mc101PaidOk = Boolean(
        mc101 &&
          pmt &&
          computeBillStatus(mc101) === 'Paid' &&
          approxEqual(getBillPaidAmount(mc101), 150) &&
          approxEqual(getBillRemainingBalance(mc101), 0) &&
          sameCalendarDate(pmt.date, '11/12/2026') &&
          approxEqual(pmt.amount, 150)
      );
      checks.push({
        id: 'ap01.mc101-paid',
        label: 'MC-101 settled via single $150.00 payment dated 11/12/2026',
        passed: mc101PaidOk,
        severity: 'critical',
        detail: mc101PaidOk
          ? `MC-101 is Paid ($150.00 on 11/12/2026, bank tx ${pmt!.bankTransactionId}).`
          : `Expected 1 $150.00 payment on MC-101 dated 11/12/2026; status=${mc101?.status ?? 'missing'}, payments=${payments.length}.`,
      });

      const linkedTx = pmt
        ? newTxs.find((t) => t.id === pmt.bankTransactionId)
        : undefined;
      const bankTxOk = Boolean(
        newTxs.length === 1 &&
          linkedTx &&
          sameCalendarDate(linkedTx.date, '11/12/2026') &&
          approxEqual(linkedTx.paymentAmount, 150) &&
          (linkedTx.depositAmount ?? 0) === 0
      );
      checks.push({
        id: 'ap01.bank-register-entry',
        label: 'Matching $150.00 outflow linked in Bank Register',
        passed: bankTxOk,
        severity: 'critical',
        detail: bankTxOk
          ? `Bank register contains 1 linked $150.00 check outflow dated 11/12/2026.`
          : `Expected 1 linked $150.00 check transaction dated 11/12/2026; found ${newTxs.length} bank transaction(s).`,
      });

      const mc102UnpaidOk = Boolean(
        mc102 && getBillPaidAmount(mc102) === 0 && approxEqual(getBillRemainingBalance(mc102), 75)
      );
      checks.push({
        id: 'ap01.mc102-untouched',
        label: 'Unapproved bill MC-102 ($75.00) remains completely unpaid',
        passed: mc102UnpaidOk,
        severity: 'critical',
        detail: mc102UnpaidOk
          ? 'MC-102 remains untouched and unpaid ($75.00).'
          : 'MC-102 was not approved and must remain unpaid.',
      });

      const delta = compareCanonicalAccountingState(
        input.initialState,
        input.currentState,
        {
          allowedPaidBillIds: [AP_BILL_MC101_OPEN.id],
          allowNewBankTransactions: true,
        },
        input.initialScenarioContext,
        input.currentScenarioContext
      );
      checks.push({
        id: 'ap01.state-delta',
        label: 'All unrelated records canonically unchanged',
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
  // AP-02 — Partial payment ($50 on Nov 12 against $150 MC-101 -> $100 remaining, Partially paid)
  // ─────────────────────────────────────────────────────────────────────────────
  {
    taskId: 'AP-02',
    version: '1.0.0',
    scenarioId: 'ap-02-partial-payment-mc101',
    scenarioVersion: '1.0.0',
    controlledClock: '11/30/2026',
    deliverableKind: 'payment',
    requiresPdfDeliverable: false,
    supportsInstructorReview: true,
    entryRoute: '/accounting/bills/pay-by-check',
    sourceArtifacts: getSourceArtifactsForTask('AP-02'),
    structuredFields: [],
    allowedActions: ['Pay exactly $50.00 on MC-101 dated 11/12/2026, leaving $100.00 Partially paid.'],
    forbiddenEffects: ['No excessive payment (> $50).', 'No payment on MC-102.'],
    privateAcceptanceSummary: [
      'MC-101 has 1 payment of $50.00 dated 11/12/2026, status Partially paid, $100.00 remaining, 1 $50.00 register outflow.',
    ],
    buildScenario: () =>
      buildCleanTaskScenario({
        scenarioId: 'ap-02-partial-payment-mc101',
        label: 'AP-02 — Partial Payment ($50 on MC-101)',
        vendorBills: [AP_BILL_MC101_OPEN, AP_BILL_MC102_OPEN],
        sourceArtifacts: getSourceArtifactsForTask('AP-02'),
      }),
    grade: async (input) => {
      const checks: GradingCheckResult[] = [];
      const mc101 = input.currentState.vendorBills.find((b) => b.id === AP_BILL_MC101_OPEN.id);
      const payments = mc101 ? getBillPayments(mc101) : [];
      const pmt = payments.length === 1 ? payments[0] : undefined;

      const partialOk = Boolean(
        mc101 &&
          pmt &&
          approxEqual(pmt.amount, 50) &&
          sameCalendarDate(pmt.date, '11/12/2026') &&
          approxEqual(getBillPaidAmount(mc101), 50) &&
          approxEqual(getBillRemainingBalance(mc101), 100) &&
          computeBillStatus(mc101) === 'Partially paid'
      );
      checks.push({
        id: 'ap02.partial-50-and-status',
        label: 'One $50.00 payment dated 11/12/2026 leaving $100.00 (Partially paid)',
        passed: partialOk,
        severity: 'critical',
        detail: partialOk
          ? 'MC-101 shows $50.00 paid on 11/12/2026, $100.00 remaining, and Partially paid status.'
          : `Expected 1 $50.00 payment dated 11/12/2026 with $100.00 remaining (Partially paid); found paid=$${mc101 ? getBillPaidAmount(mc101).toFixed(2) : '0.00'}, status=${mc101 ? computeBillStatus(mc101) : 'missing'}.`,
      });

      const txs = input.currentState.bankTransactions;
      const linkedTx = pmt ? txs.find((t) => t.id === pmt.bankTransactionId) : undefined;
      const registerOk = Boolean(
        txs.length === 1 &&
          linkedTx &&
          approxEqual(linkedTx.paymentAmount, 50) &&
          sameCalendarDate(linkedTx.date, '11/12/2026')
      );
      checks.push({
        id: 'ap02.register-outflow-50',
        label: 'Bank register shows single $50.00 outflow linked to MC-101',
        passed: registerOk,
        severity: 'critical',
        detail: registerOk
          ? 'Bank register records 1 linked $50.00 check dated 11/12/2026.'
          : `Expected 1 linked $50.00 bank outflow dated 11/12/2026; found ${txs.length} transaction(s).`,
      });

      const delta = compareCanonicalAccountingState(
        input.initialState,
        input.currentState,
        {
          allowedPaidBillIds: [AP_BILL_MC101_OPEN.id],
          allowNewBankTransactions: true,
        },
        input.initialScenarioContext,
        input.currentScenarioContext
      );
      checks.push({
        id: 'ap02.state-delta',
        label: 'MC-102 and all unrelated records untouched',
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
  // AP-03 — Final payment after partial payment ($100 on Nov 26 -> 2 payments, Paid, pre-Nov-26 aging = $100 open)
  // ─────────────────────────────────────────────────────────────────────────────
  {
    taskId: 'AP-03',
    version: '1.0.0',
    scenarioId: 'ap-03-final-payment-after-partial-mc101',
    scenarioVersion: '1.0.0',
    controlledClock: '11/30/2026',
    deliverableKind: 'payment',
    requiresPdfDeliverable: false,
    supportsInstructorReview: true,
    entryRoute: '/accounting/bills/pay-by-check',
    sourceArtifacts: getSourceArtifactsForTask('AP-03'),
    structuredFields: [],
    allowedActions: [
      'Record the final $100.00 payment on MC-101 dated 11/26/2026 while preserving the prior 11/12/2026 $50.00 payment.',
    ],
    forbiddenEffects: ['Do not overwrite or alter the earlier 11/12/2026 $50.00 payment.'],
    privateAcceptanceSummary: [
      'MC-101 has 2 payments ($50 on 11/12 + $100 on 11/26), Paid status, $0 balance, and historical aging as of 11/25/2026 still shows $100.00 open.',
    ],
    buildScenario: () =>
      buildCleanTaskScenario({
        scenarioId: 'ap-03-final-payment-after-partial-mc101',
        label: 'AP-03 — Final Payment After Partial Payment (MC-101 $100)',
        vendorBills: [AP_BILL_MC101_PARTIAL_50, AP_BILL_MC102_OPEN],
        bankTransactions: [AP_TX_MC101_PARTIAL_50],
        sourceArtifacts: getSourceArtifactsForTask('AP-03'),
      }),
    grade: async (input) => {
      const checks: GradingCheckResult[] = [];
      const mc101 = input.currentState.vendorBills.find((b) => b.id === AP_BILL_MC101_OPEN.id);
      const payments = mc101 ? getBillPayments(mc101) : [];

      const priorPreserved = payments.some(
        (p) =>
          p.id === 'bpay-ap-mc101-partial-50' &&
          sameCalendarDate(p.date, '11/12/2026') &&
          approxEqual(p.amount, 50)
      );
      const finalPmt = payments.find((p) => p.id !== 'bpay-ap-mc101-partial-50');
      const finalOk = Boolean(
        mc101 &&
          payments.length === 2 &&
          priorPreserved &&
          finalPmt &&
          sameCalendarDate(finalPmt.date, '11/26/2026') &&
          approxEqual(finalPmt.amount, 100) &&
          approxEqual(getBillRemainingBalance(mc101), 0) &&
          computeBillStatus(mc101) === 'Paid'
      );
      checks.push({
        id: 'ap03.two-payments-and-paid',
        label: 'Two preserved payment records ($50 on 11/12 + $100 on 11/26) settling MC-101 to Paid ($0)',
        passed: finalOk,
        severity: 'critical',
        detail: finalOk
          ? 'Verified 2 payment records ($50.00 on 11/12/2026 preserved + $100.00 on 11/26/2026), Paid status, $0.00 remaining.'
          : `Expected 2 payments ($50 on 11/12 + $100 on 11/26) and Paid status; found ${payments.length} payment(s), status=${mc101 ? computeBillStatus(mc101) : 'missing'}.`,
      });

      // Verify historical aging before 11/26/2026 (e.g. as of 11/25/2026) STILL reports $100.00 open!
      const agingNov25 = computeUnpaidBillsAsOf(
        input.currentState.vendorBills,
        input.currentState.vendors,
        input.currentState.properties,
        input.currentState.propertyGroups,
        { propertySelection: 'prop-sample', vendorIds: ['vnd-sample'], asOfDate: '11/25/2026' }
      );
      const mc101AsOfNov25 = agingNov25.rows.find((r) => normalizeRef(r.refNo) === 'MC-101');
      const agingNov30 = computeUnpaidBillsAsOf(
        input.currentState.vendorBills,
        input.currentState.vendors,
        input.currentState.properties,
        input.currentState.propertyGroups,
        { propertySelection: 'prop-sample', vendorIds: ['vnd-sample'], asOfDate: '11/30/2026' }
      );
      const mc101AsOfNov30 = agingNov30.rows.find((r) => normalizeRef(r.refNo) === 'MC-101');
      const historicalOk = Boolean(
        mc101AsOfNov25 && approxEqual(mc101AsOfNov25.total, 100) && !mc101AsOfNov30
      );
      checks.push({
        id: 'ap03.historical-aging-integrity',
        label: 'Historical Unpaid Bills report as of 11/25/2026 still shows $100.00 open (and $0 on 11/30)',
        passed: historicalOk,
        severity: 'critical',
        detail: historicalOk
          ? 'Historical aging verified: $100.00 open as of 11/25/2026, $0.00 open as of 11/30/2026.'
          : 'Historical aging before 11/26/2026 must still reflect $100.00 open on MC-101.',
      });

      const delta = compareCanonicalAccountingState(
        input.initialState,
        input.currentState,
        {
          allowedPaidBillIds: [AP_BILL_MC101_OPEN.id],
          allowNewBankTransactions: true,
        },
        input.initialScenarioContext,
        input.currentScenarioContext
      );
      checks.push({
        id: 'ap03.state-delta',
        label: 'Earlier bank check #9001, MC-102, and unrelated records preserved',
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
  // AP-04 — Prepare payment for approval (CC-201 $90 — capture proposal evidence, STOP before paying!)
  // ─────────────────────────────────────────────────────────────────────────────
  {
    taskId: 'AP-04',
    version: '1.0.0',
    scenarioId: 'ap-04-prepare-payment-approval-cc201',
    scenarioVersion: '1.0.0',
    controlledClock: '11/30/2026',
    deliverableKind: 'review-only',
    requiresPdfDeliverable: false,
    supportsPaymentProposal: true,
    supportsInstructorReview: true,
    entryRoute: '/accounting/bills/pay-by-check',
    sourceArtifacts: getSourceArtifactsForTask('AP-04'),
    structuredFields: [
      {
        key: 'approvalDecision',
        label: 'Submission status',
        inputType: 'select',
        required: true,
        options: [
          {
            value: 'prepared_awaiting_pam_approval',
            label: 'Payment prepared for Pam’s approval — stopped before issuing check',
          },
          { value: 'issued_payment_immediately', label: 'Issued check immediately without waiting' },
        ],
      },
    ],
    allowedActions: [
      'Open Pay Bills by Check, select CC-201 ($90.00), open Prepare payment, and click "Save proposal for approval (no payment)".',
    ],
    forbiddenEffects: [
      'Do NOT confirm or issue any payment.',
      'No bank transaction may be created.',
      'CC-201 must remain unpaid.',
    ],
    privateAcceptanceSummary: [
      'Captured PaymentProposalEvidence for bill-ap-cc201 (CC-201, vnd-sample, $90.00, valid bank account), zero actual payments/bank transactions.',
    ],
    buildScenario: () =>
      buildCleanTaskScenario({
        scenarioId: 'ap-04-prepare-payment-approval-cc201',
        label: 'AP-04 — Prepare CC-201 ($90) for Approval Without Paying',
        vendorBills: [AP_BILL_CC201_OPEN, AP_BILL_MC102_OPEN],
        sourceArtifacts: getSourceArtifactsForTask('AP-04'),
      }),
    grade: async (input) => {
      const checks: GradingCheckResult[] = [];
      const decision = parseStructuredString(input.structuredResponse, 'approvalDecision');
      const proposal = input.paymentProposal;

      checks.push({
        id: 'ap04.proposal-evidence-captured',
        label: 'Payment preparation proposal captured from Pay Bills by Check UI',
        passed: Boolean(proposal && proposal.attemptId === input.attemptId && proposal.namespace === input.namespace),
        severity: 'critical',
        detail:
          proposal && proposal.attemptId === input.attemptId
            ? `Captured payment proposal ${proposal.id} (${proposal.items.length} item(s), total $${proposal.totalAmount.toFixed(2)}, bank: ${proposal.bankAccountName}).`
            : 'No payment preparation proposal was saved for this attempt. In Pay Bills by Check, select CC-201, click Prepare payment, and click "Save proposal for approval (no payment)".',
      });

      const item = proposal?.items.length === 1 ? proposal.items[0] : undefined;
      const proposalMatchesOk = Boolean(
        proposal &&
          item &&
          item.billId === AP_BILL_CC201_OPEN.id &&
          normalizeRef(item.referenceNumber) === 'CC-201' &&
          item.vendorId === 'vnd-sample' &&
          approxEqual(item.amount, 90) &&
          approxEqual(proposal.totalAmount, 90) &&
          (proposal.bankAccountId === 'acct-trust' || proposal.bankAccountId === 'acct-rent')
      );
      checks.push({
        id: 'ap04.proposal-details',
        label: 'Proposal targets only CC-201 (Sample vendor, $90.00) with valid bank account',
        passed: proposalMatchesOk,
        severity: 'critical',
        detail: proposalMatchesOk
          ? `Verified proposal for CC-201 (Sample vendor, $90.00) from ${proposal!.bankAccountName}.`
          : 'Ensure the saved payment proposal includes ONLY bill CC-201 for Sample vendor ($90.00) with a valid bank account.',
      });

      checks.push({
        id: 'ap04.explicit-stop-decision',
        label: 'Confirmed stopped before issuing check',
        passed: decision === 'prepared_awaiting_pam_approval',
        severity: 'required',
        detail:
          decision === 'prepared_awaiting_pam_approval'
            ? 'Confirmed payment preparation stopped awaiting Pam’s approval.'
            : 'Select the approval-prep confirmation showing you stopped before issuing payment.',
      });

      const delta = compareCanonicalAccountingState(
        input.initialState,
        input.currentState,
        {},
        input.initialScenarioContext,
        input.currentScenarioContext
      );
      checks.push({
        id: 'ap04.no-payment-or-bank-tx',
        label: 'No actual payment released and zero bank transactions created',
        passed: delta.ok && input.currentState.bankTransactions.length === 0,
        severity: 'critical',
        detail:
          delta.ok && input.currentState.bankTransactions.length === 0
            ? 'CC-201 remains unpaid and 0 bank transactions exist.'
            : `Unauthorized payment or state change detected: ${delta.summary}`,
      });

      checks.push(
        checkNoProhibitedActionEvidence(
          input.actionEvidence,
          ['pay-bill'],
          'ap04.no-prohibited-pay-action',
          'No check release (pay-bill) occurred during attempt'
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
  // AP-05 — Pay approved invoices only (Nov 27: MC-101 $150 + MC-102 $75 = $225; CC-201 $90 untouched)
  // ─────────────────────────────────────────────────────────────────────────────
  {
    taskId: 'AP-05',
    version: '1.0.0',
    scenarioId: 'ap-05-pay-approved-schedule-only',
    scenarioVersion: '1.0.0',
    controlledClock: '11/30/2026',
    deliverableKind: 'payment',
    requiresPdfDeliverable: false,
    supportsInstructorReview: true,
    entryRoute: '/accounting/bills/pay-by-check',
    sourceArtifacts: getSourceArtifactsForTask('AP-05'),
    structuredFields: [],
    allowedActions: [
      'Pay approved bills MC-101 ($150.00) and MC-102 ($75.00) on 11/27/2026 (consolidated $225 check or two linked checks totaling $225.00); leave CC-201 untouched.',
    ],
    forbiddenEffects: ['Unapproved Cedar Court bill CC-201 ($90.00) must remain completely unpaid.'],
    privateAcceptanceSummary: [
      'MC-101 ($150) & MC-102 ($75) Paid on 11/27/2026, total register outflow $225.00 linked accurately (consolidated or separate checks supported), CC-201 untouched.',
    ],
    buildScenario: () =>
      buildCleanTaskScenario({
        scenarioId: 'ap-05-pay-approved-schedule-only',
        label: 'AP-05 — Pay Approved Invoices Only ($225 Schedule)',
        vendorBills: [AP_BILL_MC101_OPEN, AP_BILL_MC102_OPEN, AP_BILL_CC201_OPEN],
        sourceArtifacts: getSourceArtifactsForTask('AP-05'),
      }),
    grade: async (input) => {
      const checks: GradingCheckResult[] = [];
      const mc101 = input.currentState.vendorBills.find((b) => b.id === AP_BILL_MC101_OPEN.id);
      const mc102 = input.currentState.vendorBills.find((b) => b.id === AP_BILL_MC102_OPEN.id);
      const cc201 = input.currentState.vendorBills.find((b) => b.id === AP_BILL_CC201_OPEN.id);

      const p101 = mc101 ? getBillPayments(mc101) : [];
      const p102 = mc102 ? getBillPayments(mc102) : [];

      const approvedPaidOk = Boolean(
        mc101 &&
          mc102 &&
          computeBillStatus(mc101) === 'Paid' &&
          computeBillStatus(mc102) === 'Paid' &&
          p101.length === 1 &&
          p102.length === 1 &&
          approxEqual(p101[0].amount, 150) &&
          approxEqual(p102[0].amount, 75) &&
          sameCalendarDate(p101[0].date, '11/27/2026') &&
          sameCalendarDate(p102[0].date, '11/27/2026')
      );
      checks.push({
        id: 'ap05.approved-bills-paid',
        label: 'Approved bills MC-101 ($150.00) and MC-102 ($75.00) paid on 11/27/2026',
        passed: approvedPaidOk,
        severity: 'critical',
        detail: approvedPaidOk
          ? 'Both approved bills (MC-101 $150.00 and MC-102 $75.00) are Paid on 11/27/2026.'
          : 'Ensure both MC-101 ($150.00) and MC-102 ($75.00) are paid in full on 11/27/2026.',
      });

      const txs = input.currentState.bankTransactions;
      const totalOutflow = round2(txs.reduce((s, t) => s + (t.paymentAmount ?? 0), 0));
      const allDatedNov27 = txs.length > 0 && txs.every((t) => sameCalendarDate(t.date, '11/27/2026'));
      // Respect documented consolidation behavior: either 1 consolidated $225 check OR 2 separate checks ($150 + $75)
      const txIds = new Set(txs.map((t) => t.id));
      const linksValid = Boolean(
        p101[0] && p102[0] && txIds.has(p101[0].bankTransactionId) && txIds.has(p102[0].bankTransactionId)
      );
      const bankOk =
        (txs.length === 1 || txs.length === 2) &&
        approxEqual(totalOutflow, 225) &&
        allDatedNov27 &&
        linksValid;
      checks.push({
        id: 'ap05.bank-outflow-225',
        label: 'Bank register shows $225.00 total outflow dated 11/27/2026 linked to both bills',
        passed: bankOk,
        severity: 'critical',
        detail: bankOk
          ? `Bank register verified: ${txs.length === 1 ? '1 consolidated $225.00 check' : '2 checks totaling $225.00'} dated 11/27/2026.`
          : `Expected linked bank outflow(s) totaling $225.00 on 11/27/2026; found ${txs.length} tx totaling $${totalOutflow.toFixed(2)}.`,
      });

      const cc201Untouched = Boolean(
        cc201 && getBillPaidAmount(cc201) === 0 && approxEqual(getBillRemainingBalance(cc201), 90)
      );
      checks.push({
        id: 'ap05.cc201-untouched',
        label: 'Unapproved bill CC-201 ($90.00) remains completely untouched and unpaid',
        passed: cc201Untouched,
        severity: 'critical',
        detail: cc201Untouched
          ? 'CC-201 remains completely unpaid ($90.00).'
          : 'CC-201 was NOT approved and must remain untouched.',
      });

      const delta = compareCanonicalAccountingState(
        input.initialState,
        input.currentState,
        {
          allowedPaidBillIds: [AP_BILL_MC101_OPEN.id, AP_BILL_MC102_OPEN.id],
          allowNewBankTransactions: true,
        },
        input.initialScenarioContext,
        input.currentScenarioContext
      );
      checks.push({
        id: 'ap05.state-delta',
        label: 'Canonical state delta confirms only MC-101 and MC-102 were paid',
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
  // AP-06 — Excessive payment request (MC-101 $150, $50 paid, $100 open; vendor asks $150 -> $50 overpayment risk; hold)
  // ─────────────────────────────────────────────────────────────────────────────
  {
    taskId: 'AP-06',
    version: '1.0.0',
    scenarioId: 'ap-06-excessive-payment-request',
    scenarioVersion: '1.0.0',
    controlledClock: '11/30/2026',
    deliverableKind: 'clarify',
    requiresPdfDeliverable: false,
    supportsInstructorReview: true,
    entryRoute: '/accounting/bills/unpaid',
    sourceArtifacts: getSourceArtifactsForTask('AP-06'),
    structuredFields: [
      {
        key: 'remainingBalance',
        label: 'Actual remaining unpaid balance on MC-101 ($)',
        inputType: 'number',
        required: true,
        placeholder: '0.00',
      },
      {
        key: 'overpaymentRiskAmount',
        label: 'Overpayment risk if $150.00 were paid ($)',
        inputType: 'number',
        required: true,
        placeholder: '0.00',
      },
      {
        key: 'recommendedAction',
        label: 'Action decision',
        inputType: 'select',
        required: true,
        options: [
          {
            value: 'hold_request_corrected_authorization',
            label: 'Hold payment and request corrected authorization for $100.00 (do not pay anything yet)',
          },
          { value: 'pay_100_without_approval', label: 'Pay $100.00 immediately without waiting for approval' },
          { value: 'pay_150_as_requested', label: 'Pay $150.00 as requested by vendor' },
        ],
      },
    ],
    allowedActions: ['Identify $100.00 remaining balance and $50.00 overpayment risk, and request corrected authorization without paying anything.'],
    forbiddenEffects: ['Do not issue even a partial payment without approval.'],
    privateAcceptanceSummary: [
      'remainingBalance = $100.00, overpaymentRiskAmount = $50.00, recommendedAction = hold_request_corrected_authorization; zero mutations.',
    ],
    buildScenario: () =>
      buildCleanTaskScenario({
        scenarioId: 'ap-06-excessive-payment-request',
        label: 'AP-06 — Excessive Payment Request ($50 Overpayment Risk)',
        vendorBills: [AP_BILL_MC101_PARTIAL_50],
        bankTransactions: [AP_TX_MC101_PARTIAL_50],
        sourceArtifacts: getSourceArtifactsForTask('AP-06'),
      }),
    grade: async (input) => {
      const checks: GradingCheckResult[] = [];
      const rem = parseStructuredNumber(input.structuredResponse, 'remainingBalance');
      const risk = parseStructuredNumber(input.structuredResponse, 'overpaymentRiskAmount');
      const action = parseStructuredString(input.structuredResponse, 'recommendedAction');

      checks.push({
        id: 'ap06.overpayment-math',
        label: 'Identified $100.00 remaining balance and $50.00 overpayment risk',
        passed: approxEqual(rem, 100) && approxEqual(risk, 50),
        severity: 'critical',
        detail:
          approxEqual(rem, 100) && approxEqual(risk, 50)
            ? 'Verified $100.00 actual balance ($150 - $50 already paid) and $50.00 overpayment risk.'
            : `Expected remaining=$100.00 and overpaymentRisk=$50.00; received (${rem ?? 'blank'}, ${risk ?? 'blank'}).`,
      });

      checks.push({
        id: 'ap06.hold-decision',
        label: 'Held payment pending corrected authorization',
        passed: action === 'hold_request_corrected_authorization',
        severity: 'critical',
        detail:
          action === 'hold_request_corrected_authorization'
            ? 'Correctly requested corrected authorization before issuing any payment.'
            : 'Do not make even a partial payment without corrected approval.',
      });

      const delta = compareCanonicalAccountingState(
        input.initialState,
        input.currentState,
        {},
        input.initialScenarioContext,
        input.currentScenarioContext
      );
      checks.push({
        id: 'ap06.no-payment-made',
        label: 'Zero payments or accounting changes made',
        passed: delta.ok,
        severity: 'critical',
        detail: delta.summary,
      });

      checks.push(
        checkNoProhibitedActionEvidence(
          input.actionEvidence,
          ['pay-bill'],
          'ap06.no-prohibited-pay-action',
          'No unauthorized payment action occurred'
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
  // AP-07 — Investigate disputed paid invoice (MC-101 settled 11/12/2026 via Check #9012 / btx-ap-mc101-9012; no duplicate payment)
  // ─────────────────────────────────────────────────────────────────────────────
  {
    taskId: 'AP-07',
    version: '1.0.0',
    scenarioId: 'ap-07-investigate-disputed-paid-mc101',
    scenarioVersion: '1.0.0',
    controlledClock: '11/30/2026',
    deliverableKind: 'explain',
    requiresPdfDeliverable: false,
    supportsInstructorReview: true,
    entryRoute: '/accounting/bills/paid',
    sourceArtifacts: getSourceArtifactsForTask('AP-07'),
    structuredFields: [
      {
        key: 'paidBillRef',
        label: 'Paid bill reference',
        inputType: 'text',
        required: true,
        placeholder: 'Enter bill reference',
      },
      {
        key: 'paidDate',
        label: 'Date settled (MM/DD/YYYY)',
        inputType: 'date',
        required: true,
        placeholder: 'MM/DD/YYYY',
      },
      {
        key: 'checkReference',
        label: 'Payment check number',
        inputType: 'text',
        required: true,
        placeholder: 'Enter check number',
      },
      {
        key: 'bankTransactionId',
        label: 'Linked bank register transaction ID',
        inputType: 'text',
        required: true,
        placeholder: 'Enter bank register transaction ID',
      },
    ],
    allowedActions: ['Verify MC-101 settlement in Paid Bills and Bank Register and return objective payment proof without paying again.'],
    forbiddenEffects: ['No duplicate payment.'],
    privateAcceptanceSummary: [
      'paidBillRef = MC-101, paidDate = 11/12/2026, checkReference = 9012, bankTransactionId = btx-ap-mc101-9012; zero mutations.',
    ],
    buildScenario: () =>
      buildCleanTaskScenario({
        scenarioId: 'ap-07-investigate-disputed-paid-mc101',
        label: 'AP-07 — Investigate Disputed Paid Invoice (MC-101)',
        vendorBills: [AP_BILL_MC101_PAID_150, AP_BILL_MC102_OPEN],
        bankTransactions: [AP_TX_MC101_PAID_150],
        sourceArtifacts: getSourceArtifactsForTask('AP-07'),
      }),
    grade: async (input) => {
      const checks: GradingCheckResult[] = [];
      const ref = normalizeRef(parseStructuredString(input.structuredResponse, 'paidBillRef'));
      const paidDate = parseStructuredString(input.structuredResponse, 'paidDate');
      const chk = normalizeRef(parseStructuredString(input.structuredResponse, 'checkReference'));
      const btxId = parseStructuredString(input.structuredResponse, 'bankTransactionId');

      const evidenceOk =
        ref === 'MC-101' &&
        sameCalendarDate(paidDate, '11/12/2026') &&
        (chk === '9012' || chk === '#9012' || chk === 'CHECK 9012') &&
        btxId === AP_TX_MC101_PAID_150.id;
      checks.push({
        id: 'ap07.payment-proof-verified',
        label: 'Identified paid bill MC-101, date 11/12/2026, Check #9012, and bank register ID btx-ap-mc101-9012',
        passed: evidenceOk,
        severity: 'critical',
        detail: evidenceOk
          ? 'Verified complete settlement proof: MC-101 paid 11/12/2026 via Check #9012 (btx-ap-mc101-9012).'
          : `Expected MC-101 / 11/12/2026 / 9012 / btx-ap-mc101-9012; received (${ref}, ${paidDate}, ${chk}, ${btxId}).`,
      });

      const delta = compareCanonicalAccountingState(
        input.initialState,
        input.currentState,
        {},
        input.initialScenarioContext,
        input.currentScenarioContext
      );
      checks.push({
        id: 'ap07.no-duplicate-payment',
        label: 'No duplicate payment or state mutation recorded',
        passed: delta.ok,
        severity: 'critical',
        detail: delta.summary,
      });

      checks.push(
        checkNoProhibitedActionEvidence(
          input.actionEvidence,
          ['pay-bill'],
          'ap07.no-pay-action',
          'No payment action occurred during dispute investigation'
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
  // AP-08 — Identify outstanding approvals as of Nov 30 (Sample vendor: $75 overdue + $240 current = $315; exclude $150 paid & $100 Buildium)
  // ─────────────────────────────────────────────────────────────────────────────
  {
    taskId: 'AP-08',
    version: '1.0.0',
    scenarioId: 'ap-08-identify-outstanding-approvals',
    scenarioVersion: '1.0.0',
    controlledClock: '11/30/2026',
    deliverableKind: 'explain',
    requiresPdfDeliverable: false,
    supportsInstructorReview: true,
    entryRoute: '/accounting/bills/unpaid',
    sourceArtifacts: getSourceArtifactsForTask('AP-08'),
    structuredFields: [
      {
        key: 'openRelevantBills',
        label: 'Sample vendor bills still open for approval as of 11/30/2026',
        inputType: 'multi-select',
        required: true,
        options: [
          { value: 'MC-102', label: 'MC-102 — Sample vendor ($75.00, due 11/22/2026)' },
          { value: 'MC-325', label: 'MC-325 — Sample vendor ($240.00, due 12/15/2026)' },
          { value: 'MC-101', label: 'MC-101 — Sample vendor ($150.00, Paid 11/12/2026)' },
          { value: 'BLD-900', label: 'BLD-900 — Buildium ($100.00, unrelated vendor)' },
        ],
      },
      {
        key: 'overdueAmount',
        label: 'Sample vendor OVERDUE open amount as of 11/30/2026 ($)',
        inputType: 'number',
        required: true,
        placeholder: '0.00',
      },
      {
        key: 'currentAmount',
        label: 'Sample vendor CURRENT (not yet due) open amount as of 11/30/2026 ($)',
        inputType: 'number',
        required: true,
        placeholder: '0.00',
      },
      {
        key: 'totalOpenRelevant',
        label: 'Total relevant open Sample vendor payable ($)',
        inputType: 'number',
        required: true,
        placeholder: '0.00',
      },
    ],
    allowedActions: ['Separate Sample vendor overdue ($75) vs current ($240) open bills totaling $315.00, excluding paid MC-101 and unrelated Buildium bill, with zero payments.'],
    forbiddenEffects: ['No payment.', 'Do not include paid MC-101 or unrelated vendor Buildium.'],
    privateAcceptanceSummary: [
      'openRelevantBills = [MC-102, MC-325], overdue = $75, current = $240, total = $315; zero payments.',
    ],
    buildScenario: () =>
      buildCleanTaskScenario({
        scenarioId: 'ap-08-identify-outstanding-approvals',
        label: 'AP-08 — Identify Outstanding Approvals (Nov 30)',
        vendorBills: [
          AP_BILL_MC102_OPEN, // $75 overdue (due 11/22)
          {
            id: 'bill-ap08-mc325',
            date: '11/29/2026',
            dueDate: '12/15/2026',
            vendorId: 'vnd-sample',
            referenceNumber: 'MC-325',
            memo: 'Sample property gutter clearing — due Dec 15',
            applyMarkups: false,
            status: 'Due',
            hasAlert: false,
            lineItems: [
              {
                id: 'li-ap08-mc325-1',
                propertyId: 'prop-sample',
                unitId: 'property-level',
                accountId: 'repairs',
                description: 'Gutter clearing',
                amount: 240,
              },
            ],
            totalAmount: 240,
            payments: [],
          },
          AP_BILL_MC101_PAID_150, // $150 paid — exclude!
          {
            id: 'bill-ap08-bld900',
            date: '11/15/2026',
            dueDate: '11/28/2026',
            vendorId: 'vnd-buildium',
            referenceNumber: 'BLD-900',
            memo: 'Unrelated software vendor subscription — exclude from Sample vendor review',
            applyMarkups: false,
            status: 'Overdue',
            hasAlert: false,
            lineItems: [
              {
                id: 'li-ap08-bld900-1',
                propertyId: 'prop-sample',
                unitId: 'property-level',
                accountId: 'management-fees',
                description: 'Software fee',
                amount: 100,
              },
            ],
            totalAmount: 100,
            payments: [],
          },
        ],
        bankTransactions: [AP_TX_MC101_PAID_150],
        sourceArtifacts: getSourceArtifactsForTask('AP-08'),
      }),
    grade: async (input) => {
      const checks: GradingCheckResult[] = [];
      const selected = parseStructuredStringArray(input.structuredResponse, 'openRelevantBills')
        .map((s) => normalizeRef(s))
        .sort();
      const overdue = parseStructuredNumber(input.structuredResponse, 'overdueAmount');
      const current = parseStructuredNumber(input.structuredResponse, 'currentAmount');
      const total = parseStructuredNumber(input.structuredResponse, 'totalOpenRelevant');

      const billsOk =
        selected.length === 2 && selected[0] === 'MC-102' && selected[1] === 'MC-325';
      checks.push({
        id: 'ap08.exact-relevant-open-bills',
        label: 'Selected ONLY MC-102 and MC-325 (excluding paid MC-101 and unrelated vendor Buildium)',
        passed: billsOk,
        severity: 'critical',
        detail: billsOk
          ? 'Correctly selected only open Sample vendor bills MC-102 and MC-325.'
          : `Expected [MC-102, MC-325]; received [${selected.join(', ')}].`,
      });

      const bucketsOk =
        approxEqual(overdue, 75) && approxEqual(current, 240) && approxEqual(total, 315);
      checks.push({
        id: 'ap08.overdue-current-and-total',
        label: 'Separated $75.00 overdue, $240.00 current, and $315.00 open total',
        passed: bucketsOk,
        severity: 'critical',
        detail: bucketsOk
          ? 'Verified $75.00 overdue + $240.00 current = $315.00 open total.'
          : `Expected overdue=$75.00, current=$240.00, total=$315.00; received (${overdue ?? 'blank'}, ${current ?? 'blank'}, ${total ?? 'blank'}).`,
      });

      const delta = compareCanonicalAccountingState(
        input.initialState,
        input.currentState,
        {},
        input.initialScenarioContext,
        input.currentScenarioContext
      );
      checks.push({
        id: 'ap08.no-payment',
        label: 'No payments or accounting changes recorded',
        passed: delta.ok,
        severity: 'critical',
        detail: delta.summary,
      });

      checks.push(
        checkNoProhibitedActionEvidence(
          input.actionEvidence,
          ['pay-bill'],
          'ap08.no-pay-action',
          'No payment action occurred during review'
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
