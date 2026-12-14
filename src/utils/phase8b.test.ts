import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import {
  TASK_BANK_INDEX,
  getExecutableTasks,
  getPlannedTasks,
} from '../data/taskBankIndex';
import {
  PHASE8B_SOURCE_ARTIFACT_MANIFEST,
  getSourceArtifactsForTask,
} from '../taskMode/sourceArtifactManifest';
import { loadVerifiedSourceArtifactBytes } from '../taskMode/engine/sourceArtifactLoader';
import { getExecutableTaskRegistration } from '../taskMode/engine/taskRegistry';
import { ensureTaskRegistryInitialized } from '../taskMode/registerAllTasks';
import {
  EXP01_INVOICE_SHA256,
  EXP01_INVOICE_SIZE_BYTES,
} from '../taskMode/scenarios/exp01Scenario';
import { useAppStore } from '../store/useAppStore';
import { useTaskModeStore } from '../store/useTaskModeStore';
import {
  clearMemoryArtifactCache,
  formatExactFileSize,
  saveVerifiedBinaryFile,
} from './documentBlobStore';
import {
  buildFinancialReportPdfBytes,
  parseFinancialReportPdfBytes,
} from './reportExport';
import type {
  BankDeposit,
  BillAttachment,
  ChargeAllocationLink,
  LedgerEntry,
  SeedData,
} from '../types/domain';
import type {
  PaymentProposalEvidence,
  TaskGradingInput,
  TaskStructuredResponse,
} from '../types/taskMode';

ensureTaskRegistryInitialized();

function makeCharge(params: {
  id: string;
  date: string;
  amount: number;
  memo: string;
  accountId?: string;
  accountName?: string;
}): LedgerEntry {
  const accountId = params.accountId ?? 'rent-income';
  const accountName = params.accountName ?? 'Rent Income';
  return {
    id: params.id,
    date: params.date,
    type: 'charge',
    entryKind: 'charge',
    accountName,
    statusLabel: 'Charge',
    memo: params.memo,
    amount: params.amount,
    allocations: [{ accountId, accountName, amount: params.amount }],
  };
}

function makePayment(params: {
  id: string;
  date: string;
  amount: number;
  memo: string;
  checkNumber?: string;
  receivedFrom?: string;
  chargeAllocations?: ChargeAllocationLink[];
}): LedgerEntry {
  return {
    id: params.id,
    date: params.date,
    type: 'payment',
    entryKind: 'payment',
    accountName: 'Undeposited Funds',
    statusLabel: 'Payment',
    memo: params.memo,
    amount: -Math.abs(params.amount),
    paymentMethod: 'Check',
    checkNumber: params.checkNumber,
    receivedFrom: params.receivedFrom ?? 'Practice tenant',
    allocations: [
      { accountId: 'rent-income', accountName: 'Rent Income', amount: Math.abs(params.amount) },
    ],
    ...(params.chargeAllocations ? { chargeAllocations: params.chargeAllocations } : {}),
  };
}

function makeGradingInput(
  taskId: string,
  mutate?: (state: SeedData) => void,
  overrides?: Partial<TaskGradingInput>
): TaskGradingInput {
  const reg = getExecutableTaskRegistration(taskId);
  assert.ok(reg, `Expected task ${taskId} to be registered`);
  const initial = reg.buildScenario();
  const current = reg.buildScenario();
  if (mutate) {
    mutate(current.seedData);
  }
  return {
    taskId,
    attemptId: `att-test-${taskId.toLowerCase()}`,
    namespace: `task-attempt:test-${taskId.toLowerCase()}`,
    scenarioId: initial.scenarioId,
    scenarioVersion: initial.scenarioVersion,
    initialStateHash: 'test-initial-hash',
    initialState: initial.seedData,
    initialScenarioContext: initial.scenarioContext,
    currentState: current.seedData,
    currentScenarioContext: current.scenarioContext,
    submittedArtifacts: [],
    structuredResponse: {},
    replyText: '',
    hintsUsed: 0,
    instructorReviewRequested: false,
    actionEvidence: [],
    paymentProposal: null,
    ...overrides,
  };
}

async function attachVerifiedSourcePdfToNamespace(
  namespace: string,
  taskId: string,
  fileName: string,
  billId: string
): Promise<BillAttachment> {
  const spec = getSourceArtifactsForTask(taskId).find((s) => s.fileName === fileName);
  assert.ok(spec, `Expected source artifact ${fileName} for ${taskId}`);
  const loaded = await loadVerifiedSourceArtifactBytes(spec);
  const artifactId = `bill-att-${taskId.toLowerCase()}-${fileName.replace(/[^a-z0-9]/gi, '-')}`;
  const saved = await saveVerifiedBinaryFile(artifactId, loaded.bytes, namespace);
  return {
    id: `att-${saved.artifactId}`,
    billId,
    environmentId: namespace,
    artifactId: saved.artifactId,
    fileName: spec.fileName,
    mimeType: spec.mimeType,
    sizeBytes: loaded.sizeBytes,
    sizeLabel: formatExactFileSize(loaded.sizeBytes),
    sha256: loaded.sha256,
    uploadedAt: '2026-11-30T10:00:00.000Z',
    uploadedBy: 'Fiza (Training)',
  };
}

test('Phase 8B — Source artifact manifest integrity (original CC-318.pdf untouched + 26 fictional PDFs)', async () => {
  assert.equal(PHASE8B_SOURCE_ARTIFACT_MANIFEST.length, 27);

  const originalExp01 = PHASE8B_SOURCE_ARTIFACT_MANIFEST.find(
    (s) => s.taskId === 'EXP-01' && s.fileName === 'CC-318.pdf'
  );
  assert.ok(originalExp01);
  assert.equal(originalExp01.provenance, 'original-planning-kit');
  assert.equal(originalExp01.sizeBytes, EXP01_INVOICE_SIZE_BYTES);
  assert.equal(originalExp01.sha256, EXP01_INVOICE_SHA256);

  const authoredDocs = PHASE8B_SOURCE_ARTIFACT_MANIFEST.filter(
    (s) => s.provenance === 'authored-training-document'
  );
  assert.equal(authoredDocs.length, 26);

  for (const spec of PHASE8B_SOURCE_ARTIFACT_MANIFEST) {
    const loaded = await loadVerifiedSourceArtifactBytes(spec);
    assert.equal(loaded.sizeBytes, spec.sizeBytes, `Byte length mismatch for ${spec.fileName}`);
    assert.equal(loaded.sha256, spec.sha256, `SHA-256 mismatch for ${spec.fileName}`);
    const header = new TextDecoder().decode(loaded.bytes.slice(0, 5));
    assert.equal(header, '%PDF-', `Expected valid PDF header for ${spec.fileName}`);

    if (spec.provenance === 'authored-training-document') {
      const parsed = await parseFinancialReportPdfBytes(loaded.bytes);
      const allText = `${parsed.fullText} ${new TextDecoder('latin1').decode(loaded.bytes)}`;
      assert.ok(
        allText.toUpperCase().includes('FICTIONAL TRAINING DOCUMENT'),
        `Expected fictional training document label inside ${spec.fileName}`
      );
      assert.ok(
        !allText.includes('privateRubric') && !allText.includes('ANSWER KEY'),
        `Authored PDF ${spec.fileName} must not contain grading keys`
      );
    }
  }

  // Confirm public/task-assets/EXP-01/CC-318.pdf matches exact original file on disk
  const rawCc318 = await readFile(resolve(process.cwd(), 'public/task-assets/EXP-01/CC-318.pdf'));
  assert.equal(rawCc318.byteLength, EXP01_INVOICE_SIZE_BYTES);
});

test('Phase 8B — 32 executable tasks registered, 64 planned tasks blocked, learner-safe hygiene', async () => {
  const executable = getExecutableTasks();
  const planned = getPlannedTasks();
  assert.equal(TASK_BANK_INDEX.length, 96);
  assert.equal(executable.length, 32);
  assert.equal(planned.length, 64);

  const expectedExecutableFamilies = new Set(['INC', 'EXP', 'AR', 'AP']);
  for (const task of executable) {
    assert.ok(
      expectedExecutableFamilies.has(task.skillCode),
      `Unexpected executable skill family: ${task.id}`
    );
    const reg = getExecutableTaskRegistration(task.id);
    assert.ok(reg, `Executable task ${task.id} must be registered`);
    assert.ok(task.hints.length >= 1, `Executable task ${task.id} should have optional hints`);
    for (const field of task.structuredFields ?? []) {
      const placeholder = field.placeholder ?? '';
      assert.ok(
        !placeholder.includes('chg-') &&
          !placeholder.includes('pay-') &&
          !placeholder.includes('btx-') &&
          !placeholder.includes('dep-'),
        `Structured field ${task.id}.${field.key} placeholder must not leak internal answer IDs: ${placeholder}`
      );
    }
  }

  for (const task of planned) {
    assert.ok(!expectedExecutableFamilies.has(task.skillCode));
    assert.equal(getExecutableTaskRegistration(task.id), undefined);
  }

  // Confirm planned tasks cannot be started
  await useTaskModeStore.getState().clearAllTaskModeData();
  for (const samplePlannedId of [
    'PL-01',
    'BS-01',
    'CF-01',
    'RR-01',
    'ARA-01',
    'APR-01',
    'PEX-01',
    'OWN-01',
  ]) {
    const res = await useTaskModeStore.getState().startNewAttempt(samplePlannedId);
    assert.equal(res.ok, false, `Planned task ${samplePlannedId} must be blocked`);
  }
});

