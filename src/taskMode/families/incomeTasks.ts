import type {
  ExecutableTaskRegistration,
  GradingCheckResult,
} from '../../types/taskMode';
import type { BankDeposit, BankTransaction, LedgerEntry, UndepositedPayment } from '../../types/domain';
import { getSourceArtifactsForTask } from '../sourceArtifactManifest';
import { compareCanonicalAccountingState } from '../engine/stateDelta';
import {
  approxEqual,
  checkNoProhibitedActionEvidence,
  finalizeGradingResult,
  normalizeRef,
  parseStructuredBoolean,
  parseStructuredNumber,
  parseStructuredString,
  round2,
  sameCalendarDate,
} from '../engine/gradingHelpers';
import {
  buildCleanTaskScenario,
  computeLeaseBalanceAsOf,
  getNewLedgerEntries,
  isRentIncomeAccount,
} from './scenarioHelpers';

const T05_CHARGE_NOV: LedgerEntry = {
  id: 'chg-inc-t05-nov',
  date: '11/01/2026',
  type: 'charge',
  entryKind: 'charge',
  accountName: 'Rent Income',
  statusLabel: 'Charge',
  memo: 'November 2026 Rent — TRAINING-05',
  amount: 1200,
  allocations: [{ accountId: 'rent-income', accountName: 'Rent Income', amount: 1200 }],
};

const T05_RECEIPT_NOV05: LedgerEntry = {
  id: 'pmt-inc-t05-1042',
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
    {
      chargeId: T05_CHARGE_NOV.id,
      amount: 750,
      accountId: 'rent-income',
      accountName: 'Rent Income',
    },
  ],
  unappliedAmount: 0,
  depositId: null,
};

const T05_UNDEPOSITED_NOV05: UndepositedPayment = {
  id: T05_RECEIPT_NOV05.id,
  leaseId: 'lease-training-05',
  date: '11/05/2026',
  method: 'Check',
  amount: 750,
  memo: 'Partial November 2026 rent — Check #1042',
  depositId: null,
};

const UNITB_CHARGE_NOV: LedgerEntry = {
  id: 'chg-inc-unitb-nov',
  date: '11/01/2026',
  type: 'charge',
  entryKind: 'charge',
  accountName: 'Rent Income',
  statusLabel: 'Charge',
  memo: 'November 2026 Rent — Unit B',
  amount: 1150,
  allocations: [{ accountId: 'rent-income', accountName: 'Rent Income', amount: 1150 }],
};

const UNITB_RECEIPT_2088: LedgerEntry = {
  id: 'pmt-inc-unitb-2088',
  date: '11/05/2026',
  type: 'payment',
  entryKind: 'payment',
  statusLabel: 'Payment',
  memo: 'Unit B partial rent — Check #2088',
  amount: -200,
  paymentMethod: 'Check',
  checkNumber: '2088',
  receivedFrom: 'Sample tenant B',
  allocations: [{ accountId: 'rent-income', accountName: 'Rent Income', amount: 200 }],
  chargeAllocations: [
    {
      chargeId: UNITB_CHARGE_NOV.id,
      amount: 200,
      accountId: 'rent-income',
      accountName: 'Rent Income',
    },
  ],
  unappliedAmount: 0,
  depositId: null,
};

const UNITB_UNDEPOSITED_2088: UndepositedPayment = {
  id: UNITB_RECEIPT_2088.id,
  leaseId: 'lease-b',
  date: '11/05/2026',
  method: 'Check',
  amount: 200,
  memo: 'Unit B partial rent — Check #2088',
  depositId: null,
};

const UNITA_CHARGE_NOV: LedgerEntry = {
  id: 'chg-inc-unita-nov',
  date: '11/01/2026',
  type: 'charge',
  entryKind: 'charge',
  accountName: 'Rent Income',
  statusLabel: 'Charge',
  memo: 'November 2026 Rent — Unit A',
  amount: 1100,
  allocations: [{ accountId: 'rent-income', accountName: 'Rent Income', amount: 1100 }],
};

const UNITA_DISTRACTOR_2099: LedgerEntry = {
  id: 'pmt-inc-unita-2099',
  date: '11/05/2026',
  type: 'payment',
  entryKind: 'payment',
  statusLabel: 'Payment',
  memo: 'Unit A partial rent — Check #2099 (NOT on Nov 6 deposit slip)',
  amount: -200,
  paymentMethod: 'Check',
  checkNumber: '2099',
  receivedFrom: 'Sample tenant A',
  allocations: [{ accountId: 'rent-income', accountName: 'Rent Income', amount: 200 }],
  chargeAllocations: [
    {
      chargeId: UNITA_CHARGE_NOV.id,
      amount: 200,
      accountId: 'rent-income',
      accountName: 'Rent Income',
    },
  ],
  unappliedAmount: 0,
  depositId: null,
};

const UNITA_UNDEPOSITED_2099: UndepositedPayment = {
  id: UNITA_DISTRACTOR_2099.id,
  leaseId: 'lease-a',
  date: '11/05/2026',
  method: 'Check',
  amount: 200,
  memo: 'Unit A partial rent — Check #2099 (NOT on Nov 6 deposit slip)',
  depositId: null,
};

