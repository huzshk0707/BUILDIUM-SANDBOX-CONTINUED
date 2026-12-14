import {
  EXP01_INVOICE_ASSET_PATH,
  EXP01_INVOICE_FILENAME,
  EXP01_INVOICE_SHA256,
  EXP01_INVOICE_SIZE_BYTES,
  EXP01_SCENARIO_ID,
  EXP01_SCENARIO_VERSION,
  EXP01_TASK_ID,
  EXP01_TASK_VERSION,
  buildExp01Scenario,
} from './scenarios/exp01Scenario';
import { gradeExp01Attempt } from './graders/exp01Grader';
import { registerExecutableTasks } from './engine/taskRegistry';
import { INCOME_TASK_REGISTRATIONS } from './families/incomeTasks';
import { EXPENSE_TASK_REGISTRATIONS } from './families/expenseTasks';
import { AR_TASK_REGISTRATIONS } from './families/arTasks';
import { AP_TASK_REGISTRATIONS } from './families/apTasks';
import type { ExecutableTaskRegistration } from '../types/taskMode';

const EXP01_REGISTRATION: ExecutableTaskRegistration = {
  taskId: EXP01_TASK_ID,
  version: EXP01_TASK_VERSION,
  scenarioId: EXP01_SCENARIO_ID,
  scenarioVersion: EXP01_SCENARIO_VERSION,
  controlledClock: '11/30/2026',
  deliverableKind: 'bill-and-pdf',
  requiresPdfDeliverable: true,
  supportsInstructorReview: true,
  entryRoute: '/accounting/bills/unpaid',
  sourceArtifacts: [
    {
      id: 'src-exp01-cc318',
      taskId: EXP01_TASK_ID,
      fileName: EXP01_INVOICE_FILENAME,
      mimeType: 'application/pdf',
      assetPath: EXP01_INVOICE_ASSET_PATH,
      sizeBytes: EXP01_INVOICE_SIZE_BYTES,
      sha256: EXP01_INVOICE_SHA256,
      label: 'Vendor Invoice CC-318 (Original Planning Kit PDF)',
      description:
        'Original planning kit vendor invoice PDF for Cedar Court Unit 1 kitchen sink leak repair ($185.00). Preserved verbatim.',
      purpose: 'Original planning-kit vendor invoice for EXP-01 bill entry and attachment verification',
      provenance: 'original-planning-kit',
      scenarioVersion: EXP01_SCENARIO_VERSION,
    },
  ],
  structuredFields: [],
  allowedActions: [
    'Record one unpaid vendor bill for CC-318 coded to Cedar Court [TRAINING] Unit 1 Repairs ($185.00).',
    'Attach the original unmodified CC-318.pdf to the bill.',
    'Generate and select an Unpaid bills by property PDF scoped strictly to Cedar Court [TRAINING] as of 11/30/2026.',
  ],
  forbiddenEffects: [
    'Do not pay CC-318 or CC-201.',
    'Do not modify or delete existing baseline bills (CC-201, MC-102).',
    'Do not share to Owner Portal, create batched reports, or include Sample property in the submitted PDF.',
  ],
  privateAcceptanceSummary: [
    'Single unpaid bill CC-318 ($185, 11/18/2026, due 11/25/2026, Sample vendor, Cedar Court Unit 1, Repairs, original CC-318.pdf SHA-256 attached).',
    'All selected PDFs valid, strictly scoped to Cedar Court [TRAINING] as of 11/30/2026 with connected rows CC-318 ($185 1-30d), CC-201 ($90 31-60d), Grand Total $275.00.',
  ],
  buildScenario: buildExp01Scenario,
  grade: async (input) =>
    gradeExp01Attempt({
      attemptId: input.attemptId,
      namespace: input.namespace,
      initialState: input.initialState,
      currentState: input.currentState,
      initialScenarioContext: input.initialScenarioContext,
      currentScenarioContext: input.currentScenarioContext,
      submittedArtifacts: input.submittedArtifacts,
      replyText: input.replyText,
      hintsUsed: input.hintsUsed,
      instructorReviewRequested: input.instructorReviewRequested,
      actionEvidence: input.actionEvidence,
    }),
};

export const ALL_EXECUTABLE_TASK_REGISTRATIONS: ExecutableTaskRegistration[] = [
  ...INCOME_TASK_REGISTRATIONS,
  EXP01_REGISTRATION,
  ...EXPENSE_TASK_REGISTRATIONS,
  ...AR_TASK_REGISTRATIONS,
  ...AP_TASK_REGISTRATIONS,
];

let initialized = false;

export function ensureTaskRegistryInitialized(): void {
  if (initialized) return;
  registerExecutableTasks(ALL_EXECUTABLE_TASK_REGISTRATIONS);
  initialized = true;
}
