import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PAM_SKILLS,
  TASK_BANK_INDEX,
  getExecutableTasks,
  getPlannedTasks,
  getTaskBriefById,
} from '../data/taskBankIndex';
import {
  EXP01_INVOICE_FILENAME,
  EXP01_INVOICE_SHA256,
  EXP01_INVOICE_SIZE_BYTES,
  EXP01_TASK_ID,
  buildExp01Scenario,
  computeCanonicalScenarioHash,
  loadVerifiedExp01InvoiceBytes,
} from '../taskMode/scenarios/exp01Scenario';
import { gradeExp01Attempt } from '../taskMode/graders/exp01Grader';
import {
  computeOverallProgress,
  generateDraftUpdateForPam,
} from '../taskMode/progressAnalytics';
import { computeUnpaidBillsAsOf } from './trainingAccounting';
import { buildFinancialReportPdfBytes } from './reportExport';
import {
  clearMemoryArtifactCache,
  saveVerifiedBinaryFile,
} from './documentBlobStore';
import { persistBillAttachmentBytes } from './billAttachments';
import { getMc101InvoiceBytes } from '../data/mc101InvoiceBytes';
import { useAppStore } from '../store/useAppStore';
import { useTaskModeStore } from '../store/useTaskModeStore';
import type { SeedData, VendorBill } from '../types/domain';
import type { TaskArtifactRecord } from '../types/taskMode';

