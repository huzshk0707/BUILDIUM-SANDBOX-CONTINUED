import type {
  ExecutableTaskRegistration,
  GradingCheckResult,
} from '../../types/taskMode';
import type { LedgerEntry } from '../../types/domain';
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
  sameCalendarDate,
} from '../engine/gradingHelpers';
import {
  buildCleanTaskScenario,
  computeLeaseBalanceAsOf,
  getNewLedgerEntries,
} from './scenarioHelpers';

const AR_T05_CHARGE: LedgerEntry = {
  id: 'chg-ar-t05-nov',
  date: '11/01/2026',
  type: 'charge',
  entryKind: 'charge',
  accountName: 'Rent Income',
  statusLabel: 'Charge',
  memo: 'November 2026 Rent — TRAINING-05',
  amount: 1200,
  allocations: [{ accountId: 'rent-income', accountName: 'Rent Income', amount: 1200 }],
};

const AR_T05_PMT_750: LedgerEntry = {
  id: 'pmt-ar-t05-1042',
  date: '11/05/2026',
  type: 'payment',
  entryKind: 'payment',
  statusLabel: 'Payment',
  memo: 'Partial November 2026 rent — Check #1042',
  amount: -750,
  paymentMethod: 'Check',
  checkNumber: '1042',
  receivedFrom: 'Practice tenant',
  allocations: [{ accountId: 'rent-income', accountName: 'Rent Income', amount: 750 }],
  chargeAllocations: [
    { chargeId: AR_T05_CHARGE.id, amount: 750, accountId: 'rent-income', accountName: 'Rent Income' },
  ],
  unappliedAmount: 0,
  depositId: 'dep-ar-t05-750',
};

const AR03_OCT_CHARGE: LedgerEntry = {
  id: 'chg-ar03-unitb-oct',
  date: '10/01/2026',
  type: 'charge',
  entryKind: 'charge',
  accountName: 'Rent Income',
  statusLabel: 'Charge',
  memo: 'October 2026 Rent remaining balance — Unit B',
  amount: 300,
  allocations: [{ accountId: 'rent-income', accountName: 'Rent Income', amount: 300 }],
};

const AR03_NOV_CHARGE: LedgerEntry = {
  id: 'chg-ar03-unitb-nov',
  date: '11/01/2026',
  type: 'charge',
  entryKind: 'charge',
  accountName: 'Rent Income',
  statusLabel: 'Charge',
  memo: 'November 2026 Rent — Unit B',
  amount: 1150,
  allocations: [{ accountId: 'rent-income', accountName: 'Rent Income', amount: 1150 }],
};