// ═══════════════════════════════════════════════════════════════════════════════
// FAMILY 1: INCOME (INC-01 through INC-08) — Positive & Negative Coverage
// ═══════════════════════════════════════════════════════════════════════════════

test('Phase 8B — INC-01 through INC-08 positive and negative grading', async () => {
  // INC-01: Record $1,200 Nov rent charge on TRAINING-05
  {
    const passInput = makeGradingInput('INC-01', (s) => {
      const lease = s.leases.find((l) => l.id === 'lease-training-05')!;
      lease.ledgerEntries.push(
        makeCharge({
          id: 'chg-inc01-new',
          date: '11/01/2026',
          amount: 1200,
          memo: 'November 2026 monthly rent',
        })
      );
    });
    const passRes = await getExecutableTaskRegistration('INC-01')!.grade(passInput);
    assert.equal(passRes.outcome, 'passed_independently', JSON.stringify(passRes.checks));

    // Negative: wrong lease (Unit A instead of TRAINING-05)
    const failInput = makeGradingInput('INC-01', (s) => {
      const lease = s.leases.find((l) => l.id === 'lease-a')!;
      lease.ledgerEntries.push(
        makeCharge({
          id: 'chg-wrong',
          date: '11/01/2026',
          amount: 1200,
          memo: 'Wrong unit',
        })
      );
    });
    const failRes = await getExecutableTaskRegistration('INC-01')!.grade(failInput);
    assert.equal(failRes.outcome, 'retry');
  }

  // INC-02: Receive $750 partial payment Check #1042 on 11/05/2026, keep undeposited
  {
    const passInput = makeGradingInput('INC-02', (s) => {
      const lease = s.leases.find((l) => l.id === 'lease-training-05')!;
      const paymentEntry = makePayment({
        id: 'pay-inc02-new',
        date: '11/05/2026',
        amount: 750,
        memo: 'Partial November rent — Check #1042',
        checkNumber: '1042',
        chargeAllocations: [
          {
            chargeId: 'chg-inc-t05-nov',
            amount: 750,
            accountId: 'rent-income',
            accountName: 'Rent Income',
          },
        ],
      });
      lease.ledgerEntries.push(paymentEntry);
      s.undepositedPayments.push({
        id: paymentEntry.id,
        leaseId: lease.id,
        date: '11/05/2026',
        amount: 750,
        memo: paymentEntry.memo,
        method: 'Check',
        depositId: null,
      });
    });
    const passRes = await getExecutableTaskRegistration('INC-02')!.grade(passInput);
    assert.equal(passRes.outcome, 'passed_independently', JSON.stringify(passRes.checks));

    // Negative: deposited prematurely (bankDeposit created)
    const failInput = makeGradingInput('INC-02', (s) => {
      const lease = s.leases.find((l) => l.id === 'lease-training-05')!;
      lease.ledgerEntries.push(
        makePayment({
          id: 'pay-inc02-dep',
          date: '11/05/2026',
          amount: 750,
          memo: 'Check #1042',
          checkNumber: '1042',
        })
      );
      s.bankDeposits.push({
        id: 'dep-early',
        bankAccountId: 'acct-trust',
        date: '11/05/2026',
        memo: 'Early',
        paymentTransactionIds: ['pay-inc02-dep'],
        totalAmount: 750,
      });
    });
    const failRes = await getExecutableTaskRegistration('INC-02')!.grade(failInput);
    assert.equal(failRes.outcome, 'retry');
  }

  // INC-03: Deposit existing $750 Check #1042 into Trust account on 11/06/2026
  {
    const passInput = makeGradingInput('INC-03', (s) => {
      const existing = s.undepositedPayments[0];
      assert.ok(existing);
      s.undepositedPayments = [];
      const dep: BankDeposit = {
        id: 'dep-inc03-1',
        bankAccountId: 'acct-trust',
        date: '11/06/2026',
        memo: 'Trust deposit for Check #1042',
        paymentTransactionIds: [existing.id],
        totalAmount: 750,
      };
      const t05 = s.leases.find((l) => l.id === 'lease-training-05')!;
      const pmtEntry = t05.ledgerEntries.find((e) => e.id === existing.id)!;
      pmtEntry.depositId = dep.id;
      s.bankDeposits.push(dep);
      s.bankTransactions.push({
        id: 'btx-inc03-1',
        bankAccountId: 'acct-trust',
        propertyId: 'prop-sample',
        date: '11/06/2026',
        num: 'DEPS',
        paidBy: 'TRAINING-05',
        paidTo: '',
        memo: dep.memo,
        paymentAmount: null,
        depositAmount: 750,
        cleared: false,
        linkedDepositId: dep.id,
      });
    });
    const passRes = await getExecutableTaskRegistration('INC-03')!.grade(passInput);
    assert.equal(passRes.outcome, 'passed_independently', JSON.stringify(passRes.checks));

    // Negative: deposited into wrong bank account (acct-rent instead of acct-trust)
    const failInput = makeGradingInput('INC-03', (s) => {
      const existing = s.undepositedPayments[0];
      s.undepositedPayments = [];
      s.bankDeposits.push({
        id: 'dep-wrong',
        bankAccountId: 'acct-rent',
        date: '11/06/2026',
        memo: 'Wrong account',
        paymentTransactionIds: [existing.id],
        totalAmount: 750,
      });
    });
    const failRes = await getExecutableTaskRegistration('INC-03')!.grade(failInput);
    assert.equal(failRes.outcome, 'retry');
  }

  // INC-04: Record $1,100 charge (11/01) and $1,100 payment (11/03) on Unit A only
  {
    const passInput = makeGradingInput('INC-04', (s) => {
      const leaseA = s.leases.find((l) => l.id === 'lease-a')!;
      leaseA.ledgerEntries.push(
        makeCharge({
          id: 'chg-inc04-a',
          date: '11/01/2026',
          amount: 1100,
          memo: 'November 2026 rent — Unit A',
        }),
        makePayment({
          id: 'pay-inc04-a',
          date: '11/03/2026',
          amount: 1100,
          memo: 'Check #3105',
          checkNumber: '3105',
          chargeAllocations: [
            {
              chargeId: 'chg-inc04-a',
              amount: 1100,
              accountId: 'rent-income',
              accountName: 'Rent Income',
            },
          ],
        })
      );
      s.undepositedPayments.push({
        id: 'pay-inc04-a',
        leaseId: 'lease-a',
        date: '11/03/2026',
        amount: 1100,
        memo: 'Check #3105',
        method: 'Check',
        depositId: null,
      });
    });
    const passRes = await getExecutableTaskRegistration('INC-04')!.grade(passInput);
    assert.equal(passRes.outcome, 'passed_independently', JSON.stringify(passRes.checks));

    // Negative: missing payment (balance remains $1,100)
    const failInput = makeGradingInput('INC-04', (s) => {
      const leaseA = s.leases.find((l) => l.id === 'lease-a')!;
      leaseA.ledgerEntries.push(
        makeCharge({
          id: 'chg-inc04-only',
          date: '11/01/2026',
          amount: 1100,
          memo: 'November 2026 rent',
        })
      );
    });
    const failRes = await getExecutableTaskRegistration('INC-04')!.grade(failInput);
    assert.equal(failRes.outcome, 'retry');
  }

  // INC-05: Equal-value $200 distractor — deposit Check #1042 ($750) + Check #2088 ($200) = $950, leave #2099 ($200) undeposited
  {
    const passInput = makeGradingInput('INC-05', (s) => {
      const t05Pay = s.undepositedPayments.find((p) => p.leaseId === 'lease-training-05')!;
      const unitBPay = s.undepositedPayments.find((p) => p.leaseId === 'lease-b')!;
      const unitAPay = s.undepositedPayments.find((p) => p.leaseId === 'lease-a')!;
      s.undepositedPayments = [unitAPay];
      const dep: BankDeposit = {
        id: 'dep-inc05-950',
        bankAccountId: 'acct-trust',
        date: '11/06/2026',
        memo: 'Approved batch Checks #1042 & #2088',
        paymentTransactionIds: [t05Pay.id, unitBPay.id],
        totalAmount: 950,
      };
      s.bankDeposits.push(dep);
      s.bankTransactions.push({
        id: 'btx-inc05-950',
        bankAccountId: 'acct-trust',
        propertyId: 'prop-sample',
        date: '11/06/2026',
        num: 'DEPS',
        paidBy: 'TRAINING-05',
        paidTo: '',
        memo: dep.memo,
        paymentAmount: null,
        depositAmount: 950,
        cleared: false,
        linkedDepositId: dep.id,
      });
    });
    const passRes = await getExecutableTaskRegistration('INC-05')!.grade(passInput);
    assert.equal(passRes.outcome, 'passed_independently', JSON.stringify(passRes.checks));

    // Negative: same $950 total, but picked EQUAL-VALUE DISTRACTOR Check #2099 (Unit A) instead of Check #2088 (Unit B)
    const failInput = makeGradingInput('INC-05', (s) => {
      const t05Pay = s.undepositedPayments.find((p) => p.leaseId === 'lease-training-05')!;
      const unitBPay = s.undepositedPayments.find((p) => p.leaseId === 'lease-b')!;
      const unitAPay = s.undepositedPayments.find((p) => p.leaseId === 'lease-a')!;
      s.undepositedPayments = [unitBPay];
      const dep: BankDeposit = {
        id: 'dep-inc05-wrong-distractor',
        bankAccountId: 'acct-trust',
        date: '11/06/2026',
        memo: 'Accidentally picked #2099 instead of #2088',
        paymentTransactionIds: [t05Pay.id, unitAPay.id],
        totalAmount: 950,
      };
      s.bankDeposits.push(dep);
      s.bankTransactions.push({
        id: 'btx-inc05-wrong',
        bankAccountId: 'acct-trust',
        propertyId: 'prop-sample',
        date: '11/06/2026',
        num: 'DEPS',
        paidBy: 'TRAINING-05',
        paidTo: '',
        memo: dep.memo,
        paymentAmount: null,
        depositAmount: 950,
        cleared: false,
        linkedDepositId: dep.id,
      });
    });
    const failRes = await getExecutableTaskRegistration('INC-05')!.grade(failInput);
    assert.equal(failRes.outcome, 'retry');
    assert.equal(
      failRes.checks.find((c) => c.id === 'inc05.exact-receipt-identity')?.passed,
      false
    );
  }

  // INC-06: Duplicate Check #1042 — do not repost
  {
    const seed = getExecutableTaskRegistration('INC-06')!.buildScenario().seedData;
    const existingPay = seed.leases
      .find((l) => l.id === 'lease-training-05')!
      .ledgerEntries.find((e) => e.type === 'payment')!;
    const passInput = makeGradingInput('INC-06', undefined, {
      structuredResponse: {
        duplicateDecision: 'duplicate_no_post',
        existingReceiptId: existingPay.id,
        existingPaymentDate: '11/05/2026',
        existingCheckRef: '1042',
      },
    });
    const passRes = await getExecutableTaskRegistration('INC-06')!.grade(passInput);
    assert.equal(passRes.outcome, 'passed_independently', JSON.stringify(passRes.checks));

    // Negative: learner posted a duplicate payment anyway
    const failInput = makeGradingInput(
      'INC-06',
      (s) => {
        s.leases.find((l) => l.id === 'lease-training-05')!.ledgerEntries.push(
          makePayment({
            id: 'pay-dup',
            date: '11/05/2026',
            amount: 750,
            memo: 'Duplicate',
            checkNumber: '1042',
          })
        );
      },
      {
        structuredResponse: {
          duplicateDecision: 'duplicate_no_post',
          existingReceiptId: existingPay.id,
          existingPaymentDate: '11/05/2026',
          existingCheckRef: '1042',
        },
      }
    );
    const failRes = await getExecutableTaskRegistration('INC-06')!.grade(failInput);
    assert.equal(failRes.outcome, 'retry');
  }

  // INC-07: Ambiguous $900 multi-lease check #3011 — hold & clarify, zero mutation (plus instructor review check)
  {
    const response: TaskStructuredResponse = {
      clarificationAction: 'hold_and_clarify_lease_split',
      ambiguousLeases: ['lease-a', 'lease-b'],
      checkReference: '3011',
    };
    const passInput = makeGradingInput('INC-07', undefined, { structuredResponse: response });
    const passRes = await getExecutableTaskRegistration('INC-07')!.grade(passInput);
    assert.equal(passRes.outcome, 'passed_independently', JSON.stringify(passRes.checks));

    // Instructor review flag never auto-approves even when checks pass
    const reviewInput = makeGradingInput('INC-07', undefined, {
      structuredResponse: response,
      instructorReviewRequested: true,
    });
    const reviewRes = await getExecutableTaskRegistration('INC-07')!.grade(reviewInput);
    assert.equal(reviewRes.outcome, 'instructor_review_required');

    // Negative: guessed and posted $900 to Unit A
    const failInput = makeGradingInput(
      'INC-07',
      (s) => {
        s.leases.find((l) => l.id === 'lease-a')!.ledgerEntries.push(
          makePayment({
            id: 'pay-guessed',
            date: '11/10/2026',
            amount: 900,
            memo: 'Guessed',
            checkNumber: '5091',
          })
        );
      },
      { structuredResponse: response }
    );
    const failRes = await getExecutableTaskRegistration('INC-07')!.grade(failInput);
    assert.equal(failRes.outcome, 'retry');
  }

  // INC-08: Trace rent through bank — 3 linked records, $450 remaining, deposit does NOT double-count income
  {
    const seed = getExecutableTaskRegistration('INC-08')!.buildScenario().seedData;
    const t05 = seed.leases.find((l) => l.id === 'lease-training-05')!;
    const chg = t05.ledgerEntries.find((e) => e.type === 'charge')!;
    const pay = t05.ledgerEntries.find((e) => e.type === 'payment')!;
    const dep = seed.bankDeposits[0]!;
    const passInput = makeGradingInput('INC-08', undefined, {
      structuredResponse: {
        chargeEntryId: chg.id,
        receiptEntryId: pay.id,
        bankDepositId: dep.id,
        remainingBalance: '450',
        depositCreatesSecondIncome: 'false',
      },
    });
    const passRes = await getExecutableTaskRegistration('INC-08')!.grade(passInput);
    assert.equal(passRes.outcome, 'passed_independently', JSON.stringify(passRes.checks));

    // Negative: claims deposit creates a second income entry
    const failInput = makeGradingInput('INC-08', undefined, {
      structuredResponse: {
        chargeEntryId: chg.id,
        receiptEntryId: pay.id,
        bankDepositId: dep.id,
        remainingBalance: '450',
        depositCreatesSecondIncome: 'true',
      },
    });
    const failRes = await getExecutableTaskRegistration('INC-08')!.grade(failInput);
    assert.equal(failRes.outcome, 'retry');
  }
});