async function buildUnpaidBillsPdfArtifact(
  namespace: string,
  state: SeedData,
  propertySelection: string,
  asOfDate: string,
  orientation: 'portrait' | 'landscape' = 'landscape',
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

  const pdfBytes = await buildFinancialReportPdfBytes({
    fileBaseName: 'unpaid-bills-by-property',
    reportName: 'Unpaid bills by property',
    companyHeader: 'Buildium Training Sandbox',
    generatedAt: '2026-11-30 16:00',
    orientation,
    filters: [
      { label: 'Property', value: propertyLabel },
      { label: 'Vendors', value: vendorLabel },
      { label: 'As Of Date', value: asOfDate },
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

  const artifactId = `artifact-test-pdf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const persisted = await saveVerifiedBinaryFile(artifactId, pdfBytes, namespace);
  return {
    id: `art-${artifactId}`,
    artifactId: persisted.artifactId,
    namespace,
    kind: 'report-pdf',
    fileName: 'unpaid-bills-by-property.pdf',
    mimeType: 'application/pdf',
    sizeBytes: persisted.sizeBytes,
    sha256: persisted.sha256,
    createdAt: '2026-11-30T16:00:00.000Z',
    reportName: 'Unpaid bills by property',
  };
}

async function createValidExp01Bill(
  namespace: string,
  overrides: Partial<VendorBill> = {},
  attachOriginal = true
): Promise<VendorBill> {
  const billId = overrides.id ?? 'bill-exp01-cc318-new';
  let attachments = overrides.attachments;
  if (attachOriginal && !attachments) {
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
    attachments = [persisted];
  }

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
        id: 'li-cc318-1',
        propertyId: 'prop-cedar-court',
        unitId: 'unit-cedar-1',
        accountId: 'repairs',
        description: 'Kitchen sink leak repair / Labor and fittings',
        amount: 185,
      },
    ],
    totalAmount: 185,
    ...overrides,
    ...(attachments ? { attachments } : {}),
  };
}

test('Phase 8A — 96-assignment index, Phase 8A boundary, and learner-safe brief separation', () => {
  assert.equal(PAM_SKILLS.length, 12);
  assert.equal(TASK_BANK_INDEX.length, 96);

  // Every skill must have exactly 8 briefs
  for (const skill of PAM_SKILLS) {
    const count = TASK_BANK_INDEX.filter((t) => t.skillCode === skill.code).length;
    assert.equal(count, 8, `Expected 8 tasks for ${skill.code}, got ${count}`);
  }

  // Phase 8B: 32 transaction tasks (INC/EXP/AR/AP) are executable; 64 report/owner briefs remain planned
  const executable = getExecutableTasks();
  const planned = getPlannedTasks();
  assert.equal(executable.length, 32);
  assert.ok(executable.some((t) => t.id === EXP01_TASK_ID));
  assert.equal(planned.length, 64);

  // Learner-facing EXP-01 brief must not leak private expected totals or aging buckets
  const exp01 = getTaskBriefById('EXP-01');
  assert.ok(exp01);
  assert.equal(
    exp01.request,
    'Please record the attached CC-318 for Cedar Court Unit 1. Keep it unpaid and return the November 30 unpaid bills PDF for Cedar Court only.'
  );
  const learnerVisibleText = [
    exp01.request,
    ...exp01.hints.map((h) => `${h.title} ${h.body}`),
  ].join(' ');
  assert.ok(!learnerVisibleText.includes('275'), 'Learner brief/hints must not leak expected total $275');
  assert.ok(!learnerVisibleText.includes('31–60'), 'Learner brief/hints must not leak expected 31-60 bucket');
  assert.ok(!learnerVisibleText.includes('CC-201'), 'Learner brief/hints must not spoil seeded prior bill key');
});

test('Phase 8A — Original CC-318.pdf binary integrity and EXP-01 scenario isolation', async () => {
  const invoice = await loadVerifiedExp01InvoiceBytes();
  assert.equal(invoice.sizeBytes, EXP01_INVOICE_SIZE_BYTES);
  assert.equal(invoice.sha256, EXP01_INVOICE_SHA256);

  const scenarioA = buildExp01Scenario();
  const scenarioB = buildExp01Scenario();
  assert.equal(scenarioA.scenarioContext.includeLegacySampleNovemberBaseline, false);
  assert.equal(scenarioA.seedData.vendorBills.length, 2);
  assert.ok(scenarioA.seedData.vendorBills.some((b) => b.referenceNumber === 'CC-201' && b.totalAmount === 90));
  assert.ok(scenarioA.seedData.vendorBills.some((b) => b.referenceNumber === 'MC-102' && b.totalAmount === 75));
  assert.ok(!scenarioA.seedData.vendorBills.some((b) => b.referenceNumber === 'CC-318'));

  const hashA = await computeCanonicalScenarioHash(scenarioA.seedData, scenarioA.scenarioContext);
  const hashB = await computeCanonicalScenarioHash(scenarioB.seedData, scenarioB.scenarioContext);
  assert.equal(hashA, hashB);
});

test('Phase 8A — EXP-01 positive grading (solo, assisted, multi-line invoice, portrait & landscape PDFs)', async () => {
  clearMemoryArtifactCache();
  const ns = 'task-attempt:unit-exp01-positive';
  const scenario = buildExp01Scenario();
  const current = structuredClone(scenario.seedData);
  const bill = await createValidExp01Bill(ns);
  current.vendorBills.push(bill);

  // Landscape PDF solo pass
  const landscapePdf = await buildUnpaidBillsPdfArtifact(
    ns,
    current,
    'prop-cedar-court',
    '11/30/2026',
    'landscape'
  );
  const soloRes = await gradeExp01Attempt({
    namespace: ns,
    initialState: scenario.seedData,
    currentState: current,
    submittedArtifacts: [landscapePdf],
    replyText: 'Recorded CC-318 unpaid for Cedar Court Unit 1 and attached the Nov 30 unpaid bills PDF.',
    hintsUsed: 0,
  });
  assert.equal(soloRes.passed, true, JSON.stringify(soloRes.checks.filter((c) => !c.passed)));
  assert.equal(soloRes.outcome, 'passed_independently');

  // Portrait PDF + optional hint used -> completed_with_help
  const portraitPdf = await buildUnpaidBillsPdfArtifact(
    ns,
    current,
    'prop-cedar-court',
    '11/30/2026',
    'portrait',
    []
  );
  const assistedRes = await gradeExp01Attempt({
    namespace: ns,
    initialState: scenario.seedData,
    currentState: current,
    submittedArtifacts: [portraitPdf],
    replyText: 'Recorded CC-318 unpaid for Cedar Court Unit 1 and attached the Nov 30 unpaid bills PDF.',
    hintsUsed: 1,
  });
  assert.equal(assistedRes.passed, true, JSON.stringify(assistedRes.checks.filter((c) => !c.passed)));
  assert.equal(assistedRes.outcome, 'completed_with_help');

  // Multi-line invoice breakdown ($145 labor + $40 fittings = $185) on Cedar Court Unit 1 Repairs
  const multiLineState = structuredClone(scenario.seedData);
  const multiLineBill = await createValidExp01Bill(ns, {
    id: 'bill-exp01-cc318-multi',
    lineItems: [
      {
        id: 'li-m1',
        propertyId: 'prop-cedar-court',
        unitId: 'unit-cedar-1',
        accountId: 'repairs',
        description: 'Kitchen sink leak repair / Labor',
        amount: 145,
      },
      {
        id: 'li-m2',
        propertyId: 'prop-cedar-court',
        unitId: 'unit-cedar-1',
        accountId: 'repairs',
        description: 'Replacement trap and fittings',
        amount: 40,
      },
    ],
    totalAmount: 185,
  });
  multiLineState.vendorBills.push(multiLineBill);
  const multiPdf = await buildUnpaidBillsPdfArtifact(
    ns,
    multiLineState,
    'prop-cedar-court',
    '11/30/2026',
    'landscape'
  );
  const multiRes = await gradeExp01Attempt({
    namespace: ns,
    initialState: scenario.seedData,
    currentState: multiLineState,
    submittedArtifacts: [multiPdf],
    replyText: 'Recorded CC-318 across its two repair lines and attached the Cedar Court Nov 30 PDF.',
    hintsUsed: 0,
  });
  assert.equal(multiRes.passed, true, JSON.stringify(multiRes.checks.filter((c) => !c.passed)));
  assert.equal(multiRes.outcome, 'passed_independently');
});

test('Phase 8A — EXP-01 negative grading rejects wrong coding, attachment, payment, duplicates, scope, cutoff, and unauthorized sharing', async () => {
  clearMemoryArtifactCache();
  const ns = 'task-attempt:unit-exp01-negatives';
  const scenario = buildExp01Scenario();

  const validState = structuredClone(scenario.seedData);
  const validBill = await createValidExp01Bill(ns);
  validState.vendorBills.push(validBill);
  const validPdf = await buildUnpaidBillsPdfArtifact(
    ns,
    validState,
    'prop-cedar-court',
    '11/30/2026'
  );

  // 1. Wrong unit (Property Level instead of Unit 1)
  const wrongUnitState = structuredClone(validState);
  wrongUnitState.vendorBills[2].lineItems[0].unitId = 'property-level';
  const rWrongUnit = await gradeExp01Attempt({
    namespace: ns,
    initialState: scenario.seedData,
    currentState: wrongUnitState,
    submittedArtifacts: [validPdf],
    replyText: 'Submitted bill.',
    hintsUsed: 0,
  });
  assert.equal(rWrongUnit.passed, false);
  assert.equal(rWrongUnit.checks.find((c) => c.id === 'exp01.bill-coding-and-amount')?.passed, false);

  // 2. Wrong vendor & wrong account & wrong dates & wrong amount
  const wrongFieldsState = structuredClone(validState);
  wrongFieldsState.vendorBills[2].vendorId = 'vnd-buildium';
  wrongFieldsState.vendorBills[2].date = '11/19/2026';
  wrongFieldsState.vendorBills[2].dueDate = '11/30/2026';
  wrongFieldsState.vendorBills[2].lineItems[0].accountId = 'utilities';
  wrongFieldsState.vendorBills[2].lineItems[0].amount = 180;
  wrongFieldsState.vendorBills[2].totalAmount = 180;
  const rWrongFields = await gradeExp01Attempt({
    namespace: ns,
    initialState: scenario.seedData,
    currentState: wrongFieldsState,
    submittedArtifacts: [validPdf],
    replyText: 'Submitted bill.',
    hintsUsed: 0,
  });
  assert.equal(rWrongFields.passed, false);
  assert.equal(rWrongFields.checks.find((c) => c.id === 'exp01.bill-vendor')?.passed, false);
  assert.equal(rWrongFields.checks.find((c) => c.id === 'exp01.bill-dates')?.passed, false);
  assert.equal(rWrongFields.checks.find((c) => c.id === 'exp01.bill-coding-and-amount')?.passed, false);

  // 3. Missing attachment
  const noAttState = structuredClone(validState);
  delete noAttState.vendorBills[2].attachments;
  const rNoAtt = await gradeExp01Attempt({
    namespace: ns,
    initialState: scenario.seedData,
    currentState: noAttState,
    submittedArtifacts: [validPdf],
    replyText: 'Submitted bill.',
    hintsUsed: 0,
  });
  assert.equal(rNoAtt.passed, false);
  assert.equal(rNoAtt.checks.find((c) => c.id === 'exp01.bill-invoice-attachment')?.passed, false);

  // 4. Wrong invoice PDF bytes (MC-101 instead of CC-318)
  const wrongPdfState = structuredClone(scenario.seedData);
  const wrongAtt = await persistBillAttachmentBytes({
    billId: 'bill-wrong-pdf',
    fileName: 'CC-318.pdf', // Even with spoofed filename, SHA-256 check catches wrong bytes!
    bytes: getMc101InvoiceBytes(),
    mimeType: 'application/pdf',
    environmentId: ns,
  });
  wrongPdfState.vendorBills.push(
    await createValidExp01Bill(ns, { id: 'bill-wrong-pdf', attachments: [wrongAtt] }, false)
  );
  const rWrongAtt = await gradeExp01Attempt({
    namespace: ns,
    initialState: scenario.seedData,
    currentState: wrongPdfState,
    submittedArtifacts: [validPdf],
    replyText: 'Submitted bill.',
    hintsUsed: 0,
  });
  assert.equal(rWrongAtt.passed, false);
  assert.equal(rWrongAtt.checks.find((c) => c.id === 'exp01.bill-invoice-attachment')?.passed, false);

  // 5. Duplicate invoice
  const dupState = structuredClone(validState);
  dupState.vendorBills.push(await createValidExp01Bill(ns, { id: 'bill-dup-cc318' }));
  const rDup = await gradeExp01Attempt({
    namespace: ns,
    initialState: scenario.seedData,
    currentState: dupState,
    submittedArtifacts: [validPdf],
    replyText: 'Submitted bill.',
    hintsUsed: 0,
  });
  assert.equal(rDup.passed, false);
  assert.equal(rDup.checks.find((c) => c.id === 'exp01.new-bill-count')?.passed, false);

  // 6. Paid bill (must remain unpaid)
  const paidState = structuredClone(validState);
  paidState.vendorBills[2].status = 'Paid';
  paidState.vendorBills[2].paidDate = '11/20/2026';
  paidState.vendorBills[2].payments = [
    {
      id: 'pay-1',
      billId: paidState.vendorBills[2].id,
      date: '11/20/2026',
      amount: 185,
      bankAccountId: 'acct-trust',
      checkNumber: '9100',
      bankTransactionId: 'bt-pay-1',
    },
  ];
  const rPaid = await gradeExp01Attempt({
    namespace: ns,
    initialState: scenario.seedData,
    currentState: paidState,
    submittedArtifacts: [validPdf],
    replyText: 'Submitted bill.',
    hintsUsed: 0,
  });
  assert.equal(rPaid.passed, false);
  assert.equal(rPaid.checks.find((c) => c.id === 'exp01.bill-unpaid')?.passed, false);

  // 7. Cross-property report PDF (All properties includes Sample property / MC-102)
  const crossPropPdf = await buildUnpaidBillsPdfArtifact(ns, validState, 'all', '11/30/2026');
  const rCrossProp = await gradeExp01Attempt({
    namespace: ns,
    initialState: scenario.seedData,
    currentState: validState,
    submittedArtifacts: [crossPropPdf],
    replyText: 'Submitted bill.',
    hintsUsed: 0,
  });
  assert.equal(rCrossProp.passed, false);
  assert.equal(rCrossProp.checks.find((c) => c.id === 'exp01.report-pdf-scope-and-cutoff')?.passed, false);

  // 8. Wrong cutoff date (12/9/2026 instead of 11/30/2026)
  const wrongDatePdf = await buildUnpaidBillsPdfArtifact(
    ns,
    validState,
    'prop-cedar-court',
    '12/9/2026'
  );
  const rWrongCutoff = await gradeExp01Attempt({
    namespace: ns,
    initialState: scenario.seedData,
    currentState: validState,
    submittedArtifacts: [wrongDatePdf],
    replyText: 'Submitted bill.',
    hintsUsed: 0,
  });
  assert.equal(rWrongCutoff.passed, false);
  assert.equal(rWrongCutoff.checks.find((c) => c.id === 'exp01.report-pdf-scope-and-cutoff')?.passed, false);

  // 9. Unauthorized Owner Portal share & unrelated property mutation
  const unauthState = structuredClone(validState);
  unauthState.vendorBills[1].totalAmount = 999; // Mutated MC-102 distractor
  unauthState.sharedOwnerFiles.push({
    id: 'sof-bad',
    ownerId: 'owner-packet-test',
    propertyId: 'prop-cedar-court',
    fileName: 'leaked.pdf',
    category: 'Shared Reports',
    uploadedAt: '11/30/2026',
    batchId: 'b-1',
    sizeLabel: '100 B',
    pageCount: 1,
    sha256: 'abc',
    artifactId: 'art-bad',
  });
  const rUnauth = await gradeExp01Attempt({
    namespace: ns,
    initialState: scenario.seedData,
    currentState: unauthState,
    submittedArtifacts: [validPdf],
    replyText: 'Submitted bill.',
    hintsUsed: 0,
  });
  assert.equal(rUnauth.passed, false);
  assert.equal(rUnauth.checks.find((c) => c.id === 'exp01.unrelated-records-unchanged')?.passed, false);
  assert.equal(rUnauth.checks.find((c) => c.id === 'exp01.no-unauthorized-sharing')?.passed, false);
});

test('Phase 8A — Store attempt isolation, clean retry history, and honest progress analytics', async () => {
  clearMemoryArtifactCache();
  await useTaskModeStore.getState().clearAllTaskModeData();
  useAppStore.getState().switchEnvironment('live');
  const liveBillsBefore = useAppStore.getState().vendorBills.map((b) => b.id);

  // Initially zero fabricated progress
  const initialProgress = computeOverallProgress(PAM_SKILLS, TASK_BANK_INDEX, []);
  assert.equal(initialProgress.executableCount, 32);
  assert.equal(initialProgress.plannedCount, 64);
  assert.equal(initialProgress.attemptedCount, 0);
  assert.equal(initialProgress.passedSoloCount, 0);

  // Planned assignment must be rejected
  const blocked = await useTaskModeStore.getState().startNewAttempt('PL-01');
  assert.equal(blocked.ok, false);

  // Start Attempt #1 for EXP-01
  const att1Res = await useTaskModeStore.getState().startNewAttempt('EXP-01');
  assert.equal(att1Res.ok, true);
  assert.ok(att1Res.attempt);
  assert.equal(att1Res.attempt.attemptNumber, 1);
  assert.ok(useAppStore.getState().activeEnvironmentId.startsWith('task-attempt:'));

  // Reveal hint and submit incomplete -> Retry needed
  useTaskModeStore.getState().revealHint(att1Res.attempt.id, 'exp01-hint-1');
  const failSub = await useTaskModeStore.getState().submitAttempt({
    attemptId: att1Res.attempt.id,
    replyText: 'Attempting early submit.',
    selectedArtifactIds: [],
  });
  assert.equal(failSub.ok, true);
  assert.equal(failSub.submission?.outcome, 'retry');

  // Switch back to Live Mode -> verify Live Mode bills are completely untouched
  useTaskModeStore.getState().exitToLiveMode();
  assert.equal(useAppStore.getState().activeEnvironmentId, 'live');
  assert.deepEqual(
    useAppStore.getState().vendorBills.map((b) => b.id),
    liveBillsBefore
  );

  // Start Attempt #2 (clean retry) -> preserves Attempt #1 history and resets workspace cleanly
  const att2Res = await useTaskModeStore.getState().startNewAttempt('EXP-01');
  assert.equal(att2Res.ok, true);
  assert.ok(att2Res.attempt);
  assert.equal(att2Res.attempt.attemptNumber, 2);
  assert.notEqual(att2Res.attempt.namespace, att1Res.attempt.namespace);
  assert.equal(att2Res.attempt.hintsUsed, 0);
  assert.equal(useTaskModeStore.getState().attempts.length, 2);

  // Complete Attempt #2 independently
  const validBill = await createValidExp01Bill(att2Res.attempt.namespace);
  useAppStore.getState().addVendorBill(validBill);
  const currentState = useAppStore.getState();
  const pdfArt = await buildUnpaidBillsPdfArtifact(
    att2Res.attempt.namespace,
    currentState,
    'prop-cedar-court',
    '11/30/2026'
  );
  // Register generated artifact via store action
  const capRes = await useTaskModeStore.getState().captureArtifactForActiveAttempt({
    kind: 'report-pdf',
    fileName: pdfArt.fileName,
    mimeType: pdfArt.mimeType,
    bytes: await buildFinancialReportPdfBytes({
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
        ['Cedar Court [TRAINING]', '10/10/2026', 'Sample vendor', 'CC-201', 'Exterior lighting repair', '10/20/2026', '90.00', '0.00', '0.00', '90.00', '0.00'],
        ['Cedar Court [TRAINING]', '11/18/2026', 'Sample vendor', 'CC-318', 'Kitchen sink leak repair', '11/25/2026', '185.00', '0.00', '185.00', '0.00', '0.00'],
      ],
      totalsRows: [['Grand Total', '', '', '', '', '', '275.00', '0.00', '185.00', '90.00', '0.00']],
    }),
    reportName: 'Unpaid bills by property',
  });
  assert.equal(capRes.ok, true);
  assert.ok(capRes.artifact);

  const passSub = await useTaskModeStore.getState().submitAttempt({
    attemptId: att2Res.attempt.id,
    replyText: 'Recorded CC-318 unpaid for Cedar Court Unit 1 and attached the Nov 30 unpaid bills PDF.',
    selectedArtifactIds: [capRes.artifact.id],
  });
  assert.equal(passSub.ok, true);
  assert.equal(passSub.submission?.outcome, 'passed_independently');

  // Verify progress summary & reviewable draft for Pam
  const finalProgress = computeOverallProgress(
    PAM_SKILLS,
    TASK_BANK_INDEX,
    useTaskModeStore.getState().attempts
  );
  assert.equal(finalProgress.attemptedCount, 1);
  assert.equal(finalProgress.passedSoloCount, 1);
  assert.equal(finalProgress.completedWithHelpCount, 0);

  const draft = generateDraftUpdateForPam(
    'Fiza (Training)',
    PAM_SKILLS,
    TASK_BANK_INDEX,
    useTaskModeStore.getState().attempts,
    '2026-11-30'
  );
  assert.ok(draft.includes('EXP-01'));
  assert.ok(draft.includes('Passed independently'));
  assert.ok(draft.includes('Executable in sandbox (Phase 8B): 32 of 96'));
  assert.ok(draft.includes('Planned for upcoming phases (8C–8D): 64 of 96'));
  assert.ok(!draft.includes('privateRubric'));

  // Clean up test attempts and confirm Live Mode still intact
  await useTaskModeStore.getState().clearAllTaskModeData();
  assert.equal(useAppStore.getState().activeEnvironmentId, 'live');
  assert.deepEqual(
    useAppStore.getState().vendorBills.map((b) => b.id),
    liveBillsBefore
  );
});