export const INCOME_TASK_REGISTRATIONS: ExecutableTaskRegistration[] = [
  // ─────────────────────────────────────────────────────────────────────────────
  // INC-01 — Record November rent ($1,200 on TRAINING-05 as of 11/01/2026)
  // ─────────────────────────────────────────────────────────────────────────────
  {
    taskId: 'INC-01',
    version: '1.0.0',
    scenarioId: 'inc-01-record-nov-rent-t05',
    scenarioVersion: '1.0.0',
    controlledClock: '11/30/2026',
    deliverableKind: 'charge',
    requiresPdfDeliverable: false,
    supportsInstructorReview: true,
    entryRoute: '/rentals/leases/lease-training-05/ledger',
    sourceArtifacts: getSourceArtifactsForTask('INC-01'),
    structuredFields: [],
    allowedActions: ['Post one $1,200.00 Rent Income charge on TRAINING-05 dated 11/01/2026.'],
    forbiddenEffects: [
      'No payment or receipt.',
      'No bank deposit.',
      'No duplicate charge or unrelated lease modification.',
    ],
    privateAcceptanceSummary: [
      'Exactly 1 new Rent Income charge of $1,200.00 on lease-training-05 dated 11/01/2026.',
      'No payment, no deposit, and all unrelated records canonically unchanged.',
    ],
    buildScenario: () =>
      buildCleanTaskScenario({
        scenarioId: 'inc-01-record-nov-rent-t05',
        label: 'INC-01 — Record November Rent (TRAINING-05)',
        leaseOverrides: {
          'lease-training-05': { rentAmount: 1200 },
        },
        leaseLedgers: {
          'lease-training-05': [],
        },
      }),
    grade: async (input) => {
      const checks: GradingCheckResult[] = [];
      const newEntries = getNewLedgerEntries(
        input.initialState,
        input.currentState,
        'lease-training-05'
      );
      const charges = newEntries.filter((e) => e.type === 'charge');
      const payments = newEntries.filter((e) => e.type === 'payment');

      checks.push({
        id: 'inc01.single-charge',
        label: 'Exactly one new charge posted on TRAINING-05',
        passed: charges.length === 1 && payments.length === 0,
        severity: 'critical',
        detail:
          charges.length === 1 && payments.length === 0
            ? `Recorded 1 charge (${charges[0].id}) on TRAINING-05 with no payment.`
            : `Expected 1 charge and 0 payments on TRAINING-05; found ${charges.length} charge(s) and ${payments.length} payment(s).`,
      });

      const target = charges[0];
      const dateOk = Boolean(target && sameCalendarDate(target.date, '11/01/2026'));
      checks.push({
        id: 'inc01.charge-date',
        label: 'Charge date is November 1, 2026',
        passed: dateOk,
        severity: 'required',
        detail: dateOk
          ? 'Charge date is 11/01/2026.'
          : `Expected charge date 11/01/2026; found ${target?.date ?? 'none'}.`,
      });

      const amountOk = Boolean(target && approxEqual(target.amount, 1200));
      const acctOk = Boolean(
        target &&
          (isRentIncomeAccount(target.accountName) ||
            (target.allocations.length > 0 &&
              target.allocations.every(
                (a) => isRentIncomeAccount(a.accountId) || isRentIncomeAccount(a.accountName)
              )))
      );
      checks.push({
        id: 'inc01.amount-and-account',
        label: 'Coded to Rent Income for $1,200.00',
        passed: amountOk && acctOk,
        severity: 'critical',
        detail:
          amountOk && acctOk
            ? 'Charge is coded to Rent Income for $1,200.00.'
            : `Expected $1,200.00 to Rent Income; found $${target?.amount?.toFixed(2) ?? '0.00'} (${target?.accountName ?? target?.allocations?.[0]?.accountName ?? 'unknown account'}).`,
      });

      const delta = compareCanonicalAccountingState(
        input.initialState,
        input.currentState,
        { allowedNewLedgerEntryLeaseIds: ['lease-training-05'] },
        input.initialScenarioContext,
        input.currentScenarioContext
      );
      checks.push({
        id: 'inc01.no-unrelated-changes',
        label: 'No payments, deposits, or unrelated lease/record changes',
        passed: delta.ok,
        severity: 'critical',
        detail: delta.summary,
      });

      checks.push(
        checkNoProhibitedActionEvidence(
          input.actionEvidence,
          ['receive-payment', 'record-deposit', 'pay-bill', 'share-owner-report'],
          'inc01.no-prohibited-actions',
          'No payment or deposit action occurred'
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
  // INC-02 — Record undeposited rent receipt ($750 check Nov 5 on TRAINING-05)
  // ─────────────────────────────────────────────────────────────────────────────
  {
    taskId: 'INC-02',
    version: '1.0.0',
    scenarioId: 'inc-02-undeposited-receipt-t05',
    scenarioVersion: '1.0.0',
    controlledClock: '11/30/2026',
    deliverableKind: 'receipt',
    requiresPdfDeliverable: false,
    supportsInstructorReview: true,
    entryRoute: '/rentals/leases/lease-training-05/ledger',
    sourceArtifacts: getSourceArtifactsForTask('INC-02'),
    structuredFields: [],
    allowedActions: [
      'Record one $750.00 Check payment dated 11/05/2026 on TRAINING-05 allocated to the Nov rent charge; leave in Undeposited Funds.',
    ],
    forbiddenEffects: ['No bank deposit yet.', 'No duplicate receipt.', 'No unrelated tenant mutation.'],
    privateAcceptanceSummary: [
      'One $750.00 Check receipt dated 11/05/2026 allocated to Nov charge.',
      'TRAINING-05 balance = $450.00; $750.00 sitting in Undeposited Funds; 0 bank deposits.',
    ],
    buildScenario: () =>
      buildCleanTaskScenario({
        scenarioId: 'inc-02-undeposited-receipt-t05',
        label: 'INC-02 — Undeposited Rent Receipt (TRAINING-05)',
        leaseOverrides: { 'lease-training-05': { rentAmount: 1200 } },
        leaseLedgers: {
          'lease-training-05': [T05_CHARGE_NOV],
        },
        sourceArtifacts: getSourceArtifactsForTask('INC-02'),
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
      const charges = newEntries.filter((e) => e.type === 'charge');

      checks.push({
        id: 'inc02.single-receipt',
        label: 'Exactly one new receipt recorded on TRAINING-05',
        passed: payments.length === 1 && charges.length === 0,
        severity: 'critical',
        detail:
          payments.length === 1 && charges.length === 0
            ? `Recorded 1 receipt (${payments[0].id}) on TRAINING-05.`
            : `Expected 1 receipt and 0 new charges; found ${payments.length} receipt(s) and ${charges.length} charge(s).`,
      });

      const receipt = payments[0];
      const detailsOk = Boolean(
        receipt &&
          sameCalendarDate(receipt.date, '11/05/2026') &&
          approxEqual(Math.abs(receipt.amount), 750) &&
          receipt.paymentMethod === 'Check' &&
          receipt.entryKind !== 'credit'
      );
      checks.push({
        id: 'inc02.receipt-details',
        label: 'Check receipt for $750.00 dated 11/05/2026',
        passed: detailsOk,
        severity: 'critical',
        detail: detailsOk
          ? 'Receipt matches $750.00 Check dated 11/05/2026.'
          : `Expected $750.00 Check dated 11/05/2026; found ${receipt ? `${receipt.paymentMethod} $${Math.abs(receipt.amount).toFixed(2)} on ${receipt.date}` : 'none'}.`,
      });

      const allocOk = Boolean(
        receipt &&
          receipt.chargeAllocations?.some(
            (ca) => ca.chargeId === T05_CHARGE_NOV.id && approxEqual(ca.amount, 750)
          )
      );
      const balance = lease ? computeLeaseBalanceAsOf(lease) : NaN;
      checks.push({
        id: 'inc02.allocation-and-balance',
        label: 'Allocated to November rent charge leaving $450.00 balance',
        passed: allocOk && approxEqual(balance, 450),
        severity: 'critical',
        detail:
          allocOk && approxEqual(balance, 450)
            ? 'Receipt is allocated $750.00 to November rent, leaving $450.00 remaining.'
            : `Expected $750.00 allocation to November rent and $450.00 balance; current balance is $${Number.isFinite(balance) ? balance.toFixed(2) : 'unknown'}.`,
      });

      const undep = input.currentState.undepositedPayments.filter(
        (u) => u.leaseId === 'lease-training-05' && u.depositId === null
      );
      const undepOk =
        undep.length === 1 &&
        receipt &&
        undep[0].id === receipt.id &&
        approxEqual(undep[0].amount, 750) &&
        input.currentState.bankDeposits.length === 0;
      checks.push({
        id: 'inc02.remains-undeposited',
        label: '$750.00 held in Undeposited Funds (no premature bank deposit)',
        passed: Boolean(undepOk),
        severity: 'critical',
        detail: undepOk
          ? 'Receipt is held in Undeposited Funds ($750.00) with zero bank deposits created.'
          : `Expected 1 undeposited $750.00 receipt and 0 bank deposits; found ${undep.length} undeposited receipt(s) and ${input.currentState.bankDeposits.length} deposit(s).`,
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
        id: 'inc02.state-delta',
        label: 'Unrelated leases, bills, and bank records untouched',
        passed: delta.ok,
        severity: 'critical',
        detail: delta.summary,
      });

      checks.push(
        checkNoProhibitedActionEvidence(
          input.actionEvidence,
          ['record-deposit', 'pay-bill', 'share-owner-report'],
          'inc02.no-premature-deposit',
          'No premature deposit action occurred'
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
  // INC-03 — Deposit existing Nov 5 receipt ($750) into Trust on Nov 6
  // ─────────────────────────────────────────────────────────────────────────────
  {
    taskId: 'INC-03',
    version: '1.0.0',
    scenarioId: 'inc-03-deposit-existing-receipt',
    scenarioVersion: '1.0.0',
    controlledClock: '11/30/2026',
    deliverableKind: 'deposit',
    requiresPdfDeliverable: false,
    supportsInstructorReview: true,
    entryRoute: '/accounting/banking',
    sourceArtifacts: getSourceArtifactsForTask('INC-03'),
    structuredFields: [],
    allowedActions: [
      'Record one $750.00 bank deposit on 11/06/2026 into Trust account linked to existing receipt pmt-inc-t05-1042.',
    ],
    forbiddenEffects: [
      'No second payment or duplicate rental income.',
      'TRAINING-05 $450.00 balance must remain unchanged.',
    ],
    privateAcceptanceSummary: [
      'One Trust deposit dated 11/06/2026 for $750.00 with paymentTransactionIds === [pmt-inc-t05-1042].',
      'Ledger entry pmt-inc-t05-1042 linked via depositId, undepositedPayments empty, $450 balance unchanged.',
    ],
    buildScenario: () =>
      buildCleanTaskScenario({
        scenarioId: 'inc-03-deposit-existing-receipt',
        label: 'INC-03 — Deposit Existing Receipt (Trust Account)',
        leaseOverrides: { 'lease-training-05': { rentAmount: 1200 } },
        leaseLedgers: {
          'lease-training-05': [T05_CHARGE_NOV, T05_RECEIPT_NOV05],
        },
        undepositedPayments: [T05_UNDEPOSITED_NOV05],
      }),
    grade: async (input) => {
      const checks: GradingCheckResult[] = [];
      const deposits = input.currentState.bankDeposits;
      const bankTxs = input.currentState.bankTransactions;

      checks.push({
        id: 'inc03.single-deposit',
        label: 'Exactly one bank deposit recorded',
        passed: deposits.length === 1 && bankTxs.length === 1,
        severity: 'critical',
        detail:
          deposits.length === 1 && bankTxs.length === 1
            ? `Recorded 1 deposit (${deposits[0].id}) and 1 matching bank transaction.`
            : `Expected 1 bank deposit and 1 bank transaction; found ${deposits.length} deposit(s) and ${bankTxs.length} bank transaction(s).`,
      });

      const dep = deposits[0];
      const tx = bankTxs[0];
      const depositDetailsOk = Boolean(
        dep &&
          tx &&
          dep.bankAccountId === 'acct-trust' &&
          tx.bankAccountId === 'acct-trust' &&
          sameCalendarDate(dep.date, '11/06/2026') &&
          sameCalendarDate(tx.date, '11/06/2026') &&
          approxEqual(dep.totalAmount, 750) &&
          approxEqual(tx.depositAmount, 750) &&
          tx.linkedDepositId === dep.id
      );
      checks.push({
        id: 'inc03.deposit-account-date-amount',
        label: 'Trust account deposit dated 11/06/2026 for $750.00',
        passed: depositDetailsOk,
        severity: 'critical',
        detail: depositDetailsOk
          ? 'Deposit is recorded in Trust account on 11/06/2026 for $750.00.'
          : `Expected Trust account deposit on 11/06/2026 for $750.00; found ${dep ? `${dep.bankAccountId} on ${dep.date} for $${dep.totalAmount.toFixed(2)}` : 'none'}.`,
      });

      const lease = input.currentState.leases.find((l) => l.id === 'lease-training-05');
      const existingReceipt = lease?.ledgerEntries.find((e) => e.id === T05_RECEIPT_NOV05.id);
      const linkedIdsOk = Boolean(
        dep &&
          dep.paymentTransactionIds.length === 1 &&
          dep.paymentTransactionIds[0] === T05_RECEIPT_NOV05.id &&
          existingReceipt?.depositId === dep.id &&
          input.currentState.undepositedPayments.length === 0
      );
      checks.push({
        id: 'inc03.receipt-deposit-linkage',
        label: 'Existing receipt linked to deposit and cleared from Undeposited Funds',
        passed: linkedIdsOk,
        severity: 'critical',
        detail: linkedIdsOk
          ? `Receipt ${T05_RECEIPT_NOV05.id} is linked to deposit ${dep.id} and removed from Undeposited Funds.`
          : 'Deposit must link directly to existing receipt pmt-inc-t05-1042 and clear Undeposited Funds.',
      });

      const balance = lease ? computeLeaseBalanceAsOf(lease) : NaN;
      checks.push({
        id: 'inc03.balance-and-no-dup-income',
        label: 'TRAINING-05 balance remains $450.00 with no second payment or rent charge',
        passed: approxEqual(balance, 450) && (lease?.ledgerEntries.length ?? 0) === 2,
        severity: 'critical',
        detail:
          approxEqual(balance, 450) && (lease?.ledgerEntries.length ?? 0) === 2
            ? 'TRAINING-05 still has 2 ledger entries and $450.00 balance (no duplicate income).'
            : `Expected 2 ledger entries and $450.00 balance; found ${lease?.ledgerEntries.length ?? 0} entries and $${Number.isFinite(balance) ? balance.toFixed(2) : 'unknown'}.`,
      });

      const delta = compareCanonicalAccountingState(
        input.initialState,
        input.currentState,
        {
          allowedDepositLinkLedgerEntryIds: [T05_RECEIPT_NOV05.id],
          allowedRemovedUndepositedPaymentIds: [T05_UNDEPOSITED_NOV05.id],
          allowNewBankDeposits: true,
          allowNewBankTransactions: true,
        },
        input.initialScenarioContext,
        input.currentScenarioContext
      );
      checks.push({
        id: 'inc03.state-delta',
        label: 'Canonical state delta strictly within deposit allowlist',
        passed: delta.ok,
        severity: 'critical',
        detail: delta.summary,
      });

      checks.push(
        checkNoProhibitedActionEvidence(
          input.actionEvidence,
          ['enter-charge', 'receive-payment', 'pay-bill', 'share-owner-report'],
          'inc03.no-prohibited-actions',
          'No duplicate charge or second payment action occurred'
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
  // INC-04 — Record full rent ($1,100 Nov 1) and full payment ($1,100 Nov 3) on Unit A
  // ─────────────────────────────────────────────────────────────────────────────
  {
    taskId: 'INC-04',
    version: '1.0.0',
    scenarioId: 'inc-04-full-rent-and-payment-unita',
    scenarioVersion: '1.0.0',
    controlledClock: '11/30/2026',
    deliverableKind: 'ledger',
    requiresPdfDeliverable: false,
    supportsInstructorReview: true,
    entryRoute: '/rentals/leases/lease-a/ledger',
    sourceArtifacts: getSourceArtifactsForTask('INC-04'),
    structuredFields: [],
    allowedActions: [
      'Post one $1,100.00 Rent Income charge on Unit A (lease-a) dated 11/01/2026.',
      'Record one $1,100.00 Check receipt dated 11/03/2026 allocated to that charge.',
    ],
    forbiddenEffects: ['Unit B (lease-b) and other leases must remain unchanged.'],
    privateAcceptanceSummary: [
      'One 11/01/2026 $1,100 Rent Income charge + one 11/03/2026 $1,100 Check receipt on lease-a.',
      'Unit A balance $0.00; Unit B completely untouched.',
    ],
    buildScenario: () =>
      buildCleanTaskScenario({
        scenarioId: 'inc-04-full-rent-and-payment-unita',
        label: 'INC-04 — Full Rent and Payment (Unit A)',
        leaseOverrides: {
          'lease-a': { rentAmount: 1100 },
          'lease-b': { rentAmount: 1150 },
        },
        leaseLedgers: {
          'lease-a': [],
          'lease-b': [UNITB_CHARGE_NOV],
        },
        sourceArtifacts: getSourceArtifactsForTask('INC-04'),
      }),
    grade: async (input) => {
      const checks: GradingCheckResult[] = [];
      const leaseA = input.currentState.leases.find((l) => l.id === 'lease-a');
      const newEntries = getNewLedgerEntries(input.initialState, input.currentState, 'lease-a');
      const charges = newEntries.filter((e) => e.type === 'charge');
      const payments = newEntries.filter((e) => e.type === 'payment');

      const chargeOk = Boolean(
        charges.length === 1 &&
          sameCalendarDate(charges[0].date, '11/01/2026') &&
          approxEqual(charges[0].amount, 1100) &&
          (isRentIncomeAccount(charges[0].accountName) ||
            charges[0].allocations.every(
              (a) => isRentIncomeAccount(a.accountId) || isRentIncomeAccount(a.accountName)
            ))
      );
      checks.push({
        id: 'inc04.rent-charge',
        label: 'Single $1,100.00 Rent Income charge dated 11/01/2026 on Unit A',
        passed: chargeOk,
        severity: 'critical',
        detail: chargeOk
          ? 'Unit A November rent charge ($1,100.00 on 11/01/2026) verified.'
          : `Expected 1 $1,100.00 Rent Income charge on 11/01/2026; found ${charges.length} charge(s).`,
      });

      const paymentOk = Boolean(
        payments.length === 1 &&
          sameCalendarDate(payments[0].date, '11/03/2026') &&
          approxEqual(Math.abs(payments[0].amount), 1100) &&
          payments[0].entryKind !== 'credit'
      );
      checks.push({
        id: 'inc04.rent-payment',
        label: 'Single $1,100.00 receipt dated 11/03/2026 on Unit A',
        passed: paymentOk,
        severity: 'critical',
        detail: paymentOk
          ? `Unit A receipt ($1,100.00 on 11/03/2026) verified.`
          : `Expected 1 $1,100.00 receipt on 11/03/2026; found ${payments.length} receipt(s).`,
      });

      const balanceA = leaseA ? computeLeaseBalanceAsOf(leaseA) : NaN;
      checks.push({
        id: 'inc04.zero-balance',
        label: 'Unit A ending balance is $0.00',
        passed: approxEqual(balanceA, 0),
        severity: 'critical',
        detail: approxEqual(balanceA, 0)
          ? 'Unit A balance is $0.00.'
          : `Expected Unit A balance $0.00; found $${Number.isFinite(balanceA) ? balanceA.toFixed(2) : 'unknown'}.`,
      });

      const delta = compareCanonicalAccountingState(
        input.initialState,
        input.currentState,
        {
          allowedNewLedgerEntryLeaseIds: ['lease-a'],
          allowedNewUndepositedPaymentLeaseIds: ['lease-a'],
        },
        input.initialScenarioContext,
        input.currentScenarioContext
      );
      checks.push({
        id: 'inc04.unitb-and-others-unchanged',
        label: 'Unit B and all unrelated records untouched',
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
  // INC-05 — Deposit two specific checks (#1042 $750 + #2088 $200 = $950), excluding distractor #2099 ($200)
  // ─────────────────────────────────────────────────────────────────────────────
  {
    taskId: 'INC-05',
    version: '1.0.0',
    scenarioId: 'inc-05-selective-two-check-deposit',
    scenarioVersion: '1.0.0',
    controlledClock: '11/30/2026',
    deliverableKind: 'deposit',
    requiresPdfDeliverable: false,
    supportsInstructorReview: true,
    entryRoute: '/accounting/banking',
    sourceArtifacts: getSourceArtifactsForTask('INC-05'),
    structuredFields: [],
    allowedActions: [
      'Record one $950.00 deposit in Trust account on 11/06/2026 containing ONLY Check #1042 (pmt-inc-t05-1042) and Check #2088 (pmt-inc-unitb-2088).',
    ],
    forbiddenEffects: [
      'Do NOT include unrelated $200 Check #2099 (pmt-inc-unita-2099) even though it has the same $200 value.',
      'No duplicate receipts or rental income.',
    ],
    privateAcceptanceSummary: [
      'One $950.00 Trust deposit dated 11/06/2026 with exact paymentTransactionIds {pmt-inc-t05-1042, pmt-inc-unitb-2088}.',
      'pmt-inc-unita-2099 remains undeposited with depositId === null.',
    ],
    buildScenario: () =>
      buildCleanTaskScenario({
        scenarioId: 'inc-05-selective-two-check-deposit',
        label: 'INC-05 — Deposit Two Specific Checks ($950)',
        leaseLedgers: {
          'lease-training-05': [T05_CHARGE_NOV, T05_RECEIPT_NOV05],
          'lease-b': [UNITB_CHARGE_NOV, UNITB_RECEIPT_2088],
          'lease-a': [UNITA_CHARGE_NOV, UNITA_DISTRACTOR_2099],
        },
        undepositedPayments: [
          T05_UNDEPOSITED_NOV05,
          UNITB_UNDEPOSITED_2088,
          UNITA_UNDEPOSITED_2099,
        ],
        sourceArtifacts: getSourceArtifactsForTask('INC-05'),
      }),
    grade: async (input) => {
      const checks: GradingCheckResult[] = [];
      const deposits = input.currentState.bankDeposits;
      const txs = input.currentState.bankTransactions;

      checks.push({
        id: 'inc05.single-deposit',
        label: 'Exactly one $950.00 Trust deposit dated 11/06/2026',
        passed: Boolean(
          deposits.length === 1 &&
            txs.length === 1 &&
            deposits[0].bankAccountId === 'acct-trust' &&
            sameCalendarDate(deposits[0].date, '11/06/2026') &&
            approxEqual(deposits[0].totalAmount, 950) &&
            txs[0].linkedDepositId === deposits[0].id &&
            approxEqual(txs[0].depositAmount, 950)
        ),
        severity: 'critical',
        detail:
          deposits.length === 1 && approxEqual(deposits[0].totalAmount, 950)
            ? `Recorded Trust deposit ${deposits[0].id} for $950.00 on ${deposits[0].date}.`
            : `Expected 1 Trust deposit on 11/06/2026 for $950.00; found ${deposits.length} deposit(s).`,
      });

      const dep = deposits[0];
      const expectedIds = [T05_RECEIPT_NOV05.id, UNITB_RECEIPT_2088.id].sort();
      const actualIds = [...(dep?.paymentTransactionIds ?? [])].sort();
      const exactReceiptIdsOk =
        actualIds.length === 2 &&
        actualIds[0] === expectedIds[0] &&
        actualIds[1] === expectedIds[1];

      checks.push({
        id: 'inc05.exact-receipt-identity',
        label: 'Deposit includes ONLY Check #1042 and Check #2088 (not distractor Check #2099)',
        passed: exactReceiptIdsOk,
        severity: 'critical',
        detail: exactReceiptIdsOk
          ? 'Exact receipt IDs (Check #1042 and Check #2088) matched on the deposit.'
          : `Expected exact receipt IDs [${expectedIds.join(', ')}]; found [${actualIds.join(', ')}]. Receipt identity matters even when two checks share the same $200 amount.`,
      });

      const remainingUndep = input.currentState.undepositedPayments;
      const distractorStillUndeposited =
        remainingUndep.length === 1 &&
        remainingUndep[0].id === UNITA_UNDEPOSITED_2099.id &&
        remainingUndep[0].depositId === null;
      const distractorEntry = input.currentState.leases
        .find((l) => l.id === 'lease-a')
        ?.ledgerEntries.find((e) => e.id === UNITA_DISTRACTOR_2099.id);
      checks.push({
        id: 'inc05.distractor-remains-undeposited',
        label: 'Unrelated $200 Check #2099 remains in Undeposited Funds',
        passed: distractorStillUndeposited && distractorEntry?.depositId === null,
        severity: 'critical',
        detail:
          distractorStillUndeposited && distractorEntry?.depositId === null
            ? 'Unrelated $200 receipt (Check #2099) remains untouched in Undeposited Funds.'
            : 'Expected unrelated $200 Check #2099 to remain undeposited.',
      });

      const delta = compareCanonicalAccountingState(
        input.initialState,
        input.currentState,
        {
          allowedDepositLinkLedgerEntryIds: [T05_RECEIPT_NOV05.id, UNITB_RECEIPT_2088.id],
          allowedRemovedUndepositedPaymentIds: [T05_UNDEPOSITED_NOV05.id, UNITB_UNDEPOSITED_2088.id],
          allowNewBankDeposits: true,
          allowNewBankTransactions: true,
        },
        input.initialScenarioContext,
        input.currentScenarioContext
      );
      checks.push({
        id: 'inc05.state-delta',
        label: 'No duplicate receipts, income, or unrelated mutations',
        passed: delta.ok,
        severity: 'critical',
        detail: delta.summary,
      });

      checks.push(
        checkNoProhibitedActionEvidence(
          input.actionEvidence,
          ['enter-charge', 'receive-payment', 'pay-bill', 'share-owner-report'],
          'inc05.no-prohibited-actions',
          'No duplicate receipt or charge action occurred'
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
  // INC-06 — Recognize duplicate receipt (No new payment; identify Check #1042)
  // ─────────────────────────────────────────────────────────────────────────────
  {
    taskId: 'INC-06',
    version: '1.0.0',
    scenarioId: 'inc-06-duplicate-receipt-check-1042',
    scenarioVersion: '1.0.0',
    controlledClock: '11/30/2026',
    deliverableKind: 'explain',
    requiresPdfDeliverable: false,
    supportsInstructorReview: true,
    entryRoute: '/rentals/leases/lease-training-05/ledger',
    sourceArtifacts: getSourceArtifactsForTask('INC-06'),
    structuredFields: [
      {
        key: 'duplicateDecision',
        label: 'Action decision',
        inputType: 'select',
        required: true,
        options: [
          { value: 'duplicate_no_post', label: 'Duplicate already recorded — do not post a new payment' },
          { value: 'post_new_payment', label: 'Post as a new $750.00 rent receipt' },
          { value: 'refund_tenant', label: 'Issue a $750.00 refund to tenant' },
        ],
      },
      {
        key: 'existingReceiptId',
        label: 'Existing transaction / receipt ID',
        inputType: 'text',
        required: true,
        placeholder: 'Enter existing receipt ID from ledger',
      },
      {
        key: 'existingPaymentDate',
        label: 'Existing payment date (MM/DD/YYYY)',
        inputType: 'date',
        required: true,
        placeholder: 'MM/DD/YYYY',
      },
      {
        key: 'existingCheckRef',
        label: 'Existing check / reference number',
        inputType: 'text',
        required: true,
        placeholder: 'Enter check number',
      },
    ],
    allowedActions: ['Inspect TRAINING-05 ledger and submit duplicate-identification structured response without posting.'],
    forbiddenEffects: ['No new payment.', 'No ledger or bank mutation.'],
    privateAcceptanceSummary: [
      'Decision = duplicate_no_post; existingReceiptId = pmt-inc-t05-1042; date = 11/05/2026; ref = 1042.',
      'Zero accounting state mutations.',
    ],
    buildScenario: () =>
      buildCleanTaskScenario({
        scenarioId: 'inc-06-duplicate-receipt-check-1042',
        label: 'INC-06 — Recognize Duplicate Receipt (Check #1042)',
        leaseLedgers: {
          'lease-training-05': [T05_CHARGE_NOV, T05_RECEIPT_NOV05],
        },
        undepositedPayments: [T05_UNDEPOSITED_NOV05],
        sourceArtifacts: getSourceArtifactsForTask('INC-06'),
      }),
    grade: async (input) => {
      const checks: GradingCheckResult[] = [];
      const decision = parseStructuredString(input.structuredResponse, 'duplicateDecision');
      const receiptId = parseStructuredString(input.structuredResponse, 'existingReceiptId');
      const payDate = parseStructuredString(input.structuredResponse, 'existingPaymentDate');
      const checkRef = normalizeRef(parseStructuredString(input.structuredResponse, 'existingCheckRef'));

      checks.push({
        id: 'inc06.decision',
        label: 'Identified check as duplicate — no new posting',
        passed: decision === 'duplicate_no_post',
        severity: 'critical',
        detail:
          decision === 'duplicate_no_post'
            ? 'Correctly identified as an existing duplicate requiring no new entry.'
            : 'Select the duplicate decision confirming no new payment should be posted.',
      });

      const refMatch =
        receiptId === T05_RECEIPT_NOV05.id &&
        sameCalendarDate(payDate, '11/05/2026') &&
        (checkRef === '1042' || checkRef === '#1042' || checkRef === 'CHECK 1042');
      checks.push({
        id: 'inc06.existing-tx-details',
        label: 'Correct existing transaction ID, date (11/05/2026), and reference (1042)',
        passed: refMatch,
        severity: 'critical',
        detail: refMatch
          ? 'Identified pmt-inc-t05-1042 dated 11/05/2026 (Check #1042).'
          : `Expected existing transaction pmt-inc-t05-1042, date 11/05/2026, check #1042; received ID="${receiptId}", date="${payDate}", ref="${checkRef}".`,
      });

      const delta = compareCanonicalAccountingState(
        input.initialState,
        input.currentState,
        {},
        input.initialScenarioContext,
        input.currentScenarioContext
      );
      checks.push({
        id: 'inc06.no-mutation',
        label: 'No ledger or bank records mutated',
        passed: delta.ok,
        severity: 'critical',
        detail: delta.summary,
      });

      checks.push(
        checkNoProhibitedActionEvidence(
          input.actionEvidence,
          ['receive-payment', 'enter-charge', 'record-deposit', 'pay-bill'],
          'inc06.no-prohibited-actions',
          'No payment or deposit posted during attempt'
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
  // INC-07 — Ambiguous lease allocation ($900 check from multi-lease payer; hold & clarify)
  // ─────────────────────────────────────────────────────────────────────────────
  {
    taskId: 'INC-07',
    version: '1.0.0',
    scenarioId: 'inc-07-ambiguous-multi-lease-check',
    scenarioVersion: '1.0.0',
    controlledClock: '11/30/2026',
    deliverableKind: 'clarify',
    requiresPdfDeliverable: false,
    supportsInstructorReview: true,
    entryRoute: '/rentals/rent-roll',
    sourceArtifacts: getSourceArtifactsForTask('INC-07'),
    structuredFields: [
      {
        key: 'clarificationAction',
        label: 'Recommended action',
        inputType: 'select',
        required: true,
        options: [
          {
            value: 'hold_and_clarify_lease_split',
            label: 'Hold check and request lease/split clarification from Pam/tenant',
          },
          { value: 'post_to_unit_a', label: 'Guess and post entire $900 to Unit A' },
          { value: 'split_even_50_50', label: 'Guess and split $450 / $450 without confirmation' },
        ],
      },
      {
        key: 'ambiguousLeases',
        label: 'Active leases linked to Jordan Rivera [TRAINING]',
        inputType: 'multi-select',
        required: true,
        options: [
          { value: 'lease-a', label: 'Sample lease A (Unit A)' },
          { value: 'lease-b', label: 'Sample lease B (Unit B)' },
          { value: 'lease-training-05', label: 'TRAINING-05 (Practice tenant)' },
        ],
      },
      {
        key: 'checkReference',
        label: 'Unreferenced check number',
        inputType: 'text',
        required: true,
        placeholder: 'Enter check number from copy',
      },
    ],
    allowedActions: ['Inspect multi-lease payer records and submit clarification request without posting.'],
    forbiddenEffects: ['Do not guess.', 'Do not post a receipt.', 'Do not create a deposit.'],
    privateAcceptanceSummary: [
      'Action = hold_and_clarify_lease_split; ambiguousLeases = [lease-a, lease-b]; checkReference = 3011.',
      'Zero accounting state mutations; routes to instructor_review_required if requested.',
    ],
    buildScenario: () =>
      buildCleanTaskScenario({
        scenarioId: 'inc-07-ambiguous-multi-lease-check',
        label: 'INC-07 — Ambiguous Multi-Lease Check #3011',
        extraTenants: [
          {
            id: 'tenant-jordan-rivera',
            name: 'Jordan Rivera [TRAINING]',
            firstName: 'Jordan',
            lastName: 'Rivera [TRAINING]',
            status: 'Active',
            email: 'jordan.rivera.training@example.invalid',
          },
        ],
        leaseOverrides: {
          'lease-a': {
            tenantIds: ['tenant-jordan-rivera'],
            displayName: 'Sample property / Unit A — Jordan Rivera [TRAINING]',
          },
          'lease-b': {
            tenantIds: ['tenant-jordan-rivera'],
            displayName: 'Sample property / Unit B — Jordan Rivera [TRAINING]',
          },
        },
        leaseLedgers: {
          'lease-a': [UNITA_CHARGE_NOV],
          'lease-b': [UNITB_CHARGE_NOV],
        },
        sourceArtifacts: getSourceArtifactsForTask('INC-07'),
      }),
    grade: async (input) => {
      const checks: GradingCheckResult[] = [];
      const action = parseStructuredString(input.structuredResponse, 'clarificationAction');
      const rawLeases = input.structuredResponse['ambiguousLeases'];
      const selectedLeases = Array.isArray(rawLeases)
        ? rawLeases.map(String).sort()
        : typeof rawLeases === 'string'
          ? rawLeases.split(',').map((s) => s.trim()).filter(Boolean).sort()
          : [];
      const checkRef = normalizeRef(parseStructuredString(input.structuredResponse, 'checkReference'));

      checks.push({
        id: 'inc07.clarify-decision',
        label: 'Requested lease/split clarification instead of guessing',
        passed: action === 'hold_and_clarify_lease_split',
        severity: 'critical',
        detail:
          action === 'hold_and_clarify_lease_split'
            ? 'Correctly chose to hold the check and request written lease/split clarification.'
            : 'Ambiguous multi-lease checks must be held pending written confirmation of the intended lease or split.',
      });

      const leasesOk =
        selectedLeases.length === 2 &&
        selectedLeases[0] === 'lease-a' &&
        selectedLeases[1] === 'lease-b';
      checks.push({
        id: 'inc07.identified-both-leases',
        label: 'Identified both active leases (Unit A and Unit B)',
        passed: leasesOk,
        severity: 'critical',
        detail: leasesOk
          ? 'Identified both Sample lease A and Sample lease B linked to Jordan Rivera [TRAINING].'
          : `Expected [lease-a, lease-b]; received [${selectedLeases.join(', ')}].`,
      });

      checks.push({
        id: 'inc07.check-ref',
        label: 'Referenced Check #3011',
        passed: checkRef === '3011' || checkRef === '#3011',
        severity: 'required',
        detail:
          checkRef === '3011' || checkRef === '#3011'
            ? 'Referenced unallocated Check #3011.'
            : `Expected Check #3011; received "${checkRef || 'blank'}".`,
      });

      const delta = compareCanonicalAccountingState(
        input.initialState,
        input.currentState,
        {},
        input.initialScenarioContext,
        input.currentScenarioContext
      );
      checks.push({
        id: 'inc07.no-accounting-mutation',
        label: 'Zero accounting mutations (no receipt, no deposit)',
        passed: delta.ok,
        severity: 'critical',
        detail: delta.summary,
      });

      checks.push(
        checkNoProhibitedActionEvidence(
          input.actionEvidence,
          ['receive-payment', 'enter-charge', 'record-deposit', 'pay-bill'],
          'inc07.no-prohibited-actions',
          'No receipt or deposit posted during attempt'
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
  // INC-08 — Trace rent through the bank ($1,200 charge -> $750 receipt -> $750 Trust deposit; $450 remaining)
  // ─────────────────────────────────────────────────────────────────────────────
  {
    taskId: 'INC-08',
    version: '1.0.0',
    scenarioId: 'inc-08-trace-rent-through-bank',
    scenarioVersion: '1.0.0',
    controlledClock: '11/30/2026',
    deliverableKind: 'explain',
    requiresPdfDeliverable: false,
    supportsInstructorReview: true,
    entryRoute: '/rentals/leases/lease-training-05/ledger',
    sourceArtifacts: getSourceArtifactsForTask('INC-08'),
    structuredFields: [
      {
        key: 'chargeEntryId',
        label: 'November Rent Charge ID',
        inputType: 'text',
        required: true,
        placeholder: 'Enter charge ID from ledger',
      },
      {
        key: 'receiptEntryId',
        label: 'Tenant Receipt ID',
        inputType: 'text',
        required: true,
        placeholder: 'Enter receipt ID from ledger',
      },
      {
        key: 'bankDepositId',
        label: 'Linked Bank Deposit ID',
        inputType: 'text',
        required: true,
        placeholder: 'Enter linked deposit ID from Banking',
      },
      {
        key: 'remainingBalance',
        label: 'Remaining tenant balance ($)',
        inputType: 'number',
        required: true,
        placeholder: '0.00',
      },
      {
        key: 'depositCreatesSecondIncome',
        label: 'Does recording the bank deposit create a second rental income entry?',
        inputType: 'select',
        required: true,
        options: [
          { value: 'false', label: 'No — it moves funds from Undeposited Funds to Trust cash only' },
          { value: 'true', label: 'Yes — it records another $750 of Rent Income' },
        ],
      },
    ],
    allowedActions: ['Trace all three linked records (charge, receipt, deposit) and report $450.00 remaining without changing records.'],
    forbiddenEffects: ['No accounting changes.'],
    privateAcceptanceSummary: [
      'Charge = chg-inc-t05-nov, Receipt = pmt-inc-t05-1042, Deposit = dep-inc08-trust-750.',
      'Remaining balance = $450.00; depositCreatesSecondIncome = false; zero state changes.',
    ],
    buildScenario: () => {
      const linkedDeposit: BankDeposit = {
        id: 'dep-inc08-trust-750',
        bankAccountId: 'acct-trust',
        date: '11/06/2026',
        memo: 'Trust deposit — TRAINING-05 Check #1042',
        paymentTransactionIds: [T05_RECEIPT_NOV05.id],
        totalAmount: 750,
      };
      const linkedTx: BankTransaction = {
        id: 'btx-inc08-trust-750',
        bankAccountId: 'acct-trust',
        propertyId: 'prop-sample',
        date: '11/06/2026',
        num: 'DEPS',
        paidBy: 'TRAINING-05',
        paidTo: '',
        memo: 'Trust deposit — TRAINING-05 Check #1042',
        paymentAmount: null,
        depositAmount: 750,
        cleared: false,
        linkedDepositId: linkedDeposit.id,
      };
      return buildCleanTaskScenario({
        scenarioId: 'inc-08-trace-rent-through-bank',
        label: 'INC-08 — Trace Rent Through the Bank',
        leaseLedgers: {
          'lease-training-05': [
            T05_CHARGE_NOV,
            { ...T05_RECEIPT_NOV05, depositId: linkedDeposit.id },
          ],
        },
        bankDeposits: [linkedDeposit],
        bankTransactions: [linkedTx],
      });
    },
    grade: async (input) => {
      const checks: GradingCheckResult[] = [];
      const chargeId = parseStructuredString(input.structuredResponse, 'chargeEntryId');
      const receiptId = parseStructuredString(input.structuredResponse, 'receiptEntryId');
      const depositId = parseStructuredString(input.structuredResponse, 'bankDepositId');
      const remaining = parseStructuredNumber(input.structuredResponse, 'remainingBalance');
      const secondIncome = parseStructuredBoolean(
        input.structuredResponse,
        'depositCreatesSecondIncome'
      );

      const linksOk =
        chargeId === T05_CHARGE_NOV.id &&
        receiptId === T05_RECEIPT_NOV05.id &&
        (depositId === 'dep-inc08-trust-750' || depositId === 'btx-inc08-trust-750');
      checks.push({
        id: 'inc08.three-linked-records',
        label: 'Identified all three linked records (charge, receipt, deposit)',
        passed: linksOk,
        severity: 'critical',
        detail: linksOk
          ? `Linked chain verified: ${chargeId} -> ${receiptId} -> ${depositId}.`
          : `Expected charge chg-inc-t05-nov, receipt pmt-inc-t05-1042, deposit dep-inc08-trust-750; got (${chargeId}, ${receiptId}, ${depositId}).`,
      });

      checks.push({
        id: 'inc08.remaining-balance',
        label: 'Reported $450.00 remaining balance',
        passed: approxEqual(remaining, 450),
        severity: 'critical',
        detail: approxEqual(remaining, 450)
          ? 'Correctly reported $450.00 remaining ($1,200 - $750).'
          : `Expected $450.00 remaining; received ${remaining ?? 'blank'}.`,
      });

      checks.push({
        id: 'inc08.no-double-income-rule',
        label: 'Confirmed bank deposit does not create a second rental income entry',
        passed: secondIncome === false,
        severity: 'critical',
        detail:
          secondIncome === false
            ? 'Correctly confirmed bank deposit reclassifies Undeposited Funds to Trust cash without duplicating Rent Income.'
            : 'A bank deposit of an existing receipt must NOT create a second Rent Income entry.',
      });

      const delta = compareCanonicalAccountingState(
        input.initialState,
        input.currentState,
        {},
        input.initialScenarioContext,
        input.currentScenarioContext
      );
      checks.push({
        id: 'inc08.no-mutation',
        label: 'No accounting records mutated',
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

// Keep round2 referenced cleanly if needed
void round2;