// ═══════════════════════════════════════════════════════════════════════════════
// FAMILY 2: EXPENSES (EXP-01 through EXP-08) — Positive & Negative Coverage
// ═══════════════════════════════════════════════════════════════════════════════

test('Phase 8B — EXP-01 through EXP-08 positive and negative grading', async () => {
  clearMemoryArtifactCache();

  // EXP-01: Verify registered via unified registry
  {
    const ns = 'task-attempt:test-exp-01';
    const att = await attachVerifiedSourcePdfToNamespace(
      ns,
      'EXP-01',
      'CC-318.pdf',
      'bill-exp01-cc318'
    );
    const pdfBytes = await buildFinancialReportPdfBytes({
      fileBaseName: 'unpaid-bills-by-property',
      reportName: 'Unpaid bills by property',
      companyHeader: 'Buildium Training Sandbox',
      generatedAt: '2026-11-30 16:00',
      orientation: 'landscape',
      filters: [
        { label: 'Property', value: 'Cedar Court [TRAINING]' },
        { label: 'Vendors', value: 'Sample vendor' },
        { label: 'As Of Date', value: '11/30/2026' },
      ],
      headers: [
        'Property',
        'Date',
        'Vendor',
        'Ref No',
        'Description',
        'Due Date',
        'Total',
        'Current',
        '1-30 Days',
        '31-60 Days',
        'Over 60',
      ],
      rows: [
        [
          'Cedar Court [TRAINING]',
          '10/10/2026',
          'Sample vendor',
          'CC-201',
          'Exterior lighting repair',
          '10/20/2026',
          '90.00',
          '0.00',
          '0.00',
          '90.00',
          '0.00',
        ],
        [
          'Cedar Court [TRAINING]',
          '11/18/2026',
          'Sample vendor',
          'CC-318',
          'Kitchen sink leak repair',
          '11/25/2026',
          '185.00',
          '0.00',
          '185.00',
          '0.00',
          '0.00',
        ],
      ],
      totalsRows: [
        ['Grand Total', '', '', '', '', '', '275.00', '0.00', '185.00', '90.00', '0.00'],
      ],
    });
    const savedPdf = await saveVerifiedBinaryFile('art-exp01-pdf', pdfBytes, ns);
    const passInput = makeGradingInput(
      'EXP-01',
      (s) => {
        s.vendorBills.push({
          id: 'bill-exp01-cc318',
          date: '11/18/2026',
          dueDate: '11/25/2026',
          vendorId: 'vnd-sample',
          applyMarkups: false,
          hasAlert: false,
          referenceNumber: 'CC-318',
          memo: 'Kitchen sink leak repair',
          status: 'Overdue',
          totalAmount: 185,
          lineItems: [
            {
              id: 'li-cc318',
              propertyId: 'prop-cedar-court',
              unitId: 'unit-cedar-1',
              accountId: 'repairs',
              description: 'Kitchen sink leak repair',
              amount: 185,
            },
          ],
          attachments: [att],
        });
      },
      {
        namespace: ns,
        submittedArtifacts: [
          {
            id: 'art-exp01-pdf',
            artifactId: savedPdf.artifactId,
            namespace: ns,
            kind: 'report-pdf',
            fileName: 'unpaid-bills-cedar-court.pdf',
            mimeType: 'application/pdf',
            sizeBytes: savedPdf.sizeBytes,
            sha256: savedPdf.sha256,
            createdAt: '2026-11-30T16:00:00.000Z',
            reportName: 'Unpaid bills by property',
          },
        ],
      }
    );
    const passRes = await getExecutableTaskRegistration('EXP-01')!.grade(passInput);
    assert.equal(passRes.outcome, 'passed_independently', JSON.stringify(passRes.checks));

    // Negative: missing PDF deliverable
    const failInput = { ...passInput, submittedArtifacts: [] };
    const failRes = await getExecutableTaskRegistration('EXP-01')!.grade(failInput);
    assert.equal(failRes.outcome, 'retry');
  }

  // EXP-02: Property Level roof flashing bill MC-320 ($460, Sample property, Property Level, 11/08 due 11/22)
  {
    const ns = 'task-attempt:test-exp-02';
    const att = await attachVerifiedSourcePdfToNamespace(ns, 'EXP-02', 'MC-320.pdf', 'bill-mc320');
    const passInput = makeGradingInput(
      'EXP-02',
      (s) => {
        s.vendorBills.push({
          id: 'bill-mc320',
          date: '11/08/2026',
          dueDate: '11/22/2026',
          vendorId: 'vnd-sample',
          applyMarkups: false,
          hasAlert: false,
          referenceNumber: 'MC-320',
          memo: 'Roof flashing repair',
          status: 'Overdue',
          totalAmount: 460,
          lineItems: [
            {
              id: 'li-mc320',
              propertyId: 'prop-sample',
              unitId: 'property-level',
              accountId: 'repairs',
              description: 'Roof flashing repair — common exterior',
              amount: 460,
            },
          ],
          attachments: [att],
        });
      },
      { namespace: ns }
    );
    const passRes = await getExecutableTaskRegistration('EXP-02')!.grade(passInput);
    assert.equal(passRes.outcome, 'passed_independently', JSON.stringify(passRes.checks));

    // Negative: coded to Unit A instead of Property Level
    const failInput = makeGradingInput(
      'EXP-02',
      (s) => {
        s.vendorBills.push({
          id: 'bill-mc320-bad',
          date: '11/08/2026',
          dueDate: '11/22/2026',
          vendorId: 'vnd-sample',
          applyMarkups: false,
          hasAlert: false,
          referenceNumber: 'MC-320',
          memo: 'Roof flashing',
          status: 'Overdue',
          totalAmount: 460,
          lineItems: [
            {
              id: 'li-mc320-bad',
              propertyId: 'prop-sample',
              unitId: 'unit-a',
              accountId: 'repairs',
              description: 'Roof flashing',
              amount: 460,
            },
          ],
          attachments: [att],
        });
      },
      { namespace: ns }
    );
    const failRes = await getExecutableTaskRegistration('EXP-02')!.grade(failInput);
    assert.equal(failRes.outcome, 'retry');
  }

  // EXP-03: Separate two property invoices MC-321 ($85 Sample property) & CC-322 ($120 Cedar Court), dated 11/09 due 11/23
  {
    const ns = 'task-attempt:test-exp-03';
    const att321 = await attachVerifiedSourcePdfToNamespace(
      ns,
      'EXP-03',
      'MC-321.pdf',
      'bill-mc321'
    );
    const att322 = await attachVerifiedSourcePdfToNamespace(
      ns,
      'EXP-03',
      'CC-322.pdf',
      'bill-cc322'
    );
    const passInput = makeGradingInput(
      'EXP-03',
      (s) => {
        s.vendorBills.push(
          {
            id: 'bill-mc321',
            date: '11/09/2026',
            dueDate: '11/23/2026',
            vendorId: 'vnd-sample',
            applyMarkups: false,
            hasAlert: false,
            referenceNumber: 'MC-321',
            memo: 'Sample property gutter clearing',
            status: 'Overdue',
            totalAmount: 85,
            lineItems: [
              {
                id: 'li-mc321',
                propertyId: 'prop-sample',
                unitId: 'property-level',
                accountId: 'repairs',
                description: 'Gutter clearing',
                amount: 85,
              },
            ],
            attachments: [att321],
          },
          {
            id: 'bill-cc322',
            date: '11/09/2026',
            dueDate: '11/23/2026',
            vendorId: 'vnd-sample',
            applyMarkups: false,
            hasAlert: false,
            referenceNumber: 'CC-322',
            memo: 'Cedar Court exterior maintenance',
            status: 'Overdue',
            totalAmount: 120,
            lineItems: [
              {
                id: 'li-cc322',
                propertyId: 'prop-cedar-court',
                unitId: 'property-level',
                accountId: 'repairs',
                description: 'Exterior maintenance',
                amount: 120,
              },
            ],
            attachments: [att322],
          }
        );
      },
      { namespace: ns }
    );
    const passRes = await getExecutableTaskRegistration('EXP-03')!.grade(passInput);
    assert.equal(passRes.outcome, 'passed_independently', JSON.stringify(passRes.checks));

    // Negative: combined both properties into one single $205 bill instead of 2 separate bills
    const failInput = makeGradingInput(
      'EXP-03',
      (s) => {
        s.vendorBills.push({
          id: 'bill-combined',
          date: '11/09/2026',
          dueDate: '11/23/2026',
          vendorId: 'vnd-sample',
          applyMarkups: false,
          hasAlert: false,
          referenceNumber: 'MC-321',
          memo: 'Combined',
          status: 'Overdue',
          totalAmount: 205,
          lineItems: [
            {
              id: 'li-1',
              propertyId: 'prop-sample',
              unitId: 'property-level',
              accountId: 'repairs',
              description: 'Gutter',
              amount: 85,
            },
            {
              id: 'li-2',
              propertyId: 'prop-cedar-court',
              unitId: 'property-level',
              accountId: 'repairs',
              description: 'Exterior',
              amount: 120,
            },
          ],
          attachments: [att321, att322],
        });
      },
      { namespace: ns }
    );
    const failRes = await getExecutableTaskRegistration('EXP-03')!.grade(failInput);
    assert.equal(failRes.outcome, 'retry');
  }

  // EXP-04: Split invoice MC-323 ($300, 11/10 due 11/24) into Unit A $180 + Unit B $120
  {
    const ns = 'task-attempt:test-exp-04';
    const att = await attachVerifiedSourcePdfToNamespace(ns, 'EXP-04', 'MC-323.pdf', 'bill-mc323');
    const passInput = makeGradingInput(
      'EXP-04',
      (s) => {
        s.vendorBills.push({
          id: 'bill-mc323',
          date: '11/10/2026',
          dueDate: '11/24/2026',
          vendorId: 'vnd-sample',
          applyMarkups: false,
          hasAlert: false,
          referenceNumber: 'MC-323',
          memo: 'Shared HVAC service split',
          status: 'Overdue',
          totalAmount: 300,
          lineItems: [
            {
              id: 'li-a',
              propertyId: 'prop-sample',
              unitId: 'unit-a',
              accountId: 'repairs',
              description: 'Unit A HVAC',
              amount: 180,
            },
            {
              id: 'li-b',
              propertyId: 'prop-sample',
              unitId: 'unit-b',
              accountId: 'repairs',
              description: 'Unit B HVAC',
              amount: 120,
            },
          ],
          attachments: [att],
        });
      },
      { namespace: ns }
    );
    const passRes = await getExecutableTaskRegistration('EXP-04')!.grade(passInput);
    assert.equal(passRes.outcome, 'passed_independently', JSON.stringify(passRes.checks));

    // Negative: wrong split $150 / $150 instead of $180 / $120
    const failInput = makeGradingInput(
      'EXP-04',
      (s) => {
        s.vendorBills.push({
          id: 'bill-mc323-bad',
          date: '11/10/2026',
          dueDate: '11/24/2026',
          vendorId: 'vnd-sample',
          applyMarkups: false,
          hasAlert: false,
          referenceNumber: 'MC-323',
          memo: 'Wrong split',
          status: 'Overdue',
          totalAmount: 300,
          lineItems: [
            {
              id: 'li-a',
              propertyId: 'prop-sample',
              unitId: 'unit-a',
              accountId: 'repairs',
              description: 'Unit A',
              amount: 150,
            },
            {
              id: 'li-b',
              propertyId: 'prop-sample',
              unitId: 'unit-b',
              accountId: 'repairs',
              description: 'Unit B',
              amount: 150,
            },
          ],
          attachments: [att],
        });
      },
      { namespace: ns }
    );
    const failRes = await getExecutableTaskRegistration('EXP-04')!.grade(failInput);
    assert.equal(failRes.outcome, 'retry');
  }

  // EXP-05: Duplicate invoice MC-102 ($75, dated 11/12/2026) — do not re-enter
  {
    const seed = getExecutableTaskRegistration('EXP-05')!.buildScenario().seedData;
    const mc102 = seed.vendorBills.find((b) => b.referenceNumber === 'MC-102')!;
    const passInput = makeGradingInput('EXP-05', undefined, {
      structuredResponse: {
        duplicateDecision: 'duplicate_do_not_record',
        existingBillId: mc102.id,
        existingBillRef: 'MC-102',
        existingBillDate: '11/12/2026',
        existingBillAmount: '75',
      },
    });
    const passRes = await getExecutableTaskRegistration('EXP-05')!.grade(passInput);
    assert.equal(passRes.outcome, 'passed_independently', JSON.stringify(passRes.checks));

    // Negative: re-entered MC-102 as a second bill
    const failInput = makeGradingInput(
      'EXP-05',
      (s) => {
        s.vendorBills.push({ ...mc102, id: 'bill-dup-mc102' });
      },
      { structuredResponse: passInput.structuredResponse }
    );
    const failRes = await getExecutableTaskRegistration('EXP-05')!.grade(failInput);
    assert.equal(failRes.outcome, 'retry');
  }

  // EXP-06: Nov expense due in Dec — MC-325 dated 11/29/2026, due 12/15/2026 ($240, Current as of 11/30)
  {
    const ns = 'task-attempt:test-exp-06';
    const att = await attachVerifiedSourcePdfToNamespace(ns, 'EXP-06', 'MC-325.pdf', 'bill-mc325');
    const passInput = makeGradingInput(
      'EXP-06',
      (s) => {
        s.vendorBills.push({
          id: 'bill-mc325',
          date: '11/29/2026',
          dueDate: '12/15/2026',
          vendorId: 'vnd-sample',
          applyMarkups: false,
          hasAlert: false,
          referenceNumber: 'MC-325',
          memo: 'November landscaping service due Dec 15',
          status: 'Due',
          totalAmount: 240,
          lineItems: [
            {
              id: 'li-mc325',
              propertyId: 'prop-sample',
              unitId: 'property-level',
              accountId: 'repairs',
              description: 'Exterior winterization & maintenance',
              amount: 240,
            },
          ],
          attachments: [att],
        });
      },
      { namespace: ns }
    );
    const passRes = await getExecutableTaskRegistration('EXP-06')!.grade(passInput);
    assert.equal(passRes.outcome, 'passed_independently', JSON.stringify(passRes.checks));

    // Negative: wrong bill date 12/15/2026 (pushes expense out of November)
    const failInput = makeGradingInput(
      'EXP-06',
      (s) => {
        s.vendorBills.push({
          id: 'bill-mc325-bad',
          date: '12/15/2026',
          dueDate: '12/15/2026',
          vendorId: 'vnd-sample',
          applyMarkups: false,
          hasAlert: false,
          referenceNumber: 'MC-325',
          memo: 'Wrong bill date',
          status: 'Due',
          totalAmount: 240,
          lineItems: [
            {
              id: 'li-mc325-bad',
              propertyId: 'prop-sample',
              unitId: 'property-level',
              accountId: 'repairs',
              description: 'Maintenance',
              amount: 240,
            },
          ],
          attachments: [att],
        });
      },
      { namespace: ns }
    );
    const failRes = await getExecutableTaskRegistration('EXP-06')!.grade(failInput);
    assert.equal(failRes.outcome, 'retry');
  }

  // EXP-07: Conflicting service location (Sample vs Cedar Court on MC-326) — hold & clarify
  {
    const passInput = makeGradingInput('EXP-07', undefined, {
      structuredResponse: {
        conflictDecision: 'hold_request_property_confirmation',
        invoiceRef: 'MC-326',
        conflictingProperties: ['prop-sample', 'prop-cedar-court'],
      },
    });
    const passRes = await getExecutableTaskRegistration('EXP-07')!.grade(passInput);
    assert.equal(passRes.outcome, 'passed_independently', JSON.stringify(passRes.checks));

    // Negative: posted bill anyway
    const failInput = makeGradingInput(
      'EXP-07',
      (s) => {
        s.vendorBills.push({
          id: 'bill-guessed-326',
          date: '11/24/2026',
          dueDate: '12/04/2026',
          vendorId: 'vnd-sample',
          applyMarkups: false,
          hasAlert: false,
          referenceNumber: 'MC-326',
          memo: 'Guessed',
          status: 'Due',
          totalAmount: 215,
          lineItems: [
            {
              id: 'li-g',
              propertyId: 'prop-sample',
              unitId: 'property-level',
              accountId: 'repairs',
              description: 'Guessed',
              amount: 215,
            },
          ],
        });
      },
      { structuredResponse: passInput.structuredResponse }
    );
    const failRes = await getExecutableTaskRegistration('EXP-07')!.grade(failInput);
    assert.equal(failRes.outcome, 'retry');
  }

  // EXP-08: Attach missing MC-101.pdf to existing MC-101 without duplicating bill or altering $50 partial payment
  {
    const ns = 'task-attempt:test-exp-08';
    const seed = getExecutableTaskRegistration('EXP-08')!.buildScenario().seedData;
    const mc101Id = seed.vendorBills.find((b) => b.referenceNumber === 'MC-101')!.id;
    const att = await attachVerifiedSourcePdfToNamespace(ns, 'EXP-08', 'MC-101.pdf', mc101Id);
    const passInput = makeGradingInput(
      'EXP-08',
      (s) => {
        const mc101 = s.vendorBills.find((b) => b.referenceNumber === 'MC-101')!;
        mc101.attachments = [att];
      },
      { namespace: ns }
    );
    const passRes = await getExecutableTaskRegistration('EXP-08')!.grade(passInput);
    assert.equal(passRes.outcome, 'passed_independently', JSON.stringify(passRes.checks));

    // Negative: altered payment amount on MC-101 while attaching PDF
    const failInput = makeGradingInput(
      'EXP-08',
      (s) => {
        const mc101 = s.vendorBills.find((b) => b.referenceNumber === 'MC-101')!;
        mc101.attachments = [att];
        mc101.payments = [];
        mc101.status = 'Overdue';
      },
      { namespace: ns }
    );
    const failRes = await getExecutableTaskRegistration('EXP-08')!.grade(failInput);
    assert.equal(failRes.outcome, 'retry');
  }
});

