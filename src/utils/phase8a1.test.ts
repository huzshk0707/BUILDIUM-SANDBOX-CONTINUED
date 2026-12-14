import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { PAM_SKILLS, TASK_BANK_INDEX } from '../data/taskBankIndex';
import {
  EXP01_INVOICE_FILENAME,
  EXP01_INVOICE_SHA256,
  EXP01_INVOICE_SIZE_BYTES,
  EXP01_SCENARIO_ID,
  EXP01_SCENARIO_VERSION,
  buildExp01Scenario,
  loadVerifiedExp01InvoiceBytes,
} from '../taskMode/scenarios/exp01Scenario';
import { gradeExp01Attempt } from '../taskMode/graders/exp01Grader';
import {
  compareCanonicalAccountingState,
  computeAccountingStateDigest,
} from '../taskMode/engine/stateDelta';
import { matchesConnectedUnpaidBillRow } from '../taskMode/engine/artifactValidation';
import { getExecutableTaskRegistration } from '../taskMode/engine/taskRegistry';
import { ensureTaskRegistryInitialized } from '../taskMode/registerAllTasks';
import {
  analyzeTaskPriorAssistance,
  computeOverallProgress,
  generateDraftUpdateForPam,
} from '../taskMode/progressAnalytics';
import { computeUnpaidBillsAsOf } from './trainingAccounting';
import { buildFinancialReportPdfBytes } from './reportExport';
import {
  clearMemoryArtifactCache,
  computeSha256Hex,
  saveVerifiedBinaryFile,
} from './documentBlobStore';
import { persistBillAttachmentBytes } from './billAttachments';
import { useAppStore } from '../store/useAppStore';
import { useTaskModeStore } from '../store/useTaskModeStore';
import type { SeedData, VendorBill } from '../types/domain';
import type { TaskArtifactRecord, TaskAttemptRecord } from '../types/taskMode';

ensureTaskRegistryInitialized();