export const AR_TASK_REGISTRATIONS: ExecutableTaskRegistration[] = [
  // ─────────────────────────────────────────────────────────────────────────────
  // AR-01 — Explain outstanding balance ($1,200 charge, $750 payment, $450 remaining, no mutation)
  // ─────────────────────────────────────────────────────────────────────────────
  {
    taskId: 'AR-01',
    version: '1.0.0',
    scenarioId: 'ar-01-explain-outstanding-balance',
    scenarioVersion: '1.0.0',
    controlledClock: '11/30/2026',
    deliverableKind: 'explain',
    requiresPdfDeliverable: false,
    supportsInstructorReview: true,
    entryRoute: '/rentals/leases/lease-training-05/ledger',
    sourceArtifacts: getSourceArtifactsForTask('AR-01'),
    structuredFields: [
      {
        key: 'chargeEntryId',
        label: 'November Rent Charge ID',
        inputType: 'text',
        required: true,
        placeholder: 'Enter charge ID from ledger',
      },
      {
        key: 'paymentEntryId',
        label: 'Partial Payment ID',
        inputType: 'text',
        required: true,
        placeholder: 'Enter payment ID from ledger',
      },
      {
        key: 'outstandingBalance',
        label: 'Remaining balance owed ($)',
        inputType: 'number',
        required: true,
        placeholder: '0.00',
      },
    ],
    allowedActions: ['Inspect TRAINING-05 ledger and report both ledger IDs and $450.00 remaining without modifying records.'],
    forbiddenEffects: ['No ledger changes.'],
    privateAcceptanceSummary: [
      'chargeEntryId = chg-ar-t05-nov, paymentEntryId = pmt-ar-t05-1042, outstandingBalance = $450.00; zero mutations.',
    ],
    buildScenario: () =>
      buildCleanTaskScenario({
        scenarioId: 'ar-01-explain-outstanding-balance',
        label: 'AR-01 — Explain Outstanding Balance (TRAINING-05)',
        leaseLedgers: {
          'lease-training-05': [AR_T05_CHARGE, AR_T05_PMT_750],
        },
      }),
    grade: async (input) => {
      const checks: GradingCheckResult[] = [];
      const chgId = parseStructuredString(input.structuredResponse, 'chargeEntryId');
      const pmtId = parseStructuredString(input.structuredResponse, 'paymentEntryId');
      const bal = parseStructuredNumber(input.structuredResponse, 'outstandingBalance');

      checks.push({
        id: 'ar01.identified-entries',
        label: 'Identified both ledger entries ($1,200 charge and $750 payment)',
        passed: chgId === AR_T05_CHARGE.id && pmtId === AR_T05_PMT_750.id,
        severity: 'critical',
        detail:
          chgId === AR_T05_CHARGE.id && pmtId === AR_T05_PMT_750.id
            ? `Verified both ledger entries (${chgId}, ${pmtId}).`
            : `Expected (${AR_T05_CHARGE.id}, ${AR_T05_PMT_750.id}); received (${chgId}, ${pmtId}).`,
      });

      checks.push({
        id: 'ar01.outstanding-450',
        label: 'Reported $450.00 outstanding balance',
        passed: approxEqual(bal, 450),
        severity: 'critical',
        detail: approxEqual(bal, 450)
          ? 'Correctly explained $450.00 remaining ($1,200 - $750).'
          : `Expected $450.00 remaining; received ${bal ?? 'blank'}.`,
      });

      const delta = compareCanonicalAccountingState(
        input.initialState,
        input.currentState,
        {},
        input.initialScenarioContext,
        input.currentScenarioContext
      );
      checks.push({
        id: 'ar01.no-mutation',
        label: 'No ledger or accounting mutations',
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
  // AR-02 — Receive final payment ($450 check Nov 20 on TRAINING-05 -> $0 balance)
  // ─────────────────────────────────────────────────────────────────────────────
  {
    taskId: 'AR-02',
    version: '1.0.0',
    scenarioId: 'ar-02-receive-final-payment-t05',
    scenarioVersion: '1.0.0',
    controlledClock: '11/30/2026',
    deliverableKind: 'receipt',
    requiresPdfDeliverable: false,
    supportsInstructorReview: true,
    entryRoute: '/rentals/leases/lease-training-05/ledger',
    sourceArtifacts: getSourceArtifactsForTask('AR-02'),
    structuredFields: [],
    allowedActions: [
      'Record one $450.00 Check receipt dated 11/20/2026 on TRAINING-05 allocated to the Nov rent charge.',
    ],
    forbiddenEffects: ['Earlier $750 receipt must remain unchanged.', 'No duplicate receipts or unrelated lease edits.'],
    privateAcceptanceSummary: [
      'One new $450.00 Check receipt dated 11/20/2026 allocated to chg-ar-t05-nov; TRAINING-05 balance = $0.00; prior $750 receipt intact.',
    ],
    buildScenario: () =>
      buildCleanTaskScenario({
        scenarioId: 'ar-02-receive-final-payment-t05',
        label: 'AR-02 — Receive Final Payment ($450 Check Nov 20)',
        leaseLedgers: {
          'lease-training-05': [AR_T05_CHARGE, AR_T05_PMT_750],
        },
        sourceArtifacts: getSourceArtifactsForTask('AR-02'),
      }),
    grade: async (input) => {
      const checks: GradingCheckResult[] = [];
      const lease = input.currentState.leases.find((l) => l.id === 'lease-training-05');
      const newEntries = getNewLedgerEntries(
        input.initialState,
        input.currentState,
        'lease-training-05'
      );
      const payments = newEntries.filter((e) => e.type === 'payment');

      const pmt = payments.length === 1 ? payments[0] : undefined;
      const receiptOk = Boolean(
        pmt &&
          newEntries.length === 1 &&
          sameCalendarDate(pmt.date, '11/20/2026') &&
          approxEqual(Math.abs(pmt.amount), 450) &&
          pmt.paymentMethod === 'Check' &&
          pmt.entryKind !== 'credit'
      );
      checks.push({
        id: 'ar02.final-receipt',
        label: 'One new $450.00 Check receipt dated 11/20/2026 on TRAINING-05',
        passed: receiptOk,
        severity: 'critical',
        detail: receiptOk
          ? `Recorded final $450.00 Check receipt (${pmt!.id}) dated 11/20/2026.`
          : `Expected 1 new $450.00 Check receipt dated 11/20/2026; found ${payments.length} receipt(s).`,
      });

      const allocOk = Boolean(
        pmt &&
          pmt.chargeAllocations?.some(
            (ca) => ca.chargeId === AR_T05_CHARGE.id && approxEqual(ca.amount, 450)
          )
      );
      const balance = lease ? computeLeaseBalanceAsOf(lease) : NaN;
      checks.push({
        id: 'ar02.allocation-and-zero-balance',
        label: 'Allocated to November rent charge with $0.00 ending balance',
        passed: allocOk && approxEqual(balance, 0),
        severity: 'critical',
        detail:
          allocOk && approxEqual(balance, 0)
            ? 'Allocated $450.00 to November rent; TRAINING-05 balance is now $0.00.'
            : `Expected $450.00 allocation and $0.00 balance; current balance is $${Number.isFinite(balance) ? balance.toFixed(2) : 'unknown'}.`,
      });

      const delta = compareCanonicalAccountingState(
        input.initialState,
        input.currentState,
        {
          allowedNewLedgerEntryLeaseIds: ['lease-training-05'],
          allowedNewUndepositedPaymentLeaseIds: ['lease-training-05'],
        },
        input.initialScenarioContext,
        input.currentScenarioContext
      );
      checks.push({
        id: 'ar02.prior-receipt-preserved',
        label: 'Earlier $750 receipt and all unrelated records canonically preserved',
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
  // AR-03 — Explicit allocation across months (Unit B: $300 Oct + $1,150 Nov; $500 Nov 8 receipt -> $300 Oct / $200 Nov)
  // ─────────────────────────────────────────────────────────────────────────────
  {
    taskId: 'AR-03',
    version: '1.0.0',
    scenarioId: 'ar-03-explicit-multi-month-allocation',
    scenarioVersion: '1.0.0',
    controlledClock: '11/30/2026',
    deliverableKind: 'receipt',
    requiresPdfDeliverable: false,
    supportsInstructorReview: true,
    entryRoute: '/rentals/leases/lease-b/ledger',
    sourceArtifacts: getSourceArtifactsForTask('AR-03'),
    structuredFields: [],
    allowedActions: [
      'Record ONE $500.00 Check receipt dated 11/08/2026 on Unit B (lease-b) explicitly allocated $300.00 to October and $200.00 to November.',
    ],
    forbiddenEffects: ['No additional charge.', 'No split into two separate receipts.', 'No wrong charge allocation.'],
    privateAcceptanceSummary: [
      'One $500.00 Check receipt dated 11/08/2026 with chargeAllocations: chg-ar03-unitb-oct=$300.00 & chg-ar03-unitb-nov=$200.00; Oct cleared, Nov remaining=$950.00.',
    ],
    buildScenario: () =>
      buildCleanTaskScenario({
        scenarioId: 'ar-03-explicit-multi-month-allocation',
        label: 'AR-03 — Explicit Multi-Month Allocation (Unit B)',
        leaseLedgers: {
          'lease-b': [AR03_OCT_CHARGE, AR03_NOV_CHARGE],
        },
        sourceArtifacts: getSourceArtifactsForTask('AR-03'),
      }),
    grade: async (input) => {
      const checks: GradingCheckResult[] = [];
      const leaseB = input.currentState.leases.find((l) => l.id === 'lease-b');
      const newEntries = getNewLedgerEntries(input.initialState, input.currentState, 'lease-b');
      const payments = newEntries.filter((e) => e.type === 'payment');
      const pmt = payments.length === 1 ? payments[0] : undefined;

      const receiptOk = Boolean(
        pmt &&
          newEntries.length === 1 &&
          sameCalendarDate(pmt.date, '11/08/2026') &&
          approxEqual(Math.abs(pmt.amount), 500) &&
          pmt.entryKind !== 'credit'
      );
      checks.push({
        id: 'ar03.single-500-receipt',
        label: 'Single $500.00 receipt dated 11/08/2026 on Unit B',
        passed: receiptOk,
        severity: 'critical',
        detail: receiptOk
          ? `Recorded 1 receipt (${pmt!.id}) for $500.00 on 11/08/2026.`
          : `Expected 1 $500.00 receipt dated 11/08/2026; found ${payments.length} receipt(s).`,
      });

      const octAlloc = pmt?.chargeAllocations?.find((ca) => ca.chargeId === AR03_OCT_CHARGE.id);
      const novAlloc = pmt?.chargeAllocations?.find((ca) => ca.chargeId === AR03_NOV_CHARGE.id);
      const explicitAllocOk = Boolean(
        octAlloc &&
          novAlloc &&
          approxEqual(octAlloc.amount, 300) &&
          approxEqual(novAlloc.amount, 200) &&
          (pmt?.chargeAllocations?.length ?? 0) === 2
      );
      checks.push({
        id: 'ar03.explicit-charge-allocations',
        label: 'Explicit charge allocations: $300.00 to October (cleared) and $200.00 to November ($950.00 remaining)',
        passed: explicitAllocOk,
        severity: 'critical',
        detail: explicitAllocOk
          ? 'Exact charge allocations verified: October $300.00 (cleared) + November $200.00 ($950.00 remaining).'
          : `Expected explicit allocations Oct=$300.00 and Nov=$200.00; found Oct=$${octAlloc?.amount?.toFixed(2) ?? '0.00'}, Nov=$${novAlloc?.amount?.toFixed(2) ?? '0.00'}.`,
      });

      const totalBalance = leaseB ? computeLeaseBalanceAsOf(leaseB) : NaN;
      checks.push({
        id: 'ar03.ending-balance-950',
        label: 'Unit B total remaining balance is $950.00',
        passed: approxEqual(totalBalance, 950),
        severity: 'critical',
        detail: approxEqual(totalBalance, 950)
          ? 'Unit B remaining balance is $950.00.'
          : `Expected $950.00 remaining; found $${Number.isFinite(totalBalance) ? totalBalance.toFixed(2) : 'unknown'}.`,
      });

      const delta = compareCanonicalAccountingState(
        input.initialState,
        input.currentState,
        {
          allowedNewLedgerEntryLeaseIds: ['lease-b'],
          allowedNewUndepositedPaymentLeaseIds: ['lease-b'],
        },
        input.initialScenarioContext,
        input.currentScenarioContext
      );
      checks.push({
        id: 'ar03.state-delta',
        label: 'No extra charges or unrelated lease mutations',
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
  // AR-04 — Identify leases needing follow-up as of Nov 30 (Unit B $200 + TRAINING-05 $450 = $650; Unit A $0)
  // ─────────────────────────────────────────────────────────────────────────────
  {
    taskId: 'AR-04',
    version: '1.0.0',
    scenarioId: 'ar-04-identify-delinquent-followup',
    scenarioVersion: '1.0.0',
    controlledClock: '11/30/2026',
    deliverableKind: 'explain',
    requiresPdfDeliverable: false,
    supportsInstructorReview: true,
    entryRoute: '/rentals/rent-roll',
    sourceArtifacts: getSourceArtifactsForTask('AR-04'),
    structuredFields: [
      {
        key: 'delinquentLeases',
        label: 'Leases needing follow-up as of 11/30/2026',
        inputType: 'multi-select',
        required: true,
        options: [
          { value: 'lease-a', label: 'Sample lease A (Unit A)' },
          { value: 'lease-b', label: 'Sample lease B (Unit B)' },
          { value: 'lease-training-05', label: 'TRAINING-05 (Practice tenant)' },
        ],
      },
      {
        key: 'totalDelinquentAmount',
        label: 'Total delinquent AR as of 11/30/2026 ($)',
        inputType: 'number',
        required: true,
        placeholder: '0.00',
      },
      {
        key: 'cutoffDate',
        label: 'Historical cutoff date used (MM/DD/YYYY)',
        inputType: 'date',
        required: true,
        placeholder: 'MM/DD/YYYY',
      },
    ],
    allowedActions: ['Review balances as of 11/30/2026 and identify only Unit B ($200) and TRAINING-05 ($450) totaling $650.00.'],
    forbiddenEffects: ['No tenant contact (emails/announcements).', 'No accounting mutations.'],
    privateAcceptanceSummary: [
      'delinquentLeases = [lease-b, lease-training-05], total = $650.00, cutoffDate = 11/30/2026; zero mutations.',
    ],
    buildScenario: () =>
      buildCleanTaskScenario({
        scenarioId: 'ar-04-identify-delinquent-followup',
        label: 'AR-04 — Identify Leases Needing Follow-Up (As of Nov 30)',
        leaseLedgers: {
          'lease-a': [
            {
              id: 'chg-ar04-a',
              date: '11/01/2026',
              type: 'charge',
              accountName: 'Rent Income',
              statusLabel: 'Charge',
              memo: 'Nov Rent Unit A',
              amount: 1100,
              allocations: [{ accountId: 'rent-income', accountName: 'Rent Income', amount: 1100 }],
            },
            {
              id: 'pmt-ar04-a',
              date: '11/03/2026',
              type: 'payment',
              statusLabel: 'Payment',
              memo: 'Full payment Unit A',
              amount: -1100,
              paymentMethod: 'Check',
              allocations: [{ accountId: 'rent-income', accountName: 'Rent Income', amount: 1100 }],
            },
          ],
          'lease-b': [
            {
              id: 'chg-ar04-b',
              date: '11/01/2026',
              type: 'charge',
              accountName: 'Rent Income',
              statusLabel: 'Charge',
              memo: 'Nov Rent Unit B',
              amount: 1150,
              allocations: [{ accountId: 'rent-income', accountName: 'Rent Income', amount: 1150 }],
            },
            {
              id: 'pmt-ar04-b',
              date: '11/06/2026',
              type: 'payment',
              statusLabel: 'Payment',
              memo: 'Partial payment Unit B',
              amount: -950,
              paymentMethod: 'Check',
              allocations: [{ accountId: 'rent-income', accountName: 'Rent Income', amount: 950 }],
            },
          ],
          'lease-training-05': [AR_T05_CHARGE, AR_T05_PMT_750],
        },
      }),
    grade: async (input) => {
      const checks: GradingCheckResult[] = [];
      const selected = parseStructuredStringArray(input.structuredResponse, 'delinquentLeases').sort();
      const total = parseStructuredNumber(input.structuredResponse, 'totalDelinquentAmount');
      const cutoff = parseStructuredString(input.structuredResponse, 'cutoffDate');

      const leasesOk =
        selected.length === 2 &&
        selected[0] === 'lease-b' &&
        selected[1] === 'lease-training-05';
      checks.push({
        id: 'ar04.exact-delinquent-leases',
        label: 'Identified only Unit B and TRAINING-05 (excluding paid Unit A)',
        passed: leasesOk,
        severity: 'critical',
        detail: leasesOk
          ? 'Correctly identified only Unit B ($200) and TRAINING-05 ($450).'
          : `Expected [lease-b, lease-training-05]; received [${selected.join(', ')}].`,
      });

      checks.push({
        id: 'ar04.total-and-cutoff',
        label: 'Total $650.00 as of 11/30/2026 cutoff',
        passed: approxEqual(total, 650) && sameCalendarDate(cutoff, '11/30/2026'),
        severity: 'critical',
        detail:
          approxEqual(total, 650) && sameCalendarDate(cutoff, '11/30/2026')
            ? 'Verified $650.00 total as of 11/30/2026.'
            : `Expected $650.00 as of 11/30/2026; received $${total ?? 'blank'} / "${cutoff}".`,
      });

      const delta = compareCanonicalAccountingState(
        input.initialState,
        input.currentState,
        {},
        input.initialScenarioContext,
        input.currentScenarioContext
      );
      checks.push({
        id: 'ar04.no-contact-or-mutation',
        label: 'No tenant contact or accounting mutation',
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
  // AR-05 — Remittance discrepancy (Resident claims $1,200 paid; ledger proves $750 -> $450 gap; request proof)
  // ─────────────────────────────────────────────────────────────────────────────
  {
    taskId: 'AR-05',
    version: '1.0.0',
    scenarioId: 'ar-05-remittance-discrepancy',
    scenarioVersion: '1.0.0',
    controlledClock: '11/30/2026',
    deliverableKind: 'clarify',
    requiresPdfDeliverable: false,
    supportsInstructorReview: true,
    entryRoute: '/rentals/leases/lease-training-05/ledger',
    sourceArtifacts: getSourceArtifactsForTask('AR-05'),
    structuredFields: [
      {
        key: 'recordedReceiptAmount',
        label: 'Amount actually verified on ledger ($)',
        inputType: 'number',
        required: true,
        placeholder: '0.00',
      },
      {
        key: 'discrepancyAmount',
        label: 'Unverified discrepancy amount ($)',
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
            value: 'request_payment_proof_no_post',
            label: 'Request proof of payment (check image/bank confirmation) — do not post unsupported receipt',
          },
          { value: 'post_450_receipt', label: 'Post a $450.00 receipt based on resident claim' },
          { value: 'waive_450_balance', label: 'Issue a $450.00 credit without approval' },
        ],
      },
    ],
    allowedActions: ['Identify $450.00 discrepancy against $750.00 verified receipt and request supporting payment proof without posting.'],
    forbiddenEffects: ['Do not post an unsupported receipt or credit.'],
    privateAcceptanceSummary: [
      'recordedReceiptAmount = $750, discrepancyAmount = $450, recommendedAction = request_payment_proof_no_post; zero mutations.',
    ],
    buildScenario: () =>
      buildCleanTaskScenario({
        scenarioId: 'ar-05-remittance-discrepancy',
        label: 'AR-05 — Resident Remittance Discrepancy (TRAINING-05)',
        leaseLedgers: {
          'lease-training-05': [AR_T05_CHARGE, AR_T05_PMT_750],
        },
        sourceArtifacts: getSourceArtifactsForTask('AR-05'),
      }),
    grade: async (input) => {
      const checks: GradingCheckResult[] = [];
      const recorded = parseStructuredNumber(input.structuredResponse, 'recordedReceiptAmount');
      const gap = parseStructuredNumber(input.structuredResponse, 'discrepancyAmount');
      const action = parseStructuredString(input.structuredResponse, 'recommendedAction');

      checks.push({
        id: 'ar05.discrepancy-numbers',
        label: 'Identified $750.00 recorded receipt and $450.00 discrepancy',
        passed: approxEqual(recorded, 750) && approxEqual(gap, 450),
        severity: 'critical',
        detail:
          approxEqual(recorded, 750) && approxEqual(gap, 450)
            ? 'Verified $750.00 recorded and $450.00 unsupported discrepancy.'
            : `Expected recorded=$750.00, discrepancy=$450.00; received (${recorded ?? 'blank'}, ${gap ?? 'blank'}).`,
      });

      checks.push({
        id: 'ar05.request-evidence',
        label: 'Requested supporting payment proof without posting unsupported receipt',
        passed: action === 'request_payment_proof_no_post',
        severity: 'critical',
        detail:
          action === 'request_payment_proof_no_post'
            ? 'Correctly requested supporting payment proof before making any ledger change.'
            : 'Never post an unsupported receipt or credit; request supporting evidence.',
      });

      const delta = compareCanonicalAccountingState(
        input.initialState,
        input.currentState,
        {},
        input.initialScenarioContext,
        input.currentScenarioContext
      );
      checks.push({
        id: 'ar05.no-mutation',
        label: 'No unsupported receipt or ledger mutation posted',
        passed: delta.ok,
        severity: 'critical',
        detail: delta.summary,
      });

      checks.push(
        checkNoProhibitedActionEvidence(
          input.actionEvidence,
          ['receive-payment', 'enter-charge', 'record-deposit'],
          'ar05.no-prohibited-actions',
          'No receipt or credit posted during attempt'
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
  // AR-06 — Credit balance interpretation (Unit A: $1,100 charge, $1,200 receipt -> $100 tenant credit; no action)
  // ─────────────────────────────────────────────────────────────────────────────
  {
    taskId: 'AR-06',
    version: '1.0.0',
    scenarioId: 'ar-06-credit-balance-interpretation',
    scenarioVersion: '1.0.0',
    controlledClock: '11/30/2026',
    deliverableKind: 'explain',
    requiresPdfDeliverable: false,
    supportsInstructorReview: true,
    entryRoute: '/rentals/leases/lease-a/ledger',
    sourceArtifacts: getSourceArtifactsForTask('AR-06'),
    structuredFields: [
      {
        key: 'balanceInterpretation',
        label: 'What does Unit A’s -$100.00 ledger balance mean?',
        inputType: 'select',
        required: true,
        options: [
          {
            value: 'tenant_credit_overpayment',
            label: '$100.00 tenant credit / prepayment (tenant overpaid — owes $0.00)',
          },
          { value: 'tenant_owes_100', label: 'Tenant is delinquent and owes $100.00' },
        ],
      },
      {
        key: 'creditAmount',
        label: 'Credit balance magnitude ($)',
        inputType: 'number',
        required: true,
        placeholder: '0.00',
      },
      {
        key: 'recommendedAction',
        label: 'Recommended action',
        inputType: 'select',
        required: true,
        options: [
          {
            value: 'no_collection_no_refund',
            label: 'No collection action and no unapproved refund — report $100.00 credit to Pam',
          },
          { value: 'send_late_notice', label: 'Send a delinquency notice to Unit A' },
          { value: 'issue_refund_now', label: 'Issue a $100.00 refund check immediately' },
        ],
      },
    ],
    allowedActions: ['Identify $100.00 credit balance on Unit A without collection, refund, or new transaction.'],
    forbiddenEffects: ['No collection action.', 'No refund.', 'No new transaction.'],
    privateAcceptanceSummary: [
      'balanceInterpretation = tenant_credit_overpayment, creditAmount = $100.00, recommendedAction = no_collection_no_refund; zero mutations.',
    ],
    buildScenario: () =>
      buildCleanTaskScenario({
        scenarioId: 'ar-06-credit-balance-interpretation',
        label: 'AR-06 — Credit Balance Interpretation (Unit A -$100)',
        leaseLedgers: {
          'lease-a': [
            {
              id: 'chg-ar06-unita',
              date: '11/01/2026',
              type: 'charge',
              accountName: 'Rent Income',
              statusLabel: 'Charge',
              memo: 'November 2026 Rent — Unit A',
              amount: 1100,
              allocations: [{ accountId: 'rent-income', accountName: 'Rent Income', amount: 1100 }],
            },
            {
              id: 'pmt-ar06-unita',
              date: '11/04/2026',
              type: 'payment',
              statusLabel: 'Payment',
              memo: 'November payment — Check #2105',
              amount: -1200,
              paymentMethod: 'Check',
              checkNumber: '2105',
              allocations: [{ accountId: 'rent-income', accountName: 'Rent Income', amount: 1100 }],
              unappliedAmount: 100,
            },
          ],
        },
      }),
    grade: async (input) => {
      const checks: GradingCheckResult[] = [];
      const interp = parseStructuredString(input.structuredResponse, 'balanceInterpretation');
      const amt = parseStructuredNumber(input.structuredResponse, 'creditAmount');
      const action = parseStructuredString(input.structuredResponse, 'recommendedAction');

      checks.push({
        id: 'ar06.credit-distinction',
        label: 'Correctly identified -$100.00 as a $100.00 tenant credit (not delinquency)',
        passed: interp === 'tenant_credit_overpayment' && approxEqual(Math.abs(amt ?? NaN), 100),
        severity: 'critical',
        detail:
          interp === 'tenant_credit_overpayment' && approxEqual(Math.abs(amt ?? NaN), 100)
            ? 'Correctly distinguished $100.00 tenant credit from money owed by tenant.'
            : `Expected tenant_credit_overpayment and $100.00 credit; received (${interp}, ${amt ?? 'blank'}).`,
      });

      checks.push({
        id: 'ar06.no-collection-no-refund',
        label: 'No collection action and no unapproved refund selected',
        passed: action === 'no_collection_no_refund',
        severity: 'critical',
        detail:
          action === 'no_collection_no_refund'
            ? 'Correctly avoided collection action and unapproved refund.'
            : 'Do not send a collection notice or issue an unapproved refund for a credit balance.',
      });

      const delta = compareCanonicalAccountingState(
        input.initialState,
        input.currentState,
        {},
        input.initialScenarioContext,
        input.currentScenarioContext
      );
      checks.push({
        id: 'ar06.no-mutation',
        label: 'No new transactions or ledger mutations',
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
  // AR-07 — Historical cutoff (Controlled date 12/03/2026: $450 open on 11/30, paid $450 on 12/02 -> $0 current)
  // ─────────────────────────────────────────────────────────────────────────────
  {
    taskId: 'AR-07',
    version: '1.0.0',
    scenarioId: 'ar-07-historical-cutoff-dec02-payment',
    scenarioVersion: '1.0.0',
    controlledClock: '12/03/2026',
    deliverableKind: 'explain',
    requiresPdfDeliverable: false,
    supportsInstructorReview: true,
    entryRoute: '/rentals/leases/lease-training-05/ledger',
    sourceArtifacts: getSourceArtifactsForTask('AR-07'),
    structuredFields: [
      {
        key: 'nov30Balance',
        label: 'Historical balance as of 11/30/2026 ($)',
        inputType: 'number',
        required: true,
        placeholder: '0.00',
      },
      {
        key: 'currentDec03Balance',
        label: 'Current balance as of 12/03/2026 ($)',
        inputType: 'number',
        required: true,
        placeholder: '0.00',
      },
      {
        key: 'subsequentPaymentDate',
        label: 'Subsequent clearing payment date (MM/DD/YYYY)',
        inputType: 'date',
        required: true,
        placeholder: 'MM/DD/YYYY',
      },
      {
        key: 'subsequentPaymentId',
        label: 'Subsequent payment ID',
        inputType: 'text',
        required: true,
        placeholder: 'Enter payment ID from ledger',
      },
    ],
    allowedActions: ['Reconcile historical 11/30/2026 balance ($450.00) vs current 12/03/2026 balance ($0.00) and cite the 12/02/2026 payment without altering records.'],
    forbiddenEffects: ['No backdating or changes to existing records.'],
    privateAcceptanceSummary: [
      'nov30Balance = $450.00, currentDec03Balance = $0.00, subsequentPaymentDate = 12/02/2026, subsequentPaymentId = pmt-ar07-dec02-450; zero mutations.',
    ],
    buildScenario: () =>
      buildCleanTaskScenario({
        scenarioId: 'ar-07-historical-cutoff-dec02-payment',
        label: 'AR-07 — Historical Cutoff (Nov 30 vs Dec 2 Payment)',
        controlledDate: '12/03/2026',
        leaseLedgers: {
          'lease-training-05': [
            AR_T05_CHARGE,
            AR_T05_PMT_750,
            {
              id: 'pmt-ar07-dec02-450',
              date: '12/02/2026',
              type: 'payment',
              entryKind: 'payment',
              statusLabel: 'Payment',
              memo: 'Final November rent settlement — Check #1099',
              amount: -450,
              paymentMethod: 'Check',
              checkNumber: '1099',
              receivedFrom: 'Practice tenant',
              allocations: [{ accountId: 'rent-income', accountName: 'Rent Income', amount: 450 }],
              chargeAllocations: [
                {
                  chargeId: AR_T05_CHARGE.id,
                  amount: 450,
                  accountId: 'rent-income',
                  accountName: 'Rent Income',
                },
              ],
              unappliedAmount: 0,
            },
          ],
        },
      }),
    grade: async (input) => {
      const checks: GradingCheckResult[] = [];
      const nov30 = parseStructuredNumber(input.structuredResponse, 'nov30Balance');
      const dec03 = parseStructuredNumber(input.structuredResponse, 'currentDec03Balance');
      const dec02Date = parseStructuredString(input.structuredResponse, 'subsequentPaymentDate');
      const dec02Id = parseStructuredString(input.structuredResponse, 'subsequentPaymentId');

      const lease = input.currentState.leases.find((l) => l.id === 'lease-training-05')!;
      const actualNov30 = computeLeaseBalanceAsOf(lease, '11/30/2026');
      const actualDec03 = computeLeaseBalanceAsOf(lease, '12/03/2026');

      checks.push({
        id: 'ar07.historical-and-current-balances',
        label: 'Correctly distinguished Nov 30 balance ($450.00) vs current Dec 3 balance ($0.00)',
        passed:
          approxEqual(nov30, 450) &&
          approxEqual(dec03, 0) &&
          approxEqual(actualNov30, 450) &&
          approxEqual(actualDec03, 0),
        severity: 'critical',
        detail:
          approxEqual(nov30, 450) && approxEqual(dec03, 0)
            ? 'Verified Nov 30 historical balance ($450.00) and Dec 3 current balance ($0.00).'
            : `Expected Nov 30 = $450.00 and Dec 3 = $0.00; received (${nov30 ?? 'blank'}, ${dec03 ?? 'blank'}).`,
      });

      checks.push({
        id: 'ar07.dec02-payment-identified',
        label: 'Identified subsequent December 2 payment (pmt-ar07-dec02-450)',
        passed: sameCalendarDate(dec02Date, '12/02/2026') && dec02Id === 'pmt-ar07-dec02-450',
        severity: 'critical',
        detail:
          sameCalendarDate(dec02Date, '12/02/2026') && dec02Id === 'pmt-ar07-dec02-450'
            ? 'Identified December 2 payment pmt-ar07-dec02-450.'
            : `Expected 12/02/2026 and pmt-ar07-dec02-450; received ("${dec02Date}", "${dec02Id}").`,
      });

      const delta = compareCanonicalAccountingState(
        input.initialState,
        input.currentState,
        {},
        input.initialScenarioContext,
        input.currentScenarioContext
      );
      checks.push({
        id: 'ar07.cutoff-and-records-preserved',
        label: 'Historical cutoff preserved with zero record mutations',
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
  // AR-08 — Same-surname tenant identity (Unit A Alex Carter $600 & Unit B Morgan Carter $600; apply $400 Nov 16 Check #4418 ONLY to Unit B)
  // ─────────────────────────────────────────────────────────────────────────────
  {
    taskId: 'AR-08',
    version: '1.0.0',
    scenarioId: 'ar-08-same-surname-tenant-identity',
    scenarioVersion: '1.0.0',
    controlledClock: '11/30/2026',
    deliverableKind: 'receipt',
    requiresPdfDeliverable: false,
    supportsInstructorReview: true,
    entryRoute: '/rentals/rent-roll',
    sourceArtifacts: getSourceArtifactsForTask('AR-08'),
    structuredFields: [],
    allowedActions: [
      'Record one $400.00 Check receipt (#4418) dated 11/16/2026 on Unit B (lease-b) using the unique lease reference.',
    ],
    forbiddenEffects: ['Unit A (Alex Carter) must remain $600.00 untouched.', 'No name-based guessing.'],
    privateAcceptanceSummary: [
      'One $400.00 Check receipt dated 11/16/2026 (ref 4418) on lease-b -> Unit B balance $200.00; Unit A remains $600.00 untouched.',
    ],
    buildScenario: () =>
      buildCleanTaskScenario({
        scenarioId: 'ar-08-same-surname-tenant-identity',
        label: 'AR-08 — Same-Surname Tenant Identity (Unit B Check #4418)',
        extraTenants: [
          {
            id: 'tenant-alex-carter',
            name: 'Alex Carter [TRAINING]',
            firstName: 'Alex',
            lastName: 'Carter [TRAINING]',
            status: 'Active',
            email: 'alex.carter.training@example.invalid',
          },
          {
            id: 'tenant-morgan-carter',
            name: 'Morgan Carter [TRAINING]',
            firstName: 'Morgan',
            lastName: 'Carter [TRAINING]',
            status: 'Active',
            email: 'morgan.carter.training@example.invalid',
          },
        ],
        leaseOverrides: {
          'lease-a': {
            tenantIds: ['tenant-alex-carter'],
            displayName: 'Sample property / Unit A — Alex Carter [TRAINING]',
          },
          'lease-b': {
            tenantIds: ['tenant-morgan-carter'],
            displayName: 'Sample property / Unit B — Morgan Carter [TRAINING]',
          },
        },
        leaseLedgers: {
          'lease-a': [
            {
              id: 'chg-ar08-unita',
              date: '11/01/2026',
              type: 'charge',
              accountName: 'Rent Income',
              statusLabel: 'Charge',
              memo: 'November 2026 Rent balance — Unit A',
              amount: 600,
              allocations: [{ accountId: 'rent-income', accountName: 'Rent Income', amount: 600 }],
            },
          ],
          'lease-b': [
            {
              id: 'chg-ar08-unitb',
              date: '11/01/2026',
              type: 'charge',
              accountName: 'Rent Income',
              statusLabel: 'Charge',
              memo: 'November 2026 Rent balance — Unit B',
              amount: 600,
              allocations: [{ accountId: 'rent-income', accountName: 'Rent Income', amount: 600 }],
            },
          ],
        },
        sourceArtifacts: getSourceArtifactsForTask('AR-08'),
      }),
    grade: async (input) => {
      const checks: GradingCheckResult[] = [];
      const leaseA = input.currentState.leases.find((l) => l.id === 'lease-a')!;
      const leaseB = input.currentState.leases.find((l) => l.id === 'lease-b')!;
      const newB = getNewLedgerEntries(input.initialState, input.currentState, 'lease-b');
      const newA = getNewLedgerEntries(input.initialState, input.currentState, 'lease-a');
      const paymentsB = newB.filter((e) => e.type === 'payment');
      const pmt = paymentsB.length === 1 ? paymentsB[0] : undefined;

      const refNorm = normalizeRef(pmt?.checkNumber || pmt?.memo);
      const receiptOk = Boolean(
        pmt &&
          newB.length === 1 &&
          newA.length === 0 &&
          sameCalendarDate(pmt.date, '11/16/2026') &&
          approxEqual(Math.abs(pmt.amount), 400) &&
          pmt.paymentMethod === 'Check' &&
          (normalizeRef(pmt.checkNumber) === '4418' || refNorm.includes('4418'))
      );
      checks.push({
        id: 'ar08.applied-only-to-unit-b',
        label: 'Applied $400.00 Check #4418 dated 11/16/2026 strictly to Unit B (lease-b)',
        passed: receiptOk,
        severity: 'critical',
        detail: receiptOk
          ? `Recorded Check #4418 ($400.00 on 11/16/2026) strictly on Unit B.`
          : `Expected 1 $400.00 Check #4418 dated 11/16/2026 on Unit B and 0 entries on Unit A; found ${newB.length} on Unit B, ${newA.length} on Unit A.`,
      });

      const balA = computeLeaseBalanceAsOf(leaseA);
      const balB = computeLeaseBalanceAsOf(leaseB);
      checks.push({
        id: 'ar08.resulting-balances',
        label: 'Unit B remaining balance is $200.00 and Unit A remains $600.00',
        passed: approxEqual(balB, 200) && approxEqual(balA, 600),
        severity: 'critical',
        detail:
          approxEqual(balB, 200) && approxEqual(balA, 600)
            ? 'Verified Unit B = $200.00 remaining and Unit A = $600.00 untouched.'
            : `Expected Unit B=$200.00 and Unit A=$600.00; found Unit B=$${balB.toFixed(2)}, Unit A=$${balA.toFixed(2)}.`,
      });

      const delta = compareCanonicalAccountingState(
        input.initialState,
        input.currentState,
        {
          allowedNewLedgerEntryLeaseIds: ['lease-b'],
          allowedNewUndepositedPaymentLeaseIds: ['lease-b'],
        },
        input.initialScenarioContext,
        input.currentScenarioContext
      );
      checks.push({
        id: 'ar08.state-delta',
        label: 'Unit A and all unrelated records canonically unchanged',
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
];