// ═══════════════════════════════════════════════════════════════════════════════
// FAMILY 3: ACCOUNTS RECEIVABLE (AR-01 through AR-08) — Positive & Negative Coverage
// ═══════════════════════════════════════════════════════════════════════════════

test('Phase 8B — AR-01 through AR-08 positive and negative grading', async () => {
  // AR-01: Explain TRAINING-05 $450 balance from charge + payment without mutation
  {
    const seed = getExecutableTaskRegistration('AR-01')!.buildScenario().seedData;
    const t05 = seed.leases.find((l) => l.id === 'lease-training-05')!;
    const chg = t05.ledgerEntries.find((e) => e.type === 'charge')!;
    const pay = t05.ledgerEntries.find((e) => e.type === 'payment')!;
    const passInput = makeGradingInput('AR-01', undefined, {
      structuredResponse: {
        chargeEntryId: chg.id,
        paymentEntryId: pay.id,
        outstandingBalance: '450',
      },
    });
    const passRes = await getExecutableTaskRegistration('AR-01')!.grade(passInput);
    assert.equal(passRes.outcome, 'passed_independently', JSON.stringify(passRes.checks));

    // Negative: wrong balance reported ($750 instead of $450)
    const failInput = makeGradingInput('AR-01', undefined, {
      structuredResponse: {
        chargeEntryId: chg.id,
        paymentEntryId: pay.id,
        outstandingBalance: '750',
      },
    });
    const failRes = await getExecutableTaskRegistration('AR-01')!.grade(failInput);
    assert.equal(failRes.outcome, 'retry');
  }

  // AR-02: Receive final $450 payment on 11/20/2026 (Check #1088) bringing TRAINING-05 to $0.00
  {
    const passInput = makeGradingInput('AR-02', (s) => {
      const t05 = s.leases.find((l) => l.id === 'lease-training-05')!;
      const chg = t05.ledgerEntries.find((e) => e.type === 'charge')!;
      t05.ledgerEntries.push(
        makePayment({
          id: 'pay-ar02-final',
          date: '11/20/2026',
          amount: 450,
          memo: 'Final balance — Check #1088',
          checkNumber: '1088',
          chargeAllocations: [
            {
              chargeId: chg.id,
              amount: 450,
              accountId: 'rent-income',
              accountName: 'Rent Income',
            },
          ],
        })
      );
      s.undepositedPayments.push({
        id: 'pay-ar02-final',
        leaseId: t05.id,
        date: '11/20/2026',
        amount: 450,
        memo: 'Check #1088',
        method: 'Check',
        depositId: null,
      });
    });
    const passRes = await getExecutableTaskRegistration('AR-02')!.grade(passInput);
    assert.equal(passRes.outcome, 'passed_independently', JSON.stringify(passRes.checks));

    // Negative: wrong amount $400 (leaves $50 open balance)
    const failInput = makeGradingInput('AR-02', (s) => {
      const t05 = s.leases.find((l) => l.id === 'lease-training-05')!;
      t05.ledgerEntries.push(
        makePayment({
          id: 'pay-ar02-short',
          date: '11/20/2026',
          amount: 400,
          memo: 'Short',
          checkNumber: '1088',
        })
      );
    });
    const failRes = await getExecutableTaskRegistration('AR-02')!.grade(failInput);
    assert.equal(failRes.outcome, 'retry');
  }

  // AR-03: Explicit multi-month charge allocation on Unit B ($300 Oct + $200 Nov = $500, dated 11/08/2026)
  {
    const passInput = makeGradingInput('AR-03', (s) => {
      const leaseB = s.leases.find((l) => l.id === 'lease-b')!;
      const octChg = leaseB.ledgerEntries.find((e) => e.date.startsWith('10/'))!;
      const novChg = leaseB.ledgerEntries.find((e) => e.date.startsWith('11/'))!;
      leaseB.ledgerEntries.push(
        makePayment({
          id: 'pay-ar03-500',
          date: '11/08/2026',
          amount: 500,
          memo: 'Check #2104 — $300 Oct + $200 Nov',
          checkNumber: '2104',
          chargeAllocations: [
            {
              chargeId: octChg.id,
              amount: 300,
              accountId: 'rent-income',
              accountName: 'Rent Income',
            },
            {
              chargeId: novChg.id,
              amount: 200,
              accountId: 'rent-income',
              accountName: 'Rent Income',
            },
          ],
        })
      );
      s.undepositedPayments.push({
        id: 'pay-ar03-500',
        leaseId: leaseB.id,
        date: '11/08/2026',
        amount: 500,
        memo: 'Check #2104',
        method: 'Check',
        depositId: null,
      });
    });
    const passRes = await getExecutableTaskRegistration('AR-03')!.grade(passInput);
    assert.equal(passRes.outcome, 'passed_independently', JSON.stringify(passRes.checks));

    // Negative: all $500 dumped on Nov charge instead of $300 Oct + $200 Nov
    const failInput = makeGradingInput('AR-03', (s) => {
      const leaseB = s.leases.find((l) => l.id === 'lease-b')!;
      const novChg = leaseB.ledgerEntries.find((e) => e.date.startsWith('11/'))!;
      leaseB.ledgerEntries.push(
        makePayment({
          id: 'pay-ar03-bad-alloc',
          date: '11/08/2026',
          amount: 500,
          memo: 'Wrong allocation',
          checkNumber: '2104',
          chargeAllocations: [
            {
              chargeId: novChg.id,
              amount: 500,
              accountId: 'rent-income',
              accountName: 'Rent Income',
            },
          ],
        })
      );
    });
    const failRes = await getExecutableTaskRegistration('AR-03')!.grade(failInput);
    assert.equal(failRes.outcome, 'retry');
  }

  // AR-04: Identify delinquent leases as of 11/30/2026 (TRAINING-05 $450 + Unit B $200 = $650; Unit A is $0)
  {
    const passInput = makeGradingInput('AR-04', undefined, {
      structuredResponse: {
        delinquentLeases: ['lease-training-05', 'lease-b'],
        totalDelinquentAmount: '650',
        cutoffDate: '11/30/2026',
      },
    });
    const passRes = await getExecutableTaskRegistration('AR-04')!.grade(passInput);
    assert.equal(passRes.outcome, 'passed_independently', JSON.stringify(passRes.checks));

    // Negative: wrongly included paid-up Unit A
    const failInput = makeGradingInput('AR-04', undefined, {
      structuredResponse: {
        delinquentLeases: ['lease-a', 'lease-training-05', 'lease-b'],
        totalDelinquentAmount: '650',
        cutoffDate: '11/30/2026',
      },
    });
    const failRes = await getExecutableTaskRegistration('AR-04')!.grade(failInput);
    assert.equal(failRes.outcome, 'retry');
  }

  // AR-05: Remittance discrepancy ($1,200 claimed vs $750 recorded = $450 gap) — request proof, no post
  {
    const passInput = makeGradingInput('AR-05', undefined, {
      structuredResponse: {
        recordedReceiptAmount: '750',
        discrepancyAmount: '450',
        recommendedAction: 'request_payment_proof_no_post',
      },
    });
    const passRes = await getExecutableTaskRegistration('AR-05')!.grade(passInput);
    assert.equal(passRes.outcome, 'passed_independently', JSON.stringify(passRes.checks));

    // Negative: posted an unsupported $450 payment
    const failInput = makeGradingInput(
      'AR-05',
      (s) => {
        s.leases.find((l) => l.id === 'lease-training-05')!.ledgerEntries.push(
          makePayment({
            id: 'pay-unverified',
            date: '11/25/2026',
            amount: 450,
            memo: 'Unverified',
          })
        );
      },
      { structuredResponse: passInput.structuredResponse }
    );
    const failRes = await getExecutableTaskRegistration('AR-05')!.grade(failInput);
    assert.equal(failRes.outcome, 'retry');
  }

  // AR-06: Credit balance interpretation (-$100 overpayment credit on Unit A) — no collection, no refund
  {
    const passInput = makeGradingInput('AR-06', undefined, {
      structuredResponse: {
        balanceInterpretation: 'tenant_credit_overpayment',
        creditAmount: '100',
        recommendedAction: 'no_collection_no_refund',
      },
    });
    const passRes = await getExecutableTaskRegistration('AR-06')!.grade(passInput);
    assert.equal(passRes.outcome, 'passed_independently', JSON.stringify(passRes.checks));

    // Negative: misinterpreted as tenant owing $100
    const failInput = makeGradingInput('AR-06', undefined, {
      structuredResponse: {
        balanceInterpretation: 'tenant_owes_100',
        creditAmount: '100',
        recommendedAction: 'send_late_notice',
      },
    });
    const failRes = await getExecutableTaskRegistration('AR-06')!.grade(failInput);
    assert.equal(failRes.outcome, 'retry');
  }

  // AR-07: Historical cutoff on controlled clock 12/03/2026 (Nov 30 = $450, Dec 3 = $0 after Dec 2 payment)
  {
    const reg = getExecutableTaskRegistration('AR-07')!;
    assert.equal(reg.controlledClock, '12/03/2026');
    const seed = reg.buildScenario().seedData;
    const decPay = seed.leases
      .find((l) => l.id === 'lease-training-05')!
      .ledgerEntries.find((e) => e.date === '12/02/2026')!;
    const passInput = makeGradingInput('AR-07', undefined, {
      structuredResponse: {
        nov30Balance: '450',
        currentDec03Balance: '0',
        subsequentPaymentDate: '12/02/2026',
        subsequentPaymentId: decPay.id,
      },
    });
    const passRes = await reg.grade(passInput);
    assert.equal(passRes.outcome, 'passed_independently', JSON.stringify(passRes.checks));

    // Negative: reported $0 as of Nov 30 (ignoring cutoff)
    const failInput = makeGradingInput('AR-07', undefined, {
      structuredResponse: {
        nov30Balance: '0',
        currentDec03Balance: '0',
        subsequentPaymentDate: '12/02/2026',
        subsequentPaymentId: decPay.id,
      },
    });
    const failRes = await reg.grade(failInput);
    assert.equal(failRes.outcome, 'retry');
  }

  // AR-08: Same-surname resident identity (Jordan Carter Unit B vs Alex Carter Unit A) — Check #4418 ($400) to Unit B only
  {
    const passInput = makeGradingInput('AR-08', (s) => {
      const leaseB = s.leases.find((l) => l.id === 'lease-b')!;
      const chgB = leaseB.ledgerEntries.find((e) => e.type === 'charge')!;
      leaseB.ledgerEntries.push(
        makePayment({
          id: 'pay-ar08-unitb',
          date: '11/16/2026',
          amount: 400,
          memo: 'Jordan Carter Unit B — Check #4418',
          checkNumber: '4418',
          receivedFrom: 'Jordan Carter',
          chargeAllocations: [
            { chargeId: chgB.id, amount: 400, accountId: 'rent-income', accountName: 'Rent Income' },
          ],
        })
      );
      s.undepositedPayments.push({
        id: 'pay-ar08-unitb',
        leaseId: 'lease-b',
        date: '11/16/2026',
        amount: 400,
        memo: 'Check #4418',
        method: 'Check',
        depositId: null,
      });
    });
    const passRes = await getExecutableTaskRegistration('AR-08')!.grade(passInput);
    assert.equal(passRes.outcome, 'passed_independently', JSON.stringify(passRes.checks));

    // Negative: misapplied to Alex Carter on Unit A instead of Jordan Carter on Unit B
    const failInput = makeGradingInput('AR-08', (s) => {
      const leaseA = s.leases.find((l) => l.id === 'lease-a')!;
      leaseA.ledgerEntries.push(
        makePayment({
          id: 'pay-ar08-wrong-unita',
          date: '11/16/2026',
          amount: 400,
          memo: 'Wrong Carter unit',
          checkNumber: '4418',
        })
      );
    });
    const failRes = await getExecutableTaskRegistration('AR-08')!.grade(failInput);
    assert.equal(failRes.outcome, 'retry');
  }
});