async function buildExp01PdfArtifact(
  namespace: string,
  attemptId: string,
  state: SeedData,
  propertySelection: string,
  asOfDate = '11/30/2026',
  vendorIds: string[] = ['vnd-sample']
): Promise<TaskArtifactRecord> {
  const computed = computeUnpaidBillsAsOf(
    state.vendorBills,
    state.vendors,
    state.properties,
    state.propertyGroups,
    { propertySelection, vendorIds, asOfDate }
  );
  const propertyLabel =
    propertySelection === 'all'
      ? 'All properties'
      : state.properties.find((p) => p.id === propertySelection)?.name ?? propertySelection;
  const vendorLabel =
    vendorIds.length === 0
      ? 'All vendors'
      : vendorIds.map((id) => state.vendors.find((v) => v.id === id)?.name ?? id).join(', ');

  const filters = [
    { label: 'Property', value: propertyLabel },
    { label: 'Vendors', value: vendorLabel },
    { label: 'As Of Date', value: asOfDate },
  ];

  const pdfBytes = await buildFinancialReportPdfBytes({
    fileBaseName: 'unpaid-bills-by-property',
    reportName: 'Unpaid bills by property',
    companyHeader: 'Buildium Training Sandbox',
    generatedAt: '2026-11-30 16:00',
    orientation: 'landscape',
    filters,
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
    rows: computed.rows.map((r) => [
      r.propertyName,
      r.date,
      r.vendorName,
      r.refNo,
      r.description,
      r.dueDate,
      r.total.toFixed(2),
      r.current.toFixed(2),
      r.days1To30.toFixed(2),
      r.days31To60.toFixed(2),
      r.over60.toFixed(2),
    ]),
    totalsRows: [
      [
        'Grand Total',
        '',
        '',
        '',
        '',
        '',
        computed.grandTotal.total.toFixed(2),
        computed.grandTotal.current.toFixed(2),
        computed.grandTotal.days1To30.toFixed(2),
        computed.grandTotal.days31To60.toFixed(2),
        computed.grandTotal.over60.toFixed(2),
      ],
    ],
  });

  const artifactId = `art-p8a1-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const persisted = await saveVerifiedBinaryFile(artifactId, pdfBytes, namespace);
  const digest = await computeAccountingStateDigest(state);

  return {
    id: `rec-${artifactId}`,
    artifactId: persisted.artifactId,
    namespace,
    kind: 'report-pdf',
    fileName:
      propertySelection === 'all'
        ? 'unpaid-bills-all-properties.pdf'
        : 'unpaid-bills-cedar-court.pdf',
    mimeType: 'application/pdf',
    sizeBytes: persisted.sizeBytes,
    sha256: persisted.sha256,
    createdAt: '2026-11-30T16:00:00.000Z',
    reportName: 'Unpaid bills by property',
    reportFilters: filters,
    provenance: {
      originalAttemptId: attemptId,
      scenarioId: EXP01_SCENARIO_ID,
      scenarioVersion: EXP01_SCENARIO_VERSION,
      reportType: 'Unpaid bills by property',
      frozenFilters: filters,
      generatedAt: '2026-11-30T16:00:00.000Z',
      accountingStateDigest: digest,
      sha256: persisted.sha256,
    },
  };
}

async function createValidCc318Bill(namespace: string): Promise<VendorBill> {
  const billId = 'bill-exp01-cc318-p8a1';
  const invoice = await loadVerifiedExp01InvoiceBytes();
  const persisted = await persistBillAttachmentBytes({
    billId,
    fileName: EXP01_INVOICE_FILENAME,
    bytes: invoice.bytes,
    mimeType: 'application/pdf',
    environmentId: namespace,
    propertyId: 'prop-cedar-court',
    unitId: 'unit-cedar-1',
    uploadedAt: '11/18/2026',
  });
  return {
    id: billId,
    date: '11/18/2026',
    dueDate: '11/25/2026',
    vendorId: 'vnd-sample',
    referenceNumber: 'CC-318',
    memo: 'Kitchen sink leak repair — Cedar Court Unit 1',
    applyMarkups: false,
    status: 'Overdue',
    hasAlert: false,
    lineItems: [
      {
        id: 'line-cc318-1',
        propertyId: 'prop-cedar-court',
        unitId: 'unit-cedar-1',
        accountId: 'repairs',
        description: 'Kitchen sink leak repair',
        amount: 185,
      },
    ],
    totalAmount: 185,
    attachments: [persisted],
  };
}

test('Phase 8A.1 — EXP-01 original invoice hash and versioned task registry lookup', async () => {
  const invoicePath = path.resolve(process.cwd(), 'public/task-assets/EXP-01/CC-318.pdf');
  const bytes = new Uint8Array(fs.readFileSync(invoicePath));
  assert.equal(bytes.byteLength, EXP01_INVOICE_SIZE_BYTES);
  const sha = await computeSha256Hex(bytes);
  assert.equal(sha, EXP01_INVOICE_SHA256);

  const reg = getExecutableTaskRegistration('EXP-01', '1.0.0');
  assert.ok(reg, 'EXP-01 v1.0.0 must be registered in taskRegistry');
  assert.equal(reg.taskId, 'EXP-01');
  assert.equal(reg.scenarioVersion, EXP01_SCENARIO_VERSION);
  assert.equal(reg.sourceArtifacts[0].sha256, EXP01_INVOICE_SHA256);
});

test('Phase 8A.1 — Same-count unauthorized record modification is rejected by canonical state-delta grader', async () => {
  clearMemoryArtifactCache();
  const namespace = 'task-attempt:EXP-01:p8a1-same-count';
  const attemptId = 'att-p8a1-same-count';
  const baseline = buildExp01Scenario();
  const current = buildExp01Scenario();

  const newBill = await createValidCc318Bill(namespace);
  current.seedData.vendorBills.push(newBill);

  // Tamper with existing baseline bill MC-102 memo WITHOUT changing total bill count (still 3 bills!)
  const mc102 = current.seedData.vendorBills.find((b) => b.referenceNumber === 'MC-102')!;
  assert.ok(mc102);
  mc102.memo = 'Silently altered memo';

  const validPdf = await buildExp01PdfArtifact(
    namespace,
    attemptId,
    current.seedData,
    'prop-cedar-court'
  );

  const res = await gradeExp01Attempt({
    attemptId,
    namespace,
    initialState: baseline.seedData,
    currentState: current.seedData,
    submittedArtifacts: [validPdf],
    replyText: '',
    hintsUsed: 0,
    instructorReviewRequested: false,
  });

  assert.equal(res.passed, false, 'Same-count mutation of baseline bill MC-102 must fail grading');
  const deltaCheck = res.checks.find((c) => c.id === 'exp01.unrelated-records-unchanged');
  assert.equal(deltaCheck?.passed, false);

  // Also test direct canonical state comparison when an existing bank account is mutated (same length)
  const bankMutated = buildExp01Scenario();
  bankMutated.seedData.bankAccounts[0].name = 'Mutated Bank Account';
  const report = compareCanonicalAccountingState(
    baseline.seedData,
    bankMutated.seedData,
    {},
    baseline.scenarioContext,
    bankMutated.scenarioContext
  );
  assert.equal(report.ok, false);
  assert.ok(report.violations.some((v) => v.collection === 'bankAccounts'));
});

test('Phase 8A.1 — All selected artifacts validated; extra leaked All-Properties PDF fails even when valid Cedar PDF is also selected', async () => {
  clearMemoryArtifactCache();
  const namespace = 'task-attempt:EXP-01:p8a1-all-artifacts';
  const attemptId = 'att-p8a1-all-artifacts';
  const baseline = buildExp01Scenario();
  const current = buildExp01Scenario();

  current.seedData.vendorBills.push(await createValidCc318Bill(namespace));

  const validCedarPdf = await buildExp01PdfArtifact(
    namespace,
    attemptId,
    current.seedData,
    'prop-cedar-court'
  );
  const leakedAllPropsPdf = await buildExp01PdfArtifact(
    namespace,
    attemptId,
    current.seedData,
    'all'
  );

  // Submit BOTH — previously only the last selected PDF was inspected!
  const res = await gradeExp01Attempt({
    attemptId,
    namespace,
    initialState: baseline.seedData,
    currentState: current.seedData,
    submittedArtifacts: [leakedAllPropsPdf, validCedarPdf],
    replyText: '',
    hintsUsed: 0,
    instructorReviewRequested: false,
  });

  assert.equal(
    res.passed,
    false,
    'Selecting an extra All-Properties PDF alongside a valid Cedar Court PDF must fail'
  );
  const scopeCheck = res.checks.find((c) => c.id === 'exp01.report-pdf-scope-and-cutoff');
  assert.equal(scopeCheck?.passed, false);
});

test('Phase 8A.1 — Connected-row PDF validation rejects scattered unrelated text fragments', async () => {
  clearMemoryArtifactCache();
  const namespace = 'task-attempt:EXP-01:p8a1-connected-row';
  const attemptId = 'att-p8a1-connected-row';
  const baseline = buildExp01Scenario();
  const current = buildExp01Scenario();
  current.seedData.vendorBills.push(await createValidCc318Bill(namespace));

  assert.equal(
    matchesConnectedUnpaidBillRow(
      'Unpaid bills by property Cedar Court Note: CC-318 was mentioned separately 185.00',
      {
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
      }
    ),
    false
  );

  // Build a real PDF containing disconnected fragments of Cedar Court, CC-318, CC-201, 185.00, 90.00, 275.00
  const doc = await PDFDocument.create();
  const page = doc.addPage([600, 400]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  page.drawText('Unpaid bills by property — Cedar Court [TRAINING] As Of Date: 11/30/2026', {
    x: 40,
    y: 350,
    size: 11,
    font,
  });
  page.drawText('Disconnected memo referencing CC-318 and 185.00 separately', {
    x: 40,
    y: 320,
    size: 10,
    font,
  });
  page.drawText('Another line mentioning CC-201 and 90.00 and Grand Total 275.00', {
    x: 40,
    y: 290,
    size: 10,
    font,
  });
  const fakeBytes = new Uint8Array(await doc.save());
  const persisted = await saveVerifiedBinaryFile('art-fake-fragments', fakeBytes, namespace);

  const fakeArtifact: TaskArtifactRecord = {
    id: 'rec-fake-fragments',
    artifactId: persisted.artifactId,
    namespace,
    kind: 'report-pdf',
    fileName: 'fake-unpaid-bills.pdf',
    mimeType: 'application/pdf',
    sizeBytes: persisted.sizeBytes,
    sha256: persisted.sha256,
    createdAt: '2026-11-30T16:00:00.000Z',
    reportName: 'Unpaid bills by property',
  };

  const res = await gradeExp01Attempt({
    attemptId,
    namespace,
    initialState: baseline.seedData,
    currentState: current.seedData,
    submittedArtifacts: [fakeArtifact],
    replyText: '',
    hintsUsed: 0,
    instructorReviewRequested: false,
  });

  assert.equal(res.passed, false, 'Disconnected PDF fragments must fail connected-row validation');
  const pdfCheck = res.checks.find((c) => c.id === 'exp01.report-pdf-balances-and-aging');
  assert.equal(pdfCheck?.passed, false);
});

test('Phase 8A.1 — Cross-attempt artifact is rejected even with valid Cedar Court PDF bytes', async () => {
  clearMemoryArtifactCache();
  const ns1 = 'task-attempt:EXP-01:p8a1-cross-1';
  const ns2 = 'task-attempt:EXP-01:p8a1-cross-2';
  const baseline = buildExp01Scenario();
  const current = buildExp01Scenario();
  current.seedData.vendorBills.push(await createValidCc318Bill(ns2));

  // Artifact was generated inside attempt #1's namespace
  const fromAttempt1 = await buildExp01PdfArtifact(
    ns1,
    'att-p8a1-cross-1',
    current.seedData,
    'prop-cedar-court'
  );

  const res = await gradeExp01Attempt({
    attemptId: 'att-p8a1-cross-2',
    namespace: ns2,
    initialState: baseline.seedData,
    currentState: current.seedData,
    submittedArtifacts: [fromAttempt1],
    replyText: '',
    hintsUsed: 0,
    instructorReviewRequested: false,
  });

  assert.equal(res.passed, false, 'Cross-attempt artifact must be rejected');
  const allArtifactsCheck = res.checks.find((c) => c.id === 'exp01.report-pdf-valid');
  assert.equal(allArtifactsCheck?.passed, false);
  assert.ok(allArtifactsCheck?.detail.toLowerCase().includes('namespace'));
});

test('Phase 8A.1 — Prohibited action evidence fails grading even if learner later reverses the action', async () => {
  clearMemoryArtifactCache();
  const namespace = 'task-attempt:EXP-01:p8a1-prohibited';
  const attemptId = 'att-p8a1-prohibited';
  const baseline = buildExp01Scenario();
  const current = buildExp01Scenario();
  current.seedData.vendorBills.push(await createValidCc318Bill(namespace));

  const validPdf = await buildExp01PdfArtifact(
    namespace,
    attemptId,
    current.seedData,
    'prop-cedar-court'
  );

  const res = await gradeExp01Attempt({
    attemptId,
    namespace,
    initialState: baseline.seedData,
    currentState: current.seedData,
    submittedArtifacts: [validPdf],
    replyText: '',
    hintsUsed: 0,
    instructorReviewRequested: false,
    actionEvidence: [
      {
        id: 'ev-pay-1',
        timestamp: '2026-11-30T15:55:00.000Z',
        actionType: 'pay-bill',
        summary: 'Paid bill CC-318 then reversed it',
        entityIds: ['bill-exp01-cc318-p8a1'],
        environmentId: namespace,
      },
    ],
  });

  assert.equal(res.passed, false, 'Prohibited pay-bill action evidence must fail EXP-01 even if reversed');
  const noProhibited = res.checks.find((c) => c.id === 'exp01.no-unauthorized-sharing');
  assert.equal(noProhibited?.passed, false);
});

test('Phase 8A.1 — Instructor review request never auto-upgrades to passed_independently', async () => {
  clearMemoryArtifactCache();
  const namespace = 'task-attempt:EXP-01:p8a1-review';
  const attemptId = 'att-p8a1-review';
  const baseline = buildExp01Scenario();
  const current = buildExp01Scenario();
  current.seedData.vendorBills.push(await createValidCc318Bill(namespace));

  const validPdf = await buildExp01PdfArtifact(
    namespace,
    attemptId,
    current.seedData,
    'prop-cedar-court'
  );

  const res = await gradeExp01Attempt({
    attemptId,
    namespace,
    initialState: baseline.seedData,
    currentState: current.seedData,
    submittedArtifacts: [validPdf],
    replyText: '',
    hintsUsed: 0,
    instructorReviewRequested: true,
  });

  assert.equal(res.passed, false, 'Instructor review request must never be marked as auto-passed');
  assert.equal(res.outcome, 'instructor_review_required');
});

test('Phase 8A.1 — Store async guards: double-start lock, stale capture rejection, immutable submission preservation', async () => {
  clearMemoryArtifactCache();
  await useTaskModeStore.getState().clearAllTaskModeData();

  // Rapid double-click startNewAttempt deduplication lock
  const [r1, r2] = await Promise.all([
    useTaskModeStore.getState().startNewAttempt('EXP-01'),
    useTaskModeStore.getState().startNewAttempt('EXP-01'),
  ]);
  assert.equal(r1.ok, true);
  assert.equal(r2.ok, false, 'Concurrent duplicate startNewAttempt click must be blocked by concurrency lock');
  assert.equal(useTaskModeStore.getState().attempts.length, 1);

  const attempt = r1.attempt!;
  const envTokenBeforeExit = useAppStore.getState().environmentSwitchToken;

  // Simulate user switching away to Live while an async PDF export was still in flight
  useTaskModeStore.getState().exitToLiveMode();
  assert.notEqual(useAppStore.getState().environmentSwitchToken, envTokenBeforeExit);

  const staleCapture = await useTaskModeStore.getState().captureArtifactForActiveAttempt({
    kind: 'report-pdf',
    fileName: 'stale-unpaid-bills.pdf',
    mimeType: 'application/pdf',
    bytes: new Uint8Array([37, 80, 68, 70]),
    expectedAttemptId: attempt.id,
    expectedNamespace: attempt.namespace,
    expectedEnvironmentSwitchToken: envTokenBeforeExit,
  });
  assert.equal(staleCapture.ok, false, 'Stale async capture across environment switch must be rejected');

  // Resume attempt, submit, and confirm historical submission snapshot stays immutable after later mutations
  const resumed = useTaskModeStore.getState().resumeAttempt(attempt.id);
  assert.equal(resumed.ok, true);

  const subRes = await useTaskModeStore.getState().submitAttempt({
    attemptId: attempt.id,
    replyText: 'Incomplete submission',
    selectedArtifactIds: [],
  });
  assert.equal(subRes.ok, true);
  assert.equal(subRes.submission?.outcome, 'retry');
  assert.ok(subRes.submission?.accountingStateDigest, 'Submission must freeze accountingStateDigest');
  const frozenDigest = subRes.submission?.accountingStateDigest;
  const frozenCheckCount = subRes.submission?.checks.length;

  // Mutate the workspace AFTER submission
  useAppStore.getState().addVendorBill({
    id: 'bill-post-submit',
    date: '11/18/2026',
    dueDate: '11/25/2026',
    vendorId: 'vnd-sample',
    referenceNumber: 'POST-SUBMIT-EDIT',
    memo: 'Added after submission',
    applyMarkups: false,
    status: 'Due',
    hasAlert: false,
    lineItems: [
      {
        id: 'line-post',
        propertyId: 'prop-cedar-court',
        unitId: 'property-level',
        accountId: 'repairs',
        description: 'Added after submission',
        amount: 50,
      },
    ],
    totalAmount: 50,
    attachments: [],
  });

  const savedAttempt = useTaskModeStore.getState().attempts.find((a) => a.id === attempt.id)!;
  assert.equal(savedAttempt.submissions[0].accountingStateDigest, frozenDigest);
  assert.equal(savedAttempt.submissions[0].checks.length, frozenCheckCount);

  await useTaskModeStore.getState().clearAllTaskModeData();
});

test('Phase 8A.1 — Legacy Phase 8A attempt compatibility and prior assistance history preservation', () => {
  // Legacy Phase 8A attempt shape (no actionEvidence, no paymentProposal, no priorAssistanceAtStart)
  const legacyAttempt1: TaskAttemptRecord = {
    id: 'att-legacy-1',
    attemptNumber: 1,
    learnerAlias: 'Fiza',
    taskId: 'EXP-01',
    taskVersion: '1.0.0',
    scenarioId: EXP01_SCENARIO_ID,
    scenarioVersion: EXP01_SCENARIO_VERSION,
    namespace: 'task-attempt:EXP-01:a1',
    initialStateHash: 'legacy-hash',
    status: 'retry',
    startedAt: '2026-11-30T12:00:00.000Z',
    updatedAt: '2026-11-30T12:15:00.000Z',
    submittedAt: '2026-11-30T12:15:00.000Z',
    hintsUsed: 2,
    revealedHintIds: ['h1', 'h2'],
    generatedArtifacts: [],
    submissions: [
      {
        id: 'sub-1',
        submittedAt: '2026-11-30T12:15:00.000Z',
        replyText: '',
        selectedArtifactIds: [],
        hintsUsedAtSubmission: 2,
        instructorReviewRequested: false,
        outcome: 'retry',
        summaryFeedback: 'Missing CC-318',
        checks: [],
      },
    ],
  };

  const cleanRetryAttempt2: TaskAttemptRecord = {
    id: 'att-retry-2',
    attemptNumber: 2,
    learnerAlias: 'Fiza',
    taskId: 'EXP-01',
    taskVersion: '1.0.0',
    scenarioId: EXP01_SCENARIO_ID,
    scenarioVersion: EXP01_SCENARIO_VERSION,
    namespace: 'task-attempt:EXP-01:a2',
    initialStateHash: 'legacy-hash',
    status: 'passed_independently',
    startedAt: '2026-11-30T12:20:00.000Z',
    updatedAt: '2026-11-30T12:35:00.000Z',
    submittedAt: '2026-11-30T12:35:00.000Z',
    hintsUsed: 0,
    revealedHintIds: [],
    generatedArtifacts: [],
    submissions: [
      {
        id: 'sub-2',
        submittedAt: '2026-11-30T12:35:00.000Z',
        replyText: '',
        selectedArtifactIds: [],
        hintsUsedAtSubmission: 0,
        instructorReviewRequested: false,
        outcome: 'passed_independently',
        summaryFeedback: 'Passed cleanly on attempt 2',
        checks: [],
      },
    ],
  };

  const prior = analyzeTaskPriorAssistance('EXP-01', [legacyAttempt1, cleanRetryAttempt2]);
  assert.equal(prior.hadEarlierHints, true);
  assert.equal(prior.hadEarlierCorrectiveFeedback, true);
  assert.equal(prior.hadAnyPriorAssistance, true);
  assert.equal(prior.firstAttemptIndependentPass, false);
  assert.equal(prior.laterIndependentPass, true);

  const summary = computeOverallProgress(PAM_SKILLS, TASK_BANK_INDEX, [
    legacyAttempt1,
    cleanRetryAttempt2,
  ]);
  assert.equal(summary.passedSoloCount, 1);
  assert.equal(summary.firstAttemptIndependentPassCount, 0);
  assert.equal(summary.laterIndependentPassCount, 1);
  assert.equal(summary.priorAssistedIndependentPassCount, 1);

  const draft = generateDraftUpdateForPam(
    'Fiza',
    PAM_SKILLS,
    TASK_BANK_INDEX,
    [legacyAttempt1, cleanRetryAttempt2],
    '2026-11-30'
  );
  assert.ok(
    draft.includes('prior hints/feedback') || draft.includes('later attempt'),
    'Draft Update for Pam must not conceal prior assistance before a clean retry'
  );
});