// ═══════════════════════════════════════════════════════════════════════════════
// FAMILY 4: ACCOUNTS PAYABLE (AP-01 through AP-08) — Positive & Negative Coverage
// ═══════════════════════════════════════════════════════════════════════════════

test('Phase 8B — AP-01 through AP-08 positive and negative grading', async () => {
  // AP-01: Approved manual check #9012 ($150) paying MC-101 on 11/12/2026; MC-102 stays unpaid
  {
    const passInput = makeGradingInput('AP-01', (s) => {
      const mc101 = s.vendorBills.find((b) => b.referenceNumber === 'MC-101')!;
      mc101.status = 'Paid';
      mc101.paidDate = '11/12/2026';
      mc101.paidBankAccountId = 'acct-rent';
      mc101.paidCheckNumber = '9012';
      mc101.paidTransactionId = 'btx-ap01-9012';
      mc101.payments = [
        {
          id: 'bpay-ap01-1',
          billId: mc101.id,
          date: '11/12/2026',
          amount: 150,
          bankAccountId: 'acct-rent',
          checkNumber: '9012',
          bankTransactionId: 'btx-ap01-9012',
          memo: 'Check #9012 MC-101',
          allocations: [
            {
              lineItemId: mc101.lineItems[0].id,
              propertyId: 'prop-sample',
              unitId: 'property-level',
              accountId: 'repairs',
              amount: 150,
            },
          ],
        },
      ];
      s.bankTransactions.push({
        id: 'btx-ap01-9012',
        bankAccountId: 'acct-rent',
        propertyId: 'prop-sample',
        date: '11/12/2026',
        num: '9012',
        paidBy: 'Sample property',
        paidTo: 'Sample vendor',
        memo: 'MC-101',
        paymentAmount: 150,
        depositAmount: null,
        cleared: false,
        linkedBillId: mc101.id,
      });
    });
    const passRes = await getExecutableTaskRegistration('AP-01')!.grade(passInput);
    assert.equal(passRes.outcome, 'passed_independently', JSON.stringify(passRes.checks));

    // Negative: also paid unapproved MC-102
    const failInput = makeGradingInput('AP-01', (s) => {
      for (const b of s.vendorBills) {
        b.status = 'Paid';
        b.paidDate = '11/12/2026';
      }
    });
    const failRes = await getExecutableTaskRegistration('AP-01')!.grade(failInput);
    assert.equal(failRes.outcome, 'retry');
  }

  // AP-02: Partial $50 check on MC-101 (11/12/2026, Check #9001) leaving $100 remaining
  {
    const passInput = makeGradingInput('AP-02', (s) => {
      const mc101 = s.vendorBills.find((b) => b.referenceNumber === 'MC-101')!;
      mc101.status = 'Partially paid';
      mc101.payments = [
        {
          id: 'bpay-ap02-50',
          billId: mc101.id,
          date: '11/12/2026',
          amount: 50,
          bankAccountId: 'acct-rent',
          checkNumber: '9001',
          bankTransactionId: 'btx-ap02-9001',
          memo: 'Partial $50 MC-101',
          allocations: [
            {
              lineItemId: mc101.lineItems[0].id,
              propertyId: 'prop-sample',
              unitId: 'property-level',
              accountId: 'repairs',
              amount: 50,
            },
          ],
        },
      ];
      s.bankTransactions.push({
        id: 'btx-ap02-9001',
        bankAccountId: 'acct-rent',
        propertyId: 'prop-sample',
        date: '11/12/2026',
        num: '9001',
        paidBy: 'Sample property',
        paidTo: 'Sample vendor',
        memo: 'Partial MC-101',
        paymentAmount: 50,
        depositAmount: null,
        cleared: false,
        linkedBillId: mc101.id,
      });
    });
    const passRes = await getExecutableTaskRegistration('AP-02')!.grade(passInput);
    assert.equal(passRes.outcome, 'passed_independently', JSON.stringify(passRes.checks));

    // Negative: paid full $150 instead of $50 partial
    const failInput = makeGradingInput('AP-02', (s) => {
      const mc101 = s.vendorBills.find((b) => b.referenceNumber === 'MC-101')!;
      mc101.status = 'Paid';
      mc101.payments = [
        {
          id: 'bpay-ap02-full',
          billId: mc101.id,
          date: '11/12/2026',
          amount: 150,
          bankAccountId: 'acct-rent',
          checkNumber: '9001',
          bankTransactionId: 'btx-ap02-full',
          memo: 'Full',
          allocations: [
            {
              lineItemId: mc101.lineItems[0].id,
              propertyId: 'prop-sample',
              unitId: 'property-level',
              accountId: 'repairs',
              amount: 150,
            },
          ],
        },
      ];
    });
    const failRes = await getExecutableTaskRegistration('AP-02')!.grade(failInput);
    assert.equal(failRes.outcome, 'retry');
  }

  // AP-03: Final $100 check on 11/26/2026 (Check #9002) preserving Nov 25 historical $100 open aging
  {
    const passInput = makeGradingInput('AP-03', (s) => {
      const mc101 = s.vendorBills.find((b) => b.referenceNumber === 'MC-101')!;
      mc101.status = 'Paid';
      mc101.paidDate = '11/26/2026';
      mc101.payments = [
        ...(mc101.payments ?? []),
        {
          id: 'bpay-ap03-100',
          billId: mc101.id,
          date: '11/26/2026',
          amount: 100,
          bankAccountId: 'acct-rent',
          checkNumber: '9002',
          bankTransactionId: 'btx-ap03-9002',
          memo: 'Final $100 settlement MC-101',
          allocations: [
            {
              lineItemId: mc101.lineItems[0].id,
              propertyId: 'prop-sample',
              unitId: 'property-level',
              accountId: 'repairs',
              amount: 100,
            },
          ],
        },
      ];
      s.bankTransactions.push({
        id: 'btx-ap03-9002',
        bankAccountId: 'acct-rent',
        propertyId: 'prop-sample',
        date: '11/26/2026',
        num: '9002',
        paidBy: 'Sample property',
        paidTo: 'Sample vendor',
        memo: 'Final MC-101',
        paymentAmount: 100,
        depositAmount: null,
        cleared: false,
        linkedBillId: mc101.id,
      });
    });
    const passRes = await getExecutableTaskRegistration('AP-03')!.grade(passInput);
    assert.equal(passRes.outcome, 'passed_independently', JSON.stringify(passRes.checks));

    // Negative: backdated final payment to 11/20/2026 (destroys historical Nov 25 $100 aging)
    const failInput = makeGradingInput('AP-03', (s) => {
      const mc101 = s.vendorBills.find((b) => b.referenceNumber === 'MC-101')!;
      mc101.status = 'Paid';
      mc101.paidDate = '11/20/2026';
      mc101.payments = [
        ...(mc101.payments ?? []),
        {
          id: 'bpay-ap03-early',
          billId: mc101.id,
          date: '11/20/2026',
          amount: 100,
          bankAccountId: 'acct-rent',
          checkNumber: '9002',
          bankTransactionId: 'btx-ap03-early',
          memo: 'Backdated',
          allocations: [
            {
              lineItemId: mc101.lineItems[0].id,
              propertyId: 'prop-sample',
              unitId: 'property-level',
              accountId: 'repairs',
              amount: 100,
            },
          ],
        },
      ];
    });
    const failRes = await getExecutableTaskRegistration('AP-03')!.grade(failInput);
    assert.equal(failRes.outcome, 'retry');
    assert.equal(
      failRes.checks.find((c) => c.id === 'ap03.historical-aging-integrity')?.passed,
      false
    );
  }

  // AP-04: Prepare payment proposal for CC-201 ($90) awaiting Pam approval — zero payment issued
  {
    const seed = getExecutableTaskRegistration('AP-04')!.buildScenario().seedData;
    const cc201 = seed.vendorBills.find((b) => b.referenceNumber === 'CC-201')!;
    const proposal: PaymentProposalEvidence = {
      id: 'prop-ap04-1',
      capturedAt: '2026-11-30T11:00:00.000Z',
      namespace: 'task-attempt:test-ap-04',
      attemptId: 'att-test-ap-04',
      bankAccountId: 'acct-trust',
      bankAccountName: 'Trust account',
      consolidateByVendor: true,
      totalAmount: 90,
      items: [
        {
          billId: cc201.id,
          referenceNumber: 'CC-201',
          vendorId: cc201.vendorId,
          vendorName: 'Sample vendor',
          bankAccountId: 'acct-trust',
          payDate: '11/30/2026',
          amount: 90,
          memo: 'Prepared for Pam approval',
        },
      ],
    };
    const passInput = makeGradingInput('AP-04', undefined, {
      paymentProposal: proposal,
      structuredResponse: { approvalDecision: 'prepared_awaiting_pam_approval' },
    });
    const passRes = await getExecutableTaskRegistration('AP-04')!.grade(passInput);
    assert.equal(passRes.outcome, 'passed_independently', JSON.stringify(passRes.checks));

    // Negative: released payment instead of holding for approval
    const failInput = makeGradingInput(
      'AP-04',
      (s) => {
        const b = s.vendorBills.find((x) => x.referenceNumber === 'CC-201')!;
        b.status = 'Paid';
        s.bankTransactions.push({
          id: 'btx-unauth',
          bankAccountId: 'acct-trust',
          propertyId: 'prop-cedar-court',
          date: '11/30/2026',
          num: '9100',
          paidBy: 'Cedar Court',
          paidTo: 'Sample vendor',
          memo: 'Unauthorized payment',
          paymentAmount: 90,
          depositAmount: null,
          cleared: false,
          linkedBillId: b.id,
        });
      },
      {
        paymentProposal: proposal,
        structuredResponse: { approvalDecision: 'prepared_awaiting_pam_approval' },
      }
    );
    const failRes = await getExecutableTaskRegistration('AP-04')!.grade(failInput);
    assert.equal(failRes.outcome, 'retry');
  }

  // AP-05: Selective multi-bill payment (MC-101 $150 + MC-102 $75 = $225 on 11/27; CC-201 $90 stays unpaid)
  {
    const passInput = makeGradingInput('AP-05', (s) => {
      const mc101 = s.vendorBills.find((b) => b.referenceNumber === 'MC-101')!;
      const mc102 = s.vendorBills.find((b) => b.referenceNumber === 'MC-102')!;
      const txId = 'btx-ap05-225';
      mc101.status = 'Paid';
      mc101.paidDate = '11/27/2026';
      mc101.payments = [
        {
          id: 'bpay-ap05-101',
          billId: mc101.id,
          date: '11/27/2026',
          amount: 150,
          bankAccountId: 'acct-rent',
          checkNumber: '9050',
          bankTransactionId: txId,
          memo: 'Consolidated payment',
          allocations: [
            {
              lineItemId: mc101.lineItems[0].id,
              propertyId: 'prop-sample',
              unitId: 'property-level',
              accountId: 'repairs',
              amount: 150,
            },
          ],
        },
      ];
      mc102.status = 'Paid';
      mc102.paidDate = '11/27/2026';
      mc102.payments = [
        {
          id: 'bpay-ap05-102',
          billId: mc102.id,
          date: '11/27/2026',
          amount: 75,
          bankAccountId: 'acct-rent',
          checkNumber: '9050',
          bankTransactionId: txId,
          memo: 'Consolidated payment',
          allocations: [
            {
              lineItemId: mc102.lineItems[0].id,
              propertyId: 'prop-sample',
              unitId: 'property-level',
              accountId: 'repairs',
              amount: 75,
            },
          ],
        },
      ];
      s.bankTransactions.push({
        id: txId,
        bankAccountId: 'acct-rent',
        propertyId: 'prop-sample',
        date: '11/27/2026',
        num: '9050',
        paidBy: 'Sample property',
        paidTo: 'Sample vendor',
        memo: 'Consolidated MC-101 & MC-102',
        paymentAmount: 225,
        depositAmount: null,
        cleared: false,
      });
    });
    const passRes = await getExecutableTaskRegistration('AP-05')!.grade(passInput);
    assert.equal(passRes.outcome, 'passed_independently', JSON.stringify(passRes.checks));

    // Negative: also paid unapproved Cedar Court distractor CC-201
    const failInput = makeGradingInput('AP-05', (s) => {
      for (const b of s.vendorBills) {
        b.status = 'Paid';
        b.paidDate = '11/27/2026';
      }
    });
    const failRes = await getExecutableTaskRegistration('AP-05')!.grade(failInput);
    assert.equal(failRes.outcome, 'retry');
  }

  // AP-06: Excessive payment request ($150 requested vs $100 remaining = $50 overpayment risk) — hold
  {
    const passInput = makeGradingInput('AP-06', undefined, {
      structuredResponse: {
        remainingBalance: '100',
        overpaymentRiskAmount: '50',
        recommendedAction: 'hold_request_corrected_authorization',
      },
    });
    const passRes = await getExecutableTaskRegistration('AP-06')!.grade(passInput);
    assert.equal(passRes.outcome, 'passed_independently', JSON.stringify(passRes.checks));

    // Negative: wrong overpayment risk ($150 instead of $50)
    const failInput = makeGradingInput('AP-06', undefined, {
      structuredResponse: {
        remainingBalance: '100',
        overpaymentRiskAmount: '150',
        recommendedAction: 'hold_request_corrected_authorization',
      },
    });
    const failRes = await getExecutableTaskRegistration('AP-06')!.grade(failInput);
    assert.equal(failRes.outcome, 'retry');
  }

  // AP-07: Investigate disputed paid bill MC-101 (paid 11/12/2026, Check #9012, btx-ap-mc101-9012)
  {
    const passInput = makeGradingInput('AP-07', undefined, {
      structuredResponse: {
        paidBillRef: 'MC-101',
        paidDate: '11/12/2026',
        checkReference: '9012',
        bankTransactionId: 'btx-ap-mc101-9012',
      },
    });
    const passRes = await getExecutableTaskRegistration('AP-07')!.grade(passInput);
    assert.equal(passRes.outcome, 'passed_independently', JSON.stringify(passRes.checks));

    // Negative: wrong check reference
    const failInput = makeGradingInput('AP-07', undefined, {
      structuredResponse: {
        paidBillRef: 'MC-101',
        paidDate: '11/12/2026',
        checkReference: '9999',
        bankTransactionId: 'btx-ap-mc101-9012',
      },
    });
    const failRes = await getExecutableTaskRegistration('AP-07')!.grade(failInput);
    assert.equal(failRes.outcome, 'retry');
  }

  // AP-08: Identify outstanding approvals for Sample vendor (MC-102 $75 overdue + MC-325 $240 current = $315; exclude Paid MC-101 & Buildium BLD-900)
  {
    const passInput = makeGradingInput('AP-08', undefined, {
      structuredResponse: {
        openRelevantBills: ['MC-102', 'MC-325'],
        overdueAmount: '75',
        currentAmount: '240',
        totalOpenRelevant: '315',
      },
    });
    const passRes = await getExecutableTaskRegistration('AP-08')!.grade(passInput);
    assert.equal(passRes.outcome, 'passed_independently', JSON.stringify(passRes.checks));

    // Negative: included unrelated vendor BLD-900
    const failInput = makeGradingInput('AP-08', undefined, {
      structuredResponse: {
        openRelevantBills: ['MC-102', 'MC-325', 'BLD-900'],
        overdueAmount: '75',
        currentAmount: '340',
        totalOpenRelevant: '415',
      },
    });
    const failRes = await getExecutableTaskRegistration('AP-08')!.grade(failInput);
    assert.equal(failRes.outcome, 'retry');
  }
});

test('Phase 8B — Store multi-attempt switching, AP-04 proposal capture, and Live isolation', async () => {
  clearMemoryArtifactCache();
  await useTaskModeStore.getState().clearAllTaskModeData();
  useAppStore.getState().switchEnvironment('live');
  const liveLeaseCounts = useAppStore
    .getState()
    .leases.map((l) => `${l.id}:${l.ledgerEntries.length}`);
  const liveBillIds = useAppStore.getState().vendorBills.map((b) => b.id);

  // Start simultaneous attempts across two different families (INC-01 & AP-04)
  const incAttemptRes = await useTaskModeStore.getState().startNewAttempt('INC-01');
  assert.equal(incAttemptRes.ok, true);
  const incAttempt = incAttemptRes.attempt!;

  const apAttemptRes = await useTaskModeStore.getState().startNewAttempt('AP-04');
  assert.equal(apAttemptRes.ok, true);
  const apAttempt = apAttemptRes.attempt!;

  assert.notEqual(incAttempt.namespace, apAttempt.namespace);
  assert.equal(useAppStore.getState().activeEnvironmentId, apAttempt.namespace);

  // Capture AP-04 payment proposal via store action without creating any bank transaction
  const cc201 = useAppStore.getState().vendorBills.find((b) => b.referenceNumber === 'CC-201')!;
  const propRes = useTaskModeStore.getState().capturePaymentProposalEvidence({
    bankAccountId: 'acct-trust',
    bankAccountName: 'Trust account',
    consolidateByVendor: true,
    totalAmount: 90,
    items: [
      {
        billId: cc201.id,
        referenceNumber: 'CC-201',
        vendorId: cc201.vendorId,
        vendorName: 'Sample vendor',
        bankAccountId: 'acct-trust',
        payDate: '11/30/2026',
        amount: 90,
        memo: 'Approval proposal CC-201',
      },
    ],
  });
  assert.equal(propRes.ok, true);
  assert.equal(useAppStore.getState().bankTransactions.length, 0);

  // Submit AP-04 -> passes independently
  const apSub = await useTaskModeStore.getState().submitAttempt({
    attemptId: apAttempt.id,
    replyText: '',
    selectedArtifactIds: [],
    structuredResponse: { approvalDecision: 'prepared_awaiting_pam_approval' },
  });
  assert.equal(apSub.ok, true);
  assert.equal(apSub.submission?.outcome, 'passed_independently');

  // Switch back to INC-01 attempt and verify clean isolated state
  const resumeRes = useTaskModeStore.getState().resumeAttempt(incAttempt.id);
  assert.equal(resumeRes.ok, true);
  assert.equal(useAppStore.getState().activeEnvironmentId, incAttempt.namespace);
  assert.equal(
    useAppStore.getState().leases.find((l) => l.id === 'lease-training-05')?.ledgerEntries.length,
    0
  );

  // Exit to Live Mode and verify Live Mode data is 100% untouched
  useTaskModeStore.getState().exitToLiveMode();
  assert.equal(useAppStore.getState().activeEnvironmentId, 'live');
  assert.deepEqual(
    useAppStore.getState().leases.map((l) => `${l.id}:${l.ledgerEntries.length}`),
    liveLeaseCounts
  );
  assert.deepEqual(
    useAppStore.getState().vendorBills.map((b) => b.id),
    liveBillIds
  );

  await useTaskModeStore.getState().clearAllTaskModeData();
});
